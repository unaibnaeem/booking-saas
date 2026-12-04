import "server-only";

import type Stripe from "stripe";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { withOrganizationTransaction } from "@/lib/api/organization";
import { getStripeClient } from "@/lib/stripe/client";
import {
  getPlanCodeFromStripePriceId,
  getStripePriceId,
} from "@/lib/stripe/price-ids";
import { getPlan } from "@/features/billing/plans";

const SUBSCRIPTION_EVENT_TYPES = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.pending_update_applied",
  "customer.subscription.pending_update_expired",
]);

const INVOICE_EVENT_TYPES = new Set([
  "invoice.created",
  "invoice.finalized",
  "invoice.paid",
  "invoice.payment_failed",
  "invoice.voided",
  "invoice.marked_uncollectible",
]);

type TransactionClient = Prisma.TransactionClient;

function getStripeObjectId(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string"
  ) {
    return value.id;
  }

  return null;
}

function toDate(timestamp: number | null | undefined): Date | null {
  return timestamp == null ? null : new Date(timestamp * 1000);
}

async function insertStripeEvent(
  tx: TransactionClient,
  event: Stripe.Event,
  objectId: string | null,
): Promise<boolean> {
  const inserted = await tx.$executeRaw`
    INSERT INTO public.stripe_event (
      stripe_event_id,
      type,
      object_id,
      livemode,
      stripe_created_at
    )
    VALUES (
      ${event.id},
      ${event.type},
      ${objectId},
      ${event.livemode},
      ${new Date(event.created * 1000)}
    )
    ON CONFLICT DO NOTHING
  `;

  return inserted > 0;
}

async function recordIgnoredEvent(
  event: Stripe.Event,
  objectId: string | null,
): Promise<boolean> {
  return prisma.$transaction((tx) => insertStripeEvent(tx, event, objectId));
}

async function assertBillingCustomer(
  tx: TransactionClient,
  organizationId: string,
  stripeCustomerId: string,
): Promise<void> {
  const account = await tx.billingAccount.findUnique({
    where: {
      organizationId,
    },
    select: {
      stripeCustomerId: true,
    },
  });

  if (!account || account.stripeCustomerId !== stripeCustomerId) {
    throw new Error(
      "Stripe Customer does not match the organization's billing account.",
    );
  }
}

function buildSubscriptionData(
  subscription: Stripe.Subscription,
  eventDate: Date,
) {
  if (subscription.items.data.length !== 1) {
    throw new Error("Subscription must contain exactly one Bookwise plan.");
  }

  const item = subscription.items.data[0];
  const price = item.price;

  const planCode = getPlanCodeFromStripePriceId(price.id);

  if (!planCode) {
    throw new Error(
      "Subscription uses a Stripe Price ID that is not configured for Bookwise.",
    );
  }

  const plan = getPlan(planCode);

  if (subscription.items.data.length !== 1) {
    throw new Error("Subscription must contain exactly one Bookwise plan.");
  }

  if (
    price.id !== getStripePriceId(planCode) ||
    !price.recurring ||
    price.currency !== plan.currency.toLowerCase() ||
    price.recurring.interval !== plan.interval ||
    price.recurring.interval_count !== 1 ||
    (item.quantity ?? 1) !== 1
  ) {
    throw new Error(
      "Stripe Subscription does not match its configured Bookwise plan.",
    );
  }

  return {
    stripePriceId: price.id,
    planCode,
    status: subscription.status,
    currency: subscription.currency.toLowerCase(),
    billingInterval: price.recurring.interval,
    quantity: item.quantity ?? 1,

    currentPeriodStart: toDate(item.current_period_start),
    currentPeriodEnd: toDate(item.current_period_end),

    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    cancelAt: toDate(subscription.cancel_at),
    canceledAt: toDate(subscription.canceled_at),
    endedAt: toDate(subscription.ended_at),

    lastStripeEventAt: eventDate,
  };
}

async function upsertSubscription(
  tx: TransactionClient,
  organizationId: string,
  subscription: Stripe.Subscription,
  eventDate: Date,
): Promise<string> {
  const values = buildSubscriptionData(subscription, eventDate);

  const saved = await tx.subscription.upsert({
    where: {
      stripeSubscriptionId: subscription.id,
    },

    create: {
      organizationId,
      stripeSubscriptionId: subscription.id,
      ...values,
    },

    update: values,

    select: {
      id: true,
      organizationId: true,
    },
  });

  if (saved.organizationId !== organizationId) {
    throw new Error(
      "Stripe Subscription belongs to a different Bookwise organization.",
    );
  }

  return saved.id;
}

