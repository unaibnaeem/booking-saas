import "server-only";

import { authorizeActiveSubscription } from "@/lib/api/organization";

import {
  jsonApiData,
  jsonApiError,
  jsonValidationError,
} from "@/lib/api/response";

import { getBooking } from "@/features/bookings/server/queries";
import {
  cancelBooking,
  updateBooking,
} from "@/features/bookings/server/mutations";

import { updateBookingSchema } from "@/features/bookings/server/schemas";
import { serializeBooking } from "@/features/bookings/server/serializers";

export const runtime = "nodejs";

type BookingRouteContext = {
  params: Promise<{
    id: string;
  }>;
};

// GET /api/bookings/[id]
// RETRIEVE BOOKING DETAILS

export async function GET(
  request: Request,
  { params }: BookingRouteContext,
): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;
  const { id } = await params;

  try {
    const result = await getBooking(organizationId, id);

    if (!result.booking) {
      return jsonApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Booking not found.",
      });
    }

    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: result.timeZone,
      }).resolvedOptions();
    } catch {
      throw new Error("Invalid organization timezone configuration.");
    }

    return jsonApiData({
      booking: serializeBooking(result.booking),
      timeZone: result.timeZone,
    });
  } catch (error) {
    console.error("Failed to retrieve booking:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve booking.",
    });
  }
}

// PATCH /api/bookings/[id]
// UPDATE A BOOKING

export async function PATCH(
  request: Request,
  { params }: BookingRouteContext,
): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;
  const { id } = await params;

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

  const validationResult = updateBookingSchema.safeParse(rawBody);

  if (!validationResult.success) {
    return jsonValidationError(validationResult.error);
  }

  try {
    const booking = await updateBooking(
      organizationId,
      id,
      validationResult.data,
    );

    if (!booking) {
      return jsonApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Booking or requested customer not found.",
      });
    }

    return jsonApiData({
      booking: serializeBooking(booking),
    });
  } catch (error) {
    console.error("Failed to update booking:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to update booking.",
    });
  }
}

// DELETE /api/bookings/[id]
// CANCEL A BOOKING

export async function DELETE(
  request: Request,
  { params }: BookingRouteContext,
): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;
  const { id } = await params;

  try {
    const result = await cancelBooking(organizationId, id);

    if (result.result === "NOT_FOUND") {
      return jsonApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Booking not found.",
      });
    }

    if (result.result === "CONFLICT") {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message: "This booking cannot be cancelled.",
      });
    }

    return jsonApiData({
      booking: {
        id,
        status: "CANCELLED",
      },
    });
  } catch (error) {
    console.error("Failed to cancel booking:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to cancel booking.",
    });
  }
}
