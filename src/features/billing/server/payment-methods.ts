import "server-only";

import { createHash } from "node:crypto";

import { withOrganizationTransaction } from "@/lib/api/organization";
import { getStripeClient } from "@/lib/stripe/client";

type PaymentMethodSetupResult =
  | {
      success: true;
      data: {
        setupIntentId: string;
        clientSecret: string;
      };
    }
  | {
      success: false;
      status: 409;
      code: "CONFLICT";
      message: string;
    };

function createScopedIdempotencyKey(organizationId: string, value: string) {
  const hash = createHash("sha256")
    .update(`${organizationId}:${value}`)
    .digest("hex");

  return `bookwise-payment-method-${hash}`;
}

export async function initializePaymentMethodSetup(
  organizationId: string,
  idempotencyKey: string,
): Promise<PaymentMethodSetupResult> {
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
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "An active subscription is required to manage payment methods.",
    };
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
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "Only active subscriptions can update their payment methods.",
    };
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
        idempotencyKey,
      ),
    },
  );

  if (!setupIntent.client_secret) {
    throw new Error("Stripe did not return a SetupIntent client secret.");
  }

  return {
    success: true,
    data: {
      setupIntentId: setupIntent.id,
      clientSecret: setupIntent.client_secret,
    },
  };
}
