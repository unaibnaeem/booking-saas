import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonApiError } from "@/lib/api/response";

type AuthorizationResult =
  | {
      authorized: true;
      userId: string;
      organizationId: string;
    }
  | {
      authorized: false;
      response: Response;
    };

export async function authorizeOrganization(
  requestHeaders: Headers,
): Promise<AuthorizationResult> {
  const sessionData = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!sessionData) {
    return {
      authorized: false,
      response: jsonApiError({
        status: 401,
        code: "UNAUTHENTICATED",
        message: "You must be signed in to access this resource.",
      }),
    };
  }

  const userId = sessionData.user.id;
  const organizationId = sessionData.session.activeOrganizationId;

  if (!organizationId) {
    return {
      authorized: false,
      response: jsonApiError({
        status: 403,
        code: "ORGANIZATION_REQUIRED",
        message: "You must select an organization to continue.",
      }),
    };
  }

  const membership = await prisma.member.findFirst({
    where: {
      userId,
      organizationId,
    },
    select: {
      id: true,
    },
  });

  if (!membership) {
    return {
      authorized: false,
      response: jsonApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "You do not have access to this organization.",
      }),
    };
  }

  return {
    authorized: true,
    userId,
    organizationId,
  };
}

export async function authorizeOrganizationOwner(
  requestHeaders: Headers,
): Promise<AuthorizationResult> {
  const authorization = await authorizeOrganization(requestHeaders);

  if (!authorization.authorized) {
    return authorization;
  }

  const ownerMembership = await prisma.member.findFirst({
    where: {
      userId: authorization.userId,
      organizationId: authorization.organizationId,
      role: "owner",
    },
    select: {
      id: true,
    },
  });

  if (!ownerMembership) {
    return {
      authorized: false,
      response: jsonApiError({
        status: 403,
        code: "FORBIDDEN",
        message:
          "Only an organization owner can manage its Bookwise subscription.",
      }),
    };
  }

  return authorization;
}

export async function authorizeActiveSubscription(
  requestHeaders: Headers,
): Promise<AuthorizationResult> {
  const authorization = await authorizeOrganization(requestHeaders);

  if (!authorization.authorized) {
    return authorization;
  }

  const subscription = await withOrganizationTransaction(
    authorization.organizationId,
    (tx) =>
      tx.subscription.findFirst({
        where: {
          organizationId: authorization.organizationId,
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
    return {
      authorized: false,
      response: jsonApiError({
        status: 402,
        code: "SUBSCRIPTION_REQUIRED",
        message:
          "An active Bookwise subscription is required to access this resource.",
      }),
    };
  }

  return authorization;
}

export async function authorizeActiveSubscriptionOwner(
  requestHeaders: Headers,
): Promise<AuthorizationResult> {
  const authorization = await authorizeActiveSubscription(requestHeaders);

  if (!authorization.authorized) {
    return authorization;
  }

  const ownerMembership = await prisma.member.findFirst({
    where: {
      userId: authorization.userId,
      organizationId: authorization.organizationId,
      role: "owner",
    },
    select: {
      id: true,
    },
  });

  if (!ownerMembership) {
    return {
      authorized: false,
      response: jsonApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "Only an organization owner can manage organization settings.",
      }),
    };
  }

  return authorization;
}

export async function withOrganizationTransaction<T>(
  organizationId: string,
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT set_config(
        'app.current_organization_id',
        ${organizationId},
        true
      )
    `;

    return callback(tx);
  });
}

export async function withOrganizationAdvisoryLock<T>(
  organizationId: string,
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`
        SELECT set_config(
          'app.current_organization_id',
          ${organizationId},
          true
        )
      `;

      await tx.$queryRaw<{ locked: number }[]>`
        SELECT 1::int AS locked
        FROM (
          SELECT pg_advisory_xact_lock(
            hashtextextended(${organizationId}, 0)
          )
        ) AS advisory_lock
      `;

      return callback(tx);
    },
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );
}
