import "server-only";

import { createHash } from "node:crypto";

import type { CheckoutRequest } from "@/features/billing/server/schemas";

import {
  withOrganizationAdvisoryLock,
  withOrganizationTransaction,
} from "@/lib/api/organization";

import { getStripeClient } from "@/lib/stripe/client";
import { getValidatedStripePrice } from "@/lib/stripe/price-ids";

type CheckoutResult =
  | {
      success: true;
      status: 200 | 201;
      data: {
        subscriptionId: string;
        subscriptionStatus: string;
        clientSecret: string | null;
      };
    }
  | {
      success: false;
      status: 409;
      code: "CONFLICT";
      message: string;
    };

function createScopedIdempotencyKey(scope: string, value: string) {
  const hash = createHash("sha256").update(value).digest("hex");

  return `bookwise-${scope}-${hash}`;
}

function createCheckoutAttemptHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function getOrCreateStripeCustomer(organizationId: string) {
  const stripe = getStripeClient();

  let billingAccount = await withOrganizationTransaction(organizationId, (tx) =>
    tx.billingAccount.findUnique({
      where: {
        organizationId,
      },
      select: {
        stripeCustomerId: true,
      },
    }),
  );

  if (billingAccount?.stripeCustomerId) {
    return billingAccount.stripeCustomerId;
  }

  await withOrganizationTransaction(organizationId, (tx) =>
    tx.billingAccount.upsert({
      where: {
        organizationId,
      },
      create: {
        organizationId,
      },
      update: {},
      select: {
        organizationId: true,
      },
    }),
  );

  const customer = await stripe.customers.create(
    {
      metadata: {
        bookwiseOrganizationId: organizationId,
      },
    },
    {
      idempotencyKey: createScopedIdempotencyKey("customer", organizationId),
    },
  );

  await withOrganizationTransaction(organizationId, (tx) =>
    tx.billingAccount.updateMany({
      where: {
        organizationId,
        stripeCustomerId: null,
      },
      data: {
        stripeCustomerId: customer.id,
      },
    }),
  );

  billingAccount = await withOrganizationTransaction(organizationId, (tx) =>
    tx.billingAccount.findUnique({
      where: {
        organizationId,
      },
      select: {
        stripeCustomerId: true,
      },
    }),
  );

  if (!billingAccount?.stripeCustomerId) {
    throw new Error(
      "Unable to save the Stripe Customer for this organization.",
    );
  }

  return billingAccount.stripeCustomerId;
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

export async function initializeCheckout(
  organizationId: string,
  planCode: CheckoutRequest["planCode"],
  idempotencyKey: string,
): Promise<CheckoutResult> {
  const stripe = getStripeClient();

  const price = await getValidatedStripePrice(planCode);

  const attemptHash = createCheckoutAttemptHash(idempotencyKey);

  return withOrganizationAdvisoryLock(organizationId, async () => {
    const stripeCustomerId = await getOrCreateStripeCustomer(organizationId);

    const existingSubscriptions = await stripe.subscriptions.list({
      customer: stripeCustomerId,
      status: "all",
      limit: 100,
    });

    const bookwiseSubscriptions = existingSubscriptions.data.filter(
      (subscription) =>
        subscription.metadata?.organizationId === organizationId,
    );

    const previousAttempt = bookwiseSubscriptions.find(
      (subscription) =>
        subscription.metadata?.bookwiseCheckoutAttempt === attemptHash,
    );

    if (previousAttempt && previousAttempt.metadata?.planCode !== planCode) {
      return {
        success: false,
        status: 409,
        code: "CONFLICT",
        message:
          "This checkout attempt was already used for a different plan. Please start a new checkout.",
      };
    }

    const matchingAttempt =
      previousAttempt &&
      previousAttempt.status !== "canceled" &&
      previousAttempt.status !== "incomplete_expired"
        ? previousAttempt
        : undefined;

    const resumableSubscription = bookwiseSubscriptions
      .filter(
        (subscription) =>
          subscription.status === "incomplete" &&
          subscription.metadata?.planCode === planCode,
      )
      .sort((a, b) => b.created - a.created)[0];

    const subscriptionToReuse = matchingAttempt ?? resumableSubscription;

    if (subscriptionToReuse) {
      const subscription = await stripe.subscriptions.retrieve(
        subscriptionToReuse.id,
        {
          expand: ["latest_invoice.confirmation_secret"],
        },
      );

      const clientSecret = getInvoiceClientSecret(subscription);

      if (subscription.status === "incomplete" && !clientSecret) {
        throw new Error(
          "The existing subscription does not have an invoice confirmation secret.",
        );
      }

      return {
        success: true,
        status: 200,
        data: {
          subscriptionId: subscription.id,
          subscriptionStatus: subscription.status,
          clientSecret,
        },
      };
    }

    const incompleteSubscriptions = bookwiseSubscriptions.filter(
      (subscription) => subscription.status === "incomplete",
    );

    for (const subscription of incompleteSubscriptions) {
      await stripe.subscriptions.cancel(subscription.id);
    }

    const hasExistingSubscription = existingSubscriptions.data.some(
      (subscription) =>
        subscription.status !== "canceled" &&
        subscription.status !== "incomplete_expired" &&
        subscription.status !== "incomplete",
    );

    if (hasExistingSubscription) {
      return {
        success: false,
        status: 409,
        code: "CONFLICT",
        message:
          "This organization already has a subscription. Manage the existing subscription instead.",
      };
    }

    const subscription = await stripe.subscriptions.create(
      {
        customer: stripeCustomerId,

        items: [
          {
            price: price.id,
            quantity: 1,
          },
        ],

        payment_behavior: "default_incomplete",

        payment_settings: {
          save_default_payment_method: "on_subscription",
        },

        metadata: {
          organizationId,
          planCode,
          bookwiseCheckoutAttempt: attemptHash,
        },

        expand: ["latest_invoice.confirmation_secret"],
      },
      {
        idempotencyKey: createScopedIdempotencyKey(
          "subscription",
          `${organizationId}:${idempotencyKey}`,
        ),
      },
    );

    const clientSecret = getInvoiceClientSecret(subscription);

    if (subscription.status === "incomplete" && !clientSecret) {
      throw new Error("Stripe did not return an invoice confirmation secret.");
    }

    return {
      success: true,
      status: 201,
      data: {
        subscriptionId: subscription.id,
        subscriptionStatus: subscription.status,
        clientSecret,
      },
    };
  });
}
