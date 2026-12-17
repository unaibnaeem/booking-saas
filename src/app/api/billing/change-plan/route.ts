import "server-only";

import {
  jsonApiData,
  jsonApiError,
  jsonValidationError,
} from "@/lib/api/response";
import { authorizeOrganizationOwner } from "@/lib/api/organization";

import {
  changePlanSchema,
  idempotencyKeySchema,
} from "@/features/billing/server/schemas";

import { changeSubscriptionPlan } from "@/features/billing/server/subscriptions";

export async function POST(request: Request) {
  const authorization = await authorizeOrganizationOwner(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const organizationId = authorization.organizationId;

  const idempotencyHeader = idempotencyKeySchema.safeParse(
    request.headers.get("Idempotency-Key"),
  );

  if (!idempotencyHeader.success) {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "A valid Idempotency-Key header is required.",
    });
  }

  let requestBody: unknown;

  try {
    requestBody = await request.json();
  } catch {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Request body must contain valid JSON.",
    });
  }

  const parsedBody = changePlanSchema.safeParse(requestBody);

  if (!parsedBody.success) {
    return jsonValidationError(parsedBody.error);
  }

  const { planCode } = parsedBody.data;

  try {
    const result = await changeSubscriptionPlan(
      organizationId,
      planCode,
      idempotencyHeader.data,
    );

    if (!result.success) {
      return jsonApiError({
        status: result.status,
        code: result.code,
        message: result.message,
      });
    }

    return jsonApiData(result.data, 200);
  } catch (error) {
    console.error("[POST /api/billing/change-plan]", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to change the subscription plan. Please try again.",
    });
  }
}
