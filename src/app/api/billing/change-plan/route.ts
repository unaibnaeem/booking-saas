import "server-only";

import { createHash } from "node:crypto";

import { z } from "zod";

import {
  jsonApiData,
  jsonApiError,
  jsonValidationError,
} from "@/lib/api/response";
import {
  authorizeOrganizationOwner,
  withOrganizationTransaction,
} from "@/lib/api/organization";
import { getStripeClient } from "@/lib/stripe/client";
import { getValidatedStripePrice } from "@/lib/stripe/price-ids";

const changePlanSchema = z
  .object({
    planCode: z.enum(["basic", "pro", "business"]),
  })
  .strict();

function createScopedIdempotencyKey(organizationId: string, value: string) {
  const hash = createHash("sha256")
    .update(`${organizationId}:${value}`)
    .digest("hex");

  return `bookwise-plan-change-${hash}`;
}

function getInvoiceClientSecret(
  subscription: Awaited<
    ReturnType<ReturnType<typeof getStripeClient>["subscriptions"]["retrieve"]>
  >,
) {
  const invoice = subscription.latest_invoice;

  if (!invoice || typeof invoice === "string") {
    return null;
  }

  return invoice.confirmation_secret?.client_secret ?? null;
}

export async function POST(request: Request) {
  const authorization = await authorizeOrganizationOwner(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const organizationId = authorization.organizationId;

  const idempotencyHeader = z
    .string()
    .trim()
    .min(1)
    .max(255)
    .safeParse(request.headers.get("Idempotency-Key"));

  if (!idempotencyHeader.success) {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "A valid Idempotency-Key header is required.",
    });
  }

  let requestBody: unknown;

  try {
    requestBody = await request.json();
  } catch {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Request body must contain valid JSON.",
    });
  }

  const parsedBody = changePlanSchema.safeParse(requestBody);

  if (!parsedBody.success) {
    return jsonValidationError(parsedBody.error);
  }

  const { planCode } = parsedBody.data;

  try {
    const stripe = getStripeClient();

    const targetPrice = await getValidatedStripePrice(planCode);

    const billingData = await withOrganizationTransaction(
      organizationId,
      async (tx) => {
        const billingAccount = await tx.billingAccount.findUnique({
          where: {
            organizationId,
          },
          select: {
            stripeCustomerId: true,
          },
        });

        const subscription = await tx.subscription.findFirst({
          where: {
            organizationId,
            status: "active",
          },
          orderBy: {
            createdAt: "desc",
          },
          select: {
            stripeSubscriptionId: true,
            stripePriceId: true,
            planCode: true,
          },
        });

        return {
          billingAccount,
          subscription,
        };
      },
    );

    if (
      !billingData.billingAccount?.stripeCustomerId ||
      !billingData.subscription
    ) {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message: "No active subscription was found for this organization.",
      });
    }

    const currentSubscription = await stripe.subscriptions.retrieve(
      billingData.subscription.stripeSubscriptionId,
    );

    const stripeCustomerId =
      typeof currentSubscription.customer === "string"
        ? currentSubscription.customer
        : currentSubscription.customer.id;

    if (
      currentSubscription.metadata.organizationId !== organizationId ||
      stripeCustomerId !== billingData.billingAccount.stripeCustomerId
    ) {
      throw new Error(
        "Stripe Subscription does not match the organization's billing account.",
      );
    }

    if (currentSubscription.status !== "active") {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message: "Only active subscriptions can change plans.",
      });
    }

    if (
      currentSubscription.cancel_at_period_end ||
      currentSubscription.cancel_at !== null
    ) {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "Resume the scheduled cancellation before changing your subscription plan.",
      });
    }

    if (currentSubscription.pending_update) {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message: "A previous plan change is awaiting payment confirmation.",
      });
    }

    if (currentSubscription.items.data.length !== 1) {
      throw new Error("Subscription must contain exactly one Bookwise plan.");
    }

    const currentItem = currentSubscription.items.data[0];

    if (currentItem.price.id === targetPrice.id) {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message: "Your organization is already subscribed to this plan.",
      });
    }

    const updatedSubscription = await stripe.subscriptions.update(
      currentSubscription.id,
      {
        items: [
          {
            id: currentItem.id,
            price: targetPrice.id,
          },
        ],

        proration_behavior: "always_invoice",

        payment_behavior: "pending_if_incomplete",

        expand: ["latest_invoice.confirmation_secret"],
      },
      {
        idempotencyKey: createScopedIdempotencyKey(
          organizationId,
          idempotencyHeader.data,
        ),
      },
    );

    const clientSecret = getInvoiceClientSecret(updatedSubscription);

    if (updatedSubscription.pending_update && !clientSecret) {
      throw new Error(
        "Stripe created a pending plan change without returning a payment confirmation secret.",
      );
    }

    return jsonApiData(
      {
        subscriptionId: updatedSubscription.id,
        subscriptionStatus: updatedSubscription.status,
        pendingUpdate: updatedSubscription.pending_update !== null,
        clientSecret,
        targetPlanCode: planCode,
      },
      200,
    );
  } catch (error) {
    console.error("[POST /api/billing/change-plan]", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to change the subscription plan. Please try again.",
    });
  }
}
