import type { ReactNode } from "react";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { withOrganizationTransaction } from "@/lib/api/organization";

type ProtectedLayoutProps = {
  children: ReactNode;
};

export default async function ProtectedLayout({
  children,
}: ProtectedLayoutProps) {
  const sessionData = await auth.api.getSession({
    headers: await headers(),
  });

  if (!sessionData) {
    redirect("/login");
  }

  const organizationId = sessionData.session.activeOrganizationId;

  if (!organizationId) {
    const memberships = await prisma.member.findMany({
      where: {
        userId: sessionData.user.id,
      },
      select: {
        organizationId: true,
      },
    });

    if (memberships.length === 0) {
      redirect("/onboarding/organization");
    }

    redirect("/select-organization");
  }

  const membership = await prisma.member.findFirst({
    where: {
      userId: sessionData.user.id,
      organizationId,
    },
    select: {
      id: true,
    },
  });

  if (!membership) {
    redirect("/select-organization");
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

  return children;
}
