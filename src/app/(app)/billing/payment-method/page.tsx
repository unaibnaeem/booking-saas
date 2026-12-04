import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { PaymentMethodManager } from "@/features/billing/components/payments/payment-method-manager";

import { getBillingOverview } from "@/features/billing/queries";

export default async function PaymentMethodPage() {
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
  const subscription = billingAccount?.subscriptions[0] ?? null;

  const canManagePaymentMethod =
    subscription?.status === "active" &&
    !subscription.cancelAtPeriodEnd &&
    subscription.cancelAt === null;

  if (!canManagePaymentMethod) {
    redirect("/billing");
  }

  return (
    <div className="bg-background min-h-full">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header>
          <Link
            href="/billing"
            className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
          >
            ← Back to billing
          </Link>

          <p className="text-accent mt-6 text-xs font-semibold tracking-wider uppercase">
            Subscription settings
          </p>

          <h1 className="text-foreground mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Payment method
          </h1>

          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
            Manage the payment method used for your future Bookwise subscription
            payments.
          </p>
        </header>

        <PaymentMethodManager
          paymentMethod={billingAccount?.paymentMethod ?? null}
        />
      </div>
    </div>
  );
}
