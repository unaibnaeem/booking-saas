import "server-only";

import {
  authorizeActiveSubscription,
  authorizeActiveSubscriptionOwner,
} from "@/lib/api/organization";

import {
  jsonApiData,
  jsonApiError,
  jsonValidationError,
} from "@/lib/api/response";

import { readOrganizationSettings } from "@/lib/organization-settings-cache";

import { updateOrganizationSettings } from "@/features/organizations/server/mutations";
import { organizationSettingsPatchSchema } from "@/features/organizations/server/schemas";

export const runtime = "nodejs";

// GET /api/organization/settings

export async function GET(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  try {
    const result = await readOrganizationSettings(authorization.organizationId);

    return jsonApiData({
      settings: result.settings,
      cacheStatus: result.cacheStatus,
    });
  } catch (error) {
    console.error("Failed to retrieve organization settings:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve organization settings.",
    });
  }
}

// PATCH /api/organization/settings

export async function PATCH(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscriptionOwner(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Request body must contain valid JSON.",
    });
  }

  const validation = organizationSettingsPatchSchema.safeParse(body);

  if (!validation.success) {
    return jsonValidationError(validation.error);
  }

  try {
    const result = await updateOrganizationSettings(
      authorization.organizationId,
      validation.data,
    );

    return jsonApiData(result);
  } catch (error) {
    console.error("Failed to update organization settings:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to update organization settings.",
    });
  }
}
