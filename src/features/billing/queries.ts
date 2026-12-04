import "server-only";

import type Stripe from "stripe";

import { withOrganizationTransaction } from "@/lib/api/organization";
import { getStripeClient } from "@/lib/stripe/client";

type PaymentMethodSummary = {
  type: string;
  card: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  } | null;
};

async function getDefaultPaymentMethod(
  stripeSubscriptionId: string,
  stripeCustomerId: string,
): Promise<PaymentMethodSummary | null> {
  const stripe = getStripeClient();

  const subscription =
    await stripe.subscriptions.retrieve(stripeSubscriptionId);

  const subscriptionCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  if (subscriptionCustomerId !== stripeCustomerId) {
    throw new Error("Stripe Subscription does not match the billing Customer.");
  }

  const paymentMethodReference = subscription.default_payment_method;

  if (!paymentMethodReference) {
    return null;
  }

  const paymentMethod: Stripe.PaymentMethod =
    typeof paymentMethodReference === "string"
      ? await stripe.paymentMethods.retrieve(paymentMethodReference)
      : paymentMethodReference;

  return {
    type: paymentMethod.type,

    card: paymentMethod.card
      ? {
          brand: paymentMethod.card.brand,
          last4: paymentMethod.card.last4,
          expMonth: paymentMethod.card.exp_month,
          expYear: paymentMethod.card.exp_year,
        }
      : null,
  };
}

export async function getBillingOverview(organizationId: string) {
  const billingAccount = await withOrganizationTransaction(
    organizationId,
    (tx) =>
      tx.billingAccount.findUnique({
        where: {
          organizationId,
        },
        select: {
          stripeCustomerId: true,

          subscriptions: {
            orderBy: {
              createdAt: "desc",
            },
            take: 1,

            select: {
              id: true,
              stripeSubscriptionId: true,
              planCode: true,
              status: true,
              currency: true,
              billingInterval: true,
              quantity: true,

              currentPeriodStart: true,
              currentPeriodEnd: true,

              cancelAtPeriodEnd: true,
              cancelAt: true,
              canceledAt: true,
              endedAt: true,

              createdAt: true,

              invoices: {
                orderBy: {
                  createdAt: "desc",
                },
                take: 3,

                select: {
                  id: true,
                  stripeInvoiceId: true,
                  number: true,
                  status: true,
                  currency: true,

                  total: true,
                  amountPaid: true,
                  amountRemaining: true,

                  issuedAt: true,
                  dueAt: true,
                  paidAt: true,

                  hostedInvoiceUrl: true,
                  invoicePdf: true,

                  createdAt: true,
                },
              },
            },
          },
        },
      }),
  );

  if (!billingAccount) {
    return null;
  }

  const latestSubscription = billingAccount.subscriptions[0];

  const paymentMethod =
    billingAccount.stripeCustomerId && latestSubscription
      ? await getDefaultPaymentMethod(
          latestSubscription.stripeSubscriptionId,
          billingAccount.stripeCustomerId,
        )
      : null;

  return {
    ...billingAccount,
    paymentMethod,
  };
}

export async function getBillingHistory(organizationId: string) {
  const billingAccount = await withOrganizationTransaction(
    organizationId,
    (tx) =>
      tx.billingAccount.findUnique({
        where: {
          organizationId,
        },
        select: {
          subscriptions: {
            orderBy: {
              createdAt: "desc",
            },
            select: {
              invoices: {
                orderBy: {
                  createdAt: "desc",
                },
                select: {
                  id: true,
                  stripeInvoiceId: true,
                  number: true,
                  status: true,
                  currency: true,

                  total: true,
                  amountPaid: true,
                  amountRemaining: true,

                  issuedAt: true,
                  dueAt: true,
                  paidAt: true,

                  hostedInvoiceUrl: true,
                  invoicePdf: true,

                  createdAt: true,
                },
              },
            },
          },
        },
      }),
  );

  if (!billingAccount) {
    return [];
  }

  return billingAccount.subscriptions
    .flatMap((subscription) => subscription.invoices)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function getDashboardBillingOverview(organizationId: string) {
  return withOrganizationTransaction(organizationId, (tx) =>
    tx.subscription.findFirst({
      where: {
        organizationId,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        planCode: true,
        status: true,
        currentPeriodEnd: true,
        cancelAtPeriodEnd: true,
        cancelAt: true,
      },
    }),
  );
}
