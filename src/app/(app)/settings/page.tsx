import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { withOrganizationTransaction } from "@/lib/api/organization";

import { OrganizationSettingsForm } from "@/features/organizations/components/settings/organization-settings-form";

export default async function OrganizationSettingsPage() {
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

  const subscription = await withOrganizationTransaction(organizationId, (tx) =>
    tx.subscription.findFirst({
      where: {
        organizationId,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        status: true,
      },
    }),
  );

  if (subscription?.status !== "active") {
    redirect("/pricing");
  }

  return (
    <main className="bg-background min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <p className="text-accent text-xs font-semibold tracking-wider uppercase">
            Account settings
          </p>

          <h1 className="text-foreground mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Organization settings
          </h1>

          <p className="text-muted-foreground mt-1.5 max-w-2xl text-sm">
            Manage your organization&apos;s timezone, currency, and contact
            information.
          </p>
        </header>

        <OrganizationSettingsForm />
      </div>
    </main>
  );
}
