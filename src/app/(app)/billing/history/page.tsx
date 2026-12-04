import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { InvoiceHistory } from "@/features/billing/components/invoices/invoice-history";
import { getBillingHistory } from "@/features/billing/queries";

import type { InvoiceSummary } from "@/features/billing/types";

export default async function BillingHistoryPage() {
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

  const billingHistory = await getBillingHistory(organizationId);

  const invoices: InvoiceSummary[] = billingHistory.map((invoice) => ({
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
  }));

  return (
    <main className="bg-background min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <Link
            href="/billing"
            className="text-primary inline-flex text-sm font-semibold hover:underline"
          >
            ← Back to billing
          </Link>

          <p className="text-accent mt-6 text-xs font-semibold tracking-wider uppercase">
            Account settings
          </p>

          <h1 className="text-foreground mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Billing history
          </h1>

          <p className="text-muted-foreground mt-1.5 text-sm">
            View all invoices, plan adjustments, and payment receipts for your
            organization.
          </p>
        </header>

        <InvoiceHistory invoices={invoices} />

        <footer className="border-border text-muted-foreground border-t pt-5 text-xs leading-6">
          Subscription payments are securely processed by Stripe.
        </footer>
      </div>
    </main>
  );
}
