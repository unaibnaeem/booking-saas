import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { PricingPlans } from "@/features/billing/components/plans/pricing-plans";
import { BOOKWISE_PLANS } from "@/features/billing/plans";

export default async function PricingPage() {
  const sessionData = await auth.api.getSession({
    headers: await headers(),
  });

  let canPurchase = false;
  let purchaseMessage =
    "Sign in with an organization owner account to purchase a Bookwise plan.";

  if (sessionData) {
    const organizationId = sessionData.session.activeOrganizationId;

    if (!organizationId) {
      purchaseMessage =
        "Select or create an organization to continue. Only organization owners can purchase a plan.";
    } else {
      const membership = await prisma.member.findFirst({
        where: {
          userId: sessionData.user.id,
          organizationId,
        },
        select: {
          role: true,
        },
      });

      if (membership?.role === "owner") {
        canPurchase = true;
      } else if (membership) {
        purchaseMessage =
          "Your organization needs a subscription. Only the organization owner can select and purchase a plan. Please contact your organization owner to activate the subscription.";
      } else {
        purchaseMessage =
          "You don't have access to the selected organization. Select an organization where you are the owner to purchase a plan.";
      }
    }
  }

  return (
    <div className="bg-background min-h-full px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <section className="mx-auto max-w-2xl text-center">
          <span className="bg-accent-soft text-accent inline-flex rounded-full px-3 py-1 text-xs font-semibold tracking-wide">
            Simple, transparent pricing
          </span>

          <h1 className="text-foreground mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
            Choose the right plan for your business
          </h1>

          <p className="text-muted-foreground mt-4 text-sm leading-7 sm:text-base">
            Everything you need to manage your services, resources, customers,
            and bookings. Choose a plan to get started with Bookwise.
          </p>
        </section>

        <div className={canPurchase ? "mt-8" : "mt-6"}>
          <PricingPlans
            plans={Object.values(BOOKWISE_PLANS)}
            canPurchase={canPurchase}
            purchaseMessage={purchaseMessage}
          />
        </div>

        <p className="text-muted-foreground mt-10 text-center text-xs leading-6">
          All plans are billed monthly in USD.
        </p>
      </div>
    </div>
  );
}
