import "server-only";

import { createHash } from "node:crypto";

import { withOrganizationTransaction } from "@/lib/api/organization";
import { getStripeClient } from "@/lib/stripe/client";

import type {
  CancellationRequest,
  ChangePlanRequest,
} from "@/features/billing/server/schemas";

import { getValidatedStripePrice } from "@/lib/stripe/price-ids";

type CancellationResult =
  | {
      success: true;
      data: {
        subscriptionId: string;
        action: CancellationRequest["action"];
        cancelAtPeriodEnd: boolean;
        cancelAt: string | null;
      };
    }
  | {
      success: false;
      status: 409;
      code: "CONFLICT";
      message: string;
    };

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

export async function manageSubscriptionCancellation(
  organizationId: string,
  action: CancellationRequest["action"],
  idempotencyKey: string,
): Promise<CancellationResult> {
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
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "No active subscription was found for this organization.",
    };
  }

  const currentSubscription = await stripe.subscriptions.retrieve(
    billingData.subscription.stripeSubscriptionId,
  );

  console.error("[CANCELLATION DEBUG]", {
    subscriptionId: currentSubscription.id,
    stripeStatus: currentSubscription.status,
    cancelAtPeriodEnd: currentSubscription.cancel_at_period_end,
    cancelAt: currentSubscription.cancel_at,
  });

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
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "Only active subscriptions can be managed.",
    };
  }

  const isScheduledForCancellation =
    currentSubscription.cancel_at_period_end ||
    currentSubscription.cancel_at !== null;

  if (action === "cancel" && isScheduledForCancellation) {
    return {
      success: true,
      data: {
        subscriptionId: currentSubscription.id,
        action,
        cancelAtPeriodEnd: currentSubscription.cancel_at_period_end,
        cancelAt: currentSubscription.cancel_at
          ? new Date(currentSubscription.cancel_at * 1000).toISOString()
          : null,
      },
    };
  }

  if (action === "resume" && !isScheduledForCancellation) {
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "This subscription is not scheduled for cancellation.",
    };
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
        idempotencyKey,
      ),
    },
  );

  return {
    success: true,
    data: {
      subscriptionId: updatedSubscription.id,
      action,
      cancelAtPeriodEnd: updatedSubscription.cancel_at_period_end,
      cancelAt: updatedSubscription.cancel_at
        ? new Date(updatedSubscription.cancel_at * 1000).toISOString()
        : null,
    },
  };
}

type ChangePlanResult =
  | {
      success: true;
      data: {
        subscriptionId: string;
        subscriptionStatus: string;
        pendingUpdate: boolean;
        clientSecret: string | null;
        targetPlanCode: ChangePlanRequest["planCode"];
      };
    }
  | {
      success: false;
      status: 409;
      code: "CONFLICT";
      message: string;
    };

function createPlanChangeIdempotencyKey(organizationId: string, value: string) {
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

export async function changeSubscriptionPlan(
  organizationId: string,
  planCode: ChangePlanRequest["planCode"],
  idempotencyKey: string,
): Promise<ChangePlanResult> {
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
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "No active subscription was found for this organization.",
    };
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
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "Only active subscriptions can change plans.",
    };
  }

  if (
    currentSubscription.cancel_at_period_end ||
    currentSubscription.cancel_at !== null
  ) {
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message:
        "Resume the scheduled cancellation before changing your subscription plan.",
    };
  }

  if (currentSubscription.pending_update) {
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "A previous plan change is awaiting payment confirmation.",
    };
  }

  if (currentSubscription.items.data.length !== 1) {
    throw new Error("Subscription must contain exactly one Bookwise plan.");
  }

  const currentItem = currentSubscription.items.data[0];

  if (currentItem.price.id === targetPrice.id) {
    return {
      success: false,
      status: 409,
      code: "CONFLICT",
      message: "Your organization is already subscribed to this plan.",
    };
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
      idempotencyKey: createPlanChangeIdempotencyKey(
        organizationId,
        idempotencyKey,
      ),
    },
  );

  const clientSecret = getInvoiceClientSecret(updatedSubscription);

  if (updatedSubscription.pending_update && !clientSecret) {
    throw new Error(
      "Stripe created a pending plan change without returning a payment confirmation secret.",
    );
  }

  return {
    success: true,
    data: {
      subscriptionId: updatedSubscription.id,
      subscriptionStatus: updatedSubscription.status,
      pendingUpdate: updatedSubscription.pending_update !== null,
      clientSecret,
      targetPlanCode: planCode,
    },
  };
}
