import "server-only";

import { authorizeActiveSubscription } from "@/lib/api/organization";
import { jsonApiData, jsonApiError } from "@/lib/api/response";
import { readOrganizationSettings } from "@/lib/organization-settings-cache";

export const runtime = "nodejs";

// GET /api/organization/time-zone

export async function GET(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  try {
    const { settings } = await readOrganizationSettings(
      authorization.organizationId,
    );

    return jsonApiData({
      timeZone: settings.timeZone,
    });
  } catch (error) {
    console.error("Failed to retrieve organization timezone:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve calendar settings.",
    });
  }
}