async function getInvoiceServicePeriod(
  stripe: Stripe,
  invoice: Stripe.Invoice,
): Promise<{
  periodStart: Date | null;
  periodEnd: Date | null;
}> {
  const lineItems = [...invoice.lines.data];

  let hasMore = invoice.lines.has_more;

  while (hasMore) {
    const lastItem = lineItems.at(-1);

    if (!lastItem) {
      throw new Error(
        "Stripe indicates more invoice lines exist, but no pagination cursor is available.",
      );
    }

    const nextPage = await stripe.invoices.listLineItems(invoice.id, {
      limit: 100,
      starting_after: lastItem.id,
    });

    if (nextPage.data.length === 0 && nextPage.has_more) {
      throw new Error("Unable to retrieve all Stripe invoice line items.");
    }

    lineItems.push(...nextPage.data);
    hasMore = nextPage.has_more;
  }

  const validPeriods = lineItems
    .map((item) => item.period)
    .filter(
      (period) =>
        Number.isFinite(period.start) &&
        Number.isFinite(period.end) &&
        period.end > period.start,
    );

  if (validPeriods.length > 0) {
    const earliestStart = Math.min(
      ...validPeriods.map((period) => period.start),
    );

    const latestEnd = Math.max(...validPeriods.map((period) => period.end));

    return {
      periodStart: toDate(earliestStart),
      periodEnd: toDate(latestEnd),
    };
  }

  if (invoice.period_end > invoice.period_start) {
    return {
      periodStart: toDate(invoice.period_start),
      periodEnd: toDate(invoice.period_end),
    };
  }

  return {
    periodStart: null,
    periodEnd: null,
  };
}

async function upsertInvoice(
  tx: TransactionClient,
  organizationId: string,
  subscriptionId: string,
  invoice: Stripe.Invoice,
  servicePeriod: {
    periodStart: Date | null;
    periodEnd: Date | null;
  },
): Promise<void> {
  const values = {
    organizationId,
    subscriptionId,
    stripeInvoiceId: invoice.id,

    number: invoice.number,
    status: invoice.status ?? "unknown",

    currency: invoice.currency.toLowerCase(),

    subtotal: BigInt(invoice.subtotal ?? 0),
    total: BigInt(invoice.total ?? 0),
    amountDue: BigInt(invoice.amount_due ?? 0),
    amountPaid: BigInt(invoice.amount_paid ?? 0),
    amountRemaining: BigInt(invoice.amount_remaining ?? 0),

    billingReason: invoice.billing_reason,

    periodStart: servicePeriod.periodStart,
    periodEnd: servicePeriod.periodEnd,

    issuedAt: toDate(invoice.status_transitions?.finalized_at),
    dueAt: toDate(invoice.due_date),
    paidAt: toDate(invoice.status_transitions?.paid_at),

    hostedInvoiceUrl: invoice.hosted_invoice_url,
    invoicePdf: invoice.invoice_pdf,
  };

  await tx.invoice.upsert({
    where: {
      stripeInvoiceId: invoice.id,
    },
    create: values,
    update: values,
  });
}

async function handleSubscriptionEvent(event: Stripe.Event): Promise<boolean> {
  const eventObject = event.data.object as Stripe.Subscription;

  const stripe = getStripeClient();

  const subscription = await stripe.subscriptions.retrieve(eventObject.id);

  const organizationId = subscription.metadata.organizationId;

  if (!organizationId) {
    return recordIgnoredEvent(event, subscription.id);
  }

  const stripeCustomerId = getStripeObjectId(subscription.customer);

  if (!stripeCustomerId) {
    throw new Error("Subscription has no valid Stripe Customer ID.");
  }

  const eventDate = new Date(event.created * 1000);

  return withOrganizationTransaction(organizationId, async (tx) => {
    const inserted = await insertStripeEvent(tx, event, subscription.id);

    if (!inserted) {
      return false;
    }

    await assertBillingCustomer(tx, organizationId, stripeCustomerId);

    await upsertSubscription(tx, organizationId, subscription, eventDate);

    return true;
  });
}

function getInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const invoiceReference = invoice as unknown as {
    subscription?: unknown;
    parent?: {
      subscription_details?: {
        subscription?: unknown;
      } | null;
    } | null;
  };

  return (
    getStripeObjectId(
      invoiceReference.parent?.subscription_details?.subscription,
    ) ?? getStripeObjectId(invoiceReference.subscription)
  );
}

