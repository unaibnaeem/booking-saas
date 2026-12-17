import "server-only";

import { authorizeActiveSubscription } from "@/lib/api/organization";
import { parseIdempotencyKeyFromRequest } from "@/lib/api/idempotency";
import {
  jsonApiError,
  jsonApiData,
  jsonValidationError,
} from "@/lib/api/response";

import { createBooking } from "@/features/bookings/server/mutations";
import { getBookings } from "@/features/bookings/server/queries";

import {
  createBookingSchema,
  listBookingsSchema,
} from "@/features/bookings/server/schemas";
import { serializeBooking } from "@/features/bookings/server/serializers";

export const runtime = "nodejs";

// POST /api/bookings
// CREATE A BOOKING

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;

  const idempotencyResult = parseIdempotencyKeyFromRequest(request);

  if (!idempotencyResult.valid) {
    return idempotencyResult.response;
  }

  const idempotencyKey = idempotencyResult.key;

  let rawBody: unknown;

  try {
    rawBody = await request.json();
  } catch {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Request body must contain valid JSON.",
    });
  }

  const validationResult = createBookingSchema.safeParse(rawBody);

  if (!validationResult.success) {
    return jsonValidationError(validationResult.error);
  }

  try {
    const result = await createBooking({
      organizationId,
      idempotencyKey,
      input: validationResult.data,
    });

    return Response.json(result.body, {
      status: result.status,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to create booking:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to create the booking.",
    });
  }
}

// GET /api/bookings
// LIST ORGANIZATION BOOKINGS

export async function GET(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;

  const searchParams = new URL(request.url).searchParams;

  const validationResult = listBookingsSchema.safeParse({
    page: searchParams.get("page") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    scope: searchParams.get("scope") ?? undefined,
    period: searchParams.get("period") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });

  if (!validationResult.success) {
    return jsonValidationError(validationResult.error);
  }

  try {
    const result = await getBookings(organizationId, validationResult.data);

    return jsonApiData({
      ...result,
      bookings: result.bookings.map(serializeBooking),
    });
  } catch (error) {
    console.error("Failed to list bookings:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve bookings.",
    });
  }
}
