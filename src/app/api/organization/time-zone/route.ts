import "server-only";

import {
  authorizeActiveSubscription,
  withOrganizationTransaction,
} from "@/lib/api/organization";

import { jsonApiData, jsonApiError } from "@/lib/api/response";

export const runtime = "nodejs";

// GET /api/organization/time-zone
// GET ORGANIZATION TIMEZONE

export async function GET(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;

  try {
    const timeZone = await withOrganizationTransaction(
      organizationId,
      async (tx) => {
        const settings = await tx.organizationSettings.findUnique({
          where: {
            organizationId,
          },
          select: {
            timeZone: true,
          },
        });

        const value = settings?.timeZone ?? "UTC";

        try {
          new Intl.DateTimeFormat("en-US", {
            timeZone: value,
          }).format(new Date());
        } catch {
          throw new Error(
            `Invalid timezone configured for organization: ${value}`,
          );
        }

        return value;
      },
    );

    return jsonApiData({ timeZone });
  } catch (error) {
    console.error("Failed to retrieve organization timezone:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve calendar settings.",
    });
  }
}
