import "server-only";

import {
  jsonApiData,
  jsonApiError,
  jsonValidationError,
} from "@/lib/api/response";
import { authorizeOrganizationOwner } from "@/lib/api/organization";

import { manageSubscriptionCancellation } from "@/features/billing/server/subscriptions";
import {
  cancellationRequestSchema,
  idempotencyKeySchema,
} from "@/features/billing/server/schemas";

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

  const parsedBody = cancellationRequestSchema.safeParse(requestBody);

  if (!parsedBody.success) {
    return jsonValidationError(parsedBody.error);
  }

  const { action } = parsedBody.data;

  try {
    const result = await manageSubscriptionCancellation(
      organizationId,
      action,
      idempotencyHeader.data,
    );

    if (!result.success) {
      return jsonApiError({
        status: result.status,
        code: result.code,
        message: result.message,
      });
    }

    return jsonApiData(result.data);
  } catch (error) {
    console.error("[POST /api/billing/cancellation]", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message:
        action === "cancel"
          ? "Unable to schedule subscription cancellation. Please try again."
          : "Unable to resume the subscription. Please try again.",
    });
  }
}