async function handleInvoiceEvent(event: Stripe.Event): Promise<boolean> {
  const eventObject = event.data.object as Stripe.Invoice;

  const stripe = getStripeClient();

  const invoice = await stripe.invoices.retrieve(eventObject.id);

  const stripeSubscriptionId = getInvoiceSubscriptionId(invoice);

  if (!stripeSubscriptionId) {
    return recordIgnoredEvent(event, invoice.id);
  }

  const subscription =
    await stripe.subscriptions.retrieve(stripeSubscriptionId);

  const organizationId = subscription.metadata.organizationId;

  if (!organizationId) {
    return recordIgnoredEvent(event, invoice.id);
  }

  const stripeCustomerId = getStripeObjectId(subscription.customer);

  if (!stripeCustomerId) {
    throw new Error("Subscription has no valid Stripe Customer ID.");
  }

  const eventDate = new Date(event.created * 1000);

  const servicePeriod = await getInvoiceServicePeriod(stripe, invoice);

  return withOrganizationTransaction(organizationId, async (tx) => {
    const inserted = await insertStripeEvent(tx, event, invoice.id);

    if (!inserted) {
      return false;
    }

    await assertBillingCustomer(tx, organizationId, stripeCustomerId);

    const localSubscriptionId = await upsertSubscription(
      tx,
      organizationId,
      subscription,
      eventDate,
    );

    await upsertInvoice(
      tx,
      organizationId,
      localSubscriptionId,
      invoice,
      servicePeriod,
    );

    return true;
  });
}

async function handleSetupIntentSucceededEvent(
  event: Stripe.Event,
): Promise<boolean> {
  const eventObject = event.data.object as Stripe.SetupIntent;

  const stripe = getStripeClient();

  const setupIntent = await stripe.setupIntents.retrieve(eventObject.id);

  if (setupIntent.status !== "succeeded") {
    throw new Error("SetupIntent has not completed successfully.");
  }

  const organizationId = setupIntent.metadata?.organizationId;
  const stripeSubscriptionId = setupIntent.metadata?.subscriptionId;

  if (!organizationId || !stripeSubscriptionId) {
    return recordIgnoredEvent(event, setupIntent.id);
  }

  const stripeCustomerId = getStripeObjectId(setupIntent.customer);
  const paymentMethodId = getStripeObjectId(setupIntent.payment_method);

  if (!stripeCustomerId || !paymentMethodId) {
    throw new Error(
      "SetupIntent does not contain a valid Customer and Payment Method.",
    );
  }

  const subscription =
    await stripe.subscriptions.retrieve(stripeSubscriptionId);

  const subscriptionCustomerId = getStripeObjectId(subscription.customer);

  if (
    subscription.metadata.organizationId !== organizationId ||
    subscriptionCustomerId !== stripeCustomerId
  ) {
    throw new Error(
      "SetupIntent does not match the organization's Stripe subscription.",
    );
  }

  if (subscription.status !== "active") {
    return recordIgnoredEvent(event, setupIntent.id);
  }

  await withOrganizationTransaction(organizationId, async (tx) => {
    await assertBillingCustomer(tx, organizationId, stripeCustomerId);

    const localSubscription = await tx.subscription.findUnique({
      where: {
        stripeSubscriptionId: stripeSubscriptionId,
      },
      select: {
        id: true,
      },
    });

    if (!localSubscription) {
      throw new Error(
        "The Bookwise subscription was not found for this SetupIntent.",
      );
    }
  });

  await stripe.customers.update(stripeCustomerId, {
    invoice_settings: {
      default_payment_method: paymentMethodId,
    },
  });

  await stripe.subscriptions.update(stripeSubscriptionId, {
    default_payment_method: paymentMethodId,
  });

  return withOrganizationTransaction(organizationId, async (tx) => {
    await assertBillingCustomer(tx, organizationId, stripeCustomerId);

    return insertStripeEvent(tx, event, setupIntent.id);
  });
}

export async function handleStripeEvent(event: Stripe.Event): Promise<boolean> {
  if (SUBSCRIPTION_EVENT_TYPES.has(event.type)) {
    return handleSubscriptionEvent(event);
  }

  if (INVOICE_EVENT_TYPES.has(event.type)) {
    return handleInvoiceEvent(event);
  }

  if (event.type === "setup_intent.succeeded") {
    return handleSetupIntentSucceededEvent(event);
  }

  const object = event.data.object as { id?: unknown };
  const objectId = getStripeObjectId(object.id);

  return recordIgnoredEvent(event, objectId);
}
