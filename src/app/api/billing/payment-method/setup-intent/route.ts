import "server-only";

import { createHash } from "node:crypto";

import { z } from "zod";

import { jsonApiData, jsonApiError } from "@/lib/api/response";

import {
  authorizeOrganizationOwner,
  withOrganizationTransaction,
} from "@/lib/api/organization";

import { getStripeClient } from "@/lib/stripe/client";

function createScopedIdempotencyKey(organizationId: string, value: string) {
  const hash = createHash("sha256")
    .update(`${organizationId}:${value}`)
    .digest("hex");

  return `bookwise-payment-method-${hash}`;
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

  try {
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
        message:
          "An active subscription is required to manage payment methods.",
      });
    }

    const stripe = getStripeClient();

    const subscription = await stripe.subscriptions.retrieve(
      billingData.subscription.stripeSubscriptionId,
    );

    const stripeCustomerId =
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer.id;

    if (
      subscription.metadata.organizationId !== organizationId ||
      stripeCustomerId !== billingData.billingAccount.stripeCustomerId
    ) {
      throw new Error(
        "Stripe Subscription does not match the organization's billing account.",
      );
    }

    if (subscription.status !== "active") {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message: "Only active subscriptions can update their payment methods.",
      });
    }

    const setupIntent = await stripe.setupIntents.create(
      {
        customer: stripeCustomerId,
        usage: "off_session",

        automatic_payment_methods: {
          enabled: true,
        },

        metadata: {
          organizationId,
          subscriptionId: subscription.id,
        },
      },
      {
        idempotencyKey: createScopedIdempotencyKey(
          organizationId,
          idempotencyHeader.data,
        ),
      },
    );

    if (!setupIntent.client_secret) {
      throw new Error("Stripe did not return a SetupIntent client secret.");
    }

    return jsonApiData(
      {
        setupIntentId: setupIntent.id,
        clientSecret: setupIntent.client_secret,
      },
      201,
    );
  } catch (error) {
    console.error("[POST /api/billing/payment-method/setup-intent]", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to initialize payment-method setup. Please try again.",
    });
  }
}
