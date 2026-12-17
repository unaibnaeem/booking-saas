import "server-only";

import { jsonApiData, jsonApiError } from "@/lib/api/response";

import { authorizeOrganizationOwner } from "@/lib/api/organization";

import { idempotencyKeySchema } from "@/features/billing/server/schemas";
import { initializePaymentMethodSetup } from "@/features/billing/server/payment-methods";

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeOrganizationOwner(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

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

  try {
    const result = await initializePaymentMethodSetup(
      authorization.organizationId,
      idempotencyHeader.data,
    );

    if (!result.success) {
      return jsonApiError({
        status: result.status,
        code: result.code,
        message: result.message,
      });
    }

    return jsonApiData(result.data, 201);
  } catch (error) {
    console.error("[POST /api/billing/payment-method/setup-intent]", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to initialize payment-method setup. Please try again.",
    });
  }
}
