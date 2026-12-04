import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { SubscriptionPlanManager } from "@/features/billing/components/plans/subscription-plan-manager";

import { getBillingOverview } from "@/features/billing/queries";
import { isPlanCode } from "@/features/billing/plans";

export default async function ChangePlanPage() {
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

  const currentPlanCode =
    subscription &&
    subscription.status === "active" &&
    isPlanCode(subscription.planCode) &&
    !subscription.cancelAtPeriodEnd &&
    subscription.cancelAt === null
      ? subscription.planCode
      : null;

  if (!currentPlanCode) {
    redirect("/billing");
  }

  return (
    <div className="bg-background min-h-full">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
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
            Change your plan
          </h1>

          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
            Compare plans and choose the one that best fits your organization.
            Upgrades and downgrades take effect immediately, with applicable
            prorated charges or credits.
          </p>
        </header>

        <SubscriptionPlanManager currentPlanCode={currentPlanCode} />
      </div>
    </div>
  );
}
