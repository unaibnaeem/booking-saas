import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { SubscriptionStatus } from "@/features/billing/components/subscription/subscription-status";
import { InvoiceHistory } from "@/features/billing/components/invoices/invoice-history";

import { getBillingOverview } from "@/features/billing/queries";
import { isPlanCode } from "@/features/billing/plans";

import type {
  SubscriptionSummary,
  InvoiceSummary,
} from "@/features/billing/types";

type BillingPageProps = {
  searchParams: Promise<{
    payment?: string | string[];
    redirect_status?: string | string[];
  }>;
};

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const query = await searchParams;

  const isPaymentProcessing = query.payment === "processing";
  const paymentFailed = query.redirect_status === "failed";

  const sessionData = await auth.api.getSession({
    headers: await headers(),
  });

  if (!sessionData) {
    redirect("/login");
  }

  const organizationId = sessionData.session.activeOrganizationId;

  if (!organizationId) {
    redirect("/onboarding/organization");
  }

  const membership = await prisma.member.findFirst({
    where: {
      userId: sessionData.user.id,
      organizationId,
    },
    select: {
      role: true,
    },
  });

  if (!membership) {
    redirect("/select-organization");
  }

  if (membership.role !== "owner") {
    redirect("/dashboard");
  }

  const billingAccount = await getBillingOverview(organizationId);

  const latestSubscription = billingAccount?.subscriptions[0] ?? null;

  const subscription: SubscriptionSummary | null = latestSubscription
    ? {
        planCode: latestSubscription.planCode,
        status: latestSubscription.status,
        currency: latestSubscription.currency,
        billingInterval: latestSubscription.billingInterval,
        quantity: latestSubscription.quantity,

        currentPeriodStart:
          latestSubscription.currentPeriodStart?.toISOString() ?? null,

        currentPeriodEnd:
          latestSubscription.currentPeriodEnd?.toISOString() ?? null,

        cancelAtPeriodEnd: latestSubscription.cancelAtPeriodEnd,
        cancelAt: latestSubscription.cancelAt?.toISOString() ?? null,
        canceledAt: latestSubscription.canceledAt?.toISOString() ?? null,
        endedAt: latestSubscription.endedAt?.toISOString() ?? null,
      }
    : null;

  const invoices: InvoiceSummary[] =
    latestSubscription?.invoices.map((invoice) => ({
      id: invoice.id,
      stripeInvoiceId: invoice.stripeInvoiceId,
      number: invoice.number,
      status: invoice.status,
      currency: invoice.currency,

      total: Number(invoice.total),
      amountPaid: Number(invoice.amountPaid),
      amountRemaining: Number(invoice.amountRemaining),

      issuedAt: invoice.issuedAt?.toISOString() ?? null,
      dueAt: invoice.dueAt?.toISOString() ?? null,
      paidAt: invoice.paidAt?.toISOString() ?? null,

      hostedInvoiceUrl: invoice.hostedInvoiceUrl,
      invoicePdf: invoice.invoicePdf,

      createdAt: invoice.createdAt.toISOString(),
    })) ?? [];

  const paymentConfirmed = subscription?.status === "active";

  const managedPlanCode =
    subscription &&
    subscription.status === "active" &&
    isPlanCode(subscription.planCode) &&
    !subscription.cancelAtPeriodEnd &&
    subscription.cancelAt === null
      ? subscription.planCode
      : null;

  const showPaymentNotice = isPaymentProcessing || paymentFailed;

  return (
    <main className="bg-background min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <p className="text-accent text-xs font-semibold tracking-wider uppercase">
            Account settings
          </p>

          <h1 className="text-foreground mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Billing & subscription
          </h1>

          <p className="text-muted-foreground mt-1.5 max-w-2xl text-sm">
            Manage your Bookwise subscription, payment methods, and billing
            history.
          </p>
        </header>

        {showPaymentNotice && (
          <section
            role={paymentFailed ? "alert" : "status"}
            aria-live={paymentFailed ? "assertive" : "polite"}
            className={`rounded-2xl border p-5 sm:p-6 ${
              paymentFailed
                ? "border-danger/30 bg-danger/5"
                : paymentConfirmed
                  ? "border-success/30 bg-success/5"
                  : "border-border bg-surface"
            }`}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-foreground text-base font-semibold">
                  {paymentFailed
                    ? "Payment could not be completed"
                    : paymentConfirmed
                      ? "Payment confirmed"
                      : "Payment confirmation pending"}
                </h2>

                <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
                  {paymentFailed
                    ? "Stripe was unable to complete your payment. Your subscription has not been activated. Please return to pricing and try again."
                    : paymentConfirmed
                      ? "Stripe has confirmed your payment and your Bookwise subscription is active."
                      : "Your payment has been submitted. We're waiting for Stripe to confirm your subscription. Your updated status will appear here once confirmation is received."}
                </p>
              </div>

              {paymentFailed ? (
                <Link
                  href="/pricing"
                  className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-10 shrink-0 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors"
                >
                  Return to pricing
                </Link>
              ) : !paymentConfirmed ? (
                <Link
                  href="/billing?payment=processing"
                  className="border-border bg-surface text-foreground hover:bg-accent-soft inline-flex h-10 shrink-0 items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-colors"
                >
                  Check payment status
                </Link>
              ) : null}
            </div>
          </section>
        )}

        <SubscriptionStatus subscription={subscription} />

        {managedPlanCode && (
          <section className="space-y-4">
            <div>
              <h2 className="text-foreground text-lg font-semibold">
                Manage subscription
              </h2>

              <p className="text-muted-foreground mt-1 text-sm">
                Manage your plan and the payment method associated with it.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/billing/change-plan"
                className="border-border bg-surface group hover:border-sage focus-visible:ring-primary flex h-full flex-col rounded-2xl border p-5 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:p-6"
              >
                <div>
                  <h3 className="text-foreground text-base font-semibold">
                    Change plan
                  </h3>

                  <p className="text-muted-foreground mt-2 text-sm leading-6">
                    Compare Bookwise plans and upgrade or downgrade your
                    subscription.
                  </p>
                </div>

                <span className="text-primary mt-5 inline-flex items-center text-sm font-semibold">
                  View plans
                  <span
                    aria-hidden="true"
                    className="ml-1 transition-transform group-hover:translate-x-1"
                  >
                    →
                  </span>
                </span>
              </Link>

              <Link
                href="/billing/payment-method"
                className="border-border bg-surface group hover:border-sage focus-visible:ring-primary flex h-full flex-col rounded-2xl border p-5 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:p-6"
              >
                <div>
                  <h3 className="text-foreground text-base font-semibold">
                    Payment method
                  </h3>

                  <p className="text-muted-foreground mt-2 text-sm leading-6">
                    View or replace the payment method used for future
                    subscription payments.
                  </p>
                </div>

                <span className="text-primary mt-5 inline-flex items-center text-sm font-semibold">
                  Manage payment method
                  <span
                    aria-hidden="true"
                    className="ml-1 transition-transform group-hover:translate-x-1"
                  >
                    →
                  </span>
                </span>
              </Link>
            </div>
          </section>
        )}

        <InvoiceHistory invoices={invoices} historyHref="/billing/history" />

        <footer className="border-border border-t pt-5">
          <p className="text-muted-foreground text-xs leading-6">
            Subscription payments are securely processed by Stripe.
          </p>
        </footer>
      </div>
    </main>
  );
}
