import "server-only";

import { NextResponse } from "next/server";

import { jsonApiError } from "@/lib/api/response";
import { authorizeActiveSubscription } from "@/lib/api/organization";

import { pusherAuthRequestSchema } from "@/features/bookings/notes/schemas";
import { authorizeBookingNotesPresenceChannel } from "@/features/bookings/notes/presence";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid Pusher authorization request.",
    });
  }

  const validationResult = pusherAuthRequestSchema.safeParse({
    socketId: formData.get("socket_id"),
    channelName: formData.get("channel_name"),
  });

  if (!validationResult.success) {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid Pusher authorization parameters.",
    });
  }

  const { socketId, channelName } = validationResult.data;
  const { organizationId, userId } = authorization;

  // Only allow presence channels belonging to the active organization.
  const channelPrefix = `presence-org-${organizationId}-booking-`;

  if (!channelName.startsWith(channelPrefix)) {
    return jsonApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "You are not authorized to access this channel.",
    });
  }

  const bookingId = channelName.slice(channelPrefix.length);

  if (!bookingId) {
    return jsonApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "You are not authorized to access this channel.",
    });
  }

  try {
    const result = await authorizeBookingNotesPresenceChannel({
      organizationId,
      userId,
      socketId,
      channelName,
    });

    if (!result.authorized) {
      return jsonApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "You are not authorized to access this channel.",
      });
    }

    return NextResponse.json(result.authResponse, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to authorize Pusher channel:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to authorize Pusher channel.",
    });
  }
}
