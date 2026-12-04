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

const cancellationRequestSchema = z
  .object({
    action: z.enum(["cancel", "resume"]),
  })
  .strict();

function createScopedIdempotencyKey(
  organizationId: string,
  action: string,
  value: string,
) {
  const hash = createHash("sha256")
    .update(`${organizationId}:${action}:${value}`)
    .digest("hex");

  return `bookwise-cancellation-${hash}`;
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

  const parsedBody = cancellationRequestSchema.safeParse(requestBody);

  if (!parsedBody.success) {
    return jsonValidationError(parsedBody.error);
  }

  const { action } = parsedBody.data;

  try {
    const stripe = getStripeClient();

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
        message: "Only active subscriptions can be managed.",
      });
    }

    const isScheduledForCancellation =
      currentSubscription.cancel_at_period_end ||
      currentSubscription.cancel_at !== null;

    if (action === "cancel" && isScheduledForCancellation) {
      return jsonApiData({
        subscriptionId: currentSubscription.id,
        action,
        cancelAtPeriodEnd: currentSubscription.cancel_at_period_end,
        cancelAt: currentSubscription.cancel_at
          ? new Date(currentSubscription.cancel_at * 1000).toISOString()
          : null,
      });
    }

    if (action === "resume" && !isScheduledForCancellation) {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message: "This subscription is not scheduled for cancellation.",
      });
    }

    const updatedSubscription = await stripe.subscriptions.update(
      currentSubscription.id,
      {
        cancel_at_period_end: action === "cancel",
      },
      {
        idempotencyKey: createScopedIdempotencyKey(
          organizationId,
          action,
          idempotencyHeader.data,
        ),
      },
    );

    return jsonApiData({
      subscriptionId: updatedSubscription.id,
      action,
      cancelAtPeriodEnd: updatedSubscription.cancel_at_period_end,
      cancelAt: updatedSubscription.cancel_at
        ? new Date(updatedSubscription.cancel_at * 1000).toISOString()
        : null,
    });
  } catch (error) {
    console.error("[POST /api/billing/cancellation]", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message:
        action === "cancel"
          ? "Unable to schedule subscription cancellation. Please try again."
          : "Unable to resume the subscription. Please try again.",
    });
  }
}
