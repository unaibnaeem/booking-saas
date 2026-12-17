import "server-only";

import {
  jsonApiData,
  jsonApiError,
  jsonValidationError,
} from "@/lib/api/response";

import {
  getBookingNotes,
  saveBookingNotes,
} from "@/features/bookings/notes/service";

import { authorizeActiveSubscription } from "@/lib/api/organization";

import { getBookingNotesChannelName } from "@/features/bookings/notes/collaboration";

import { saveBookingNoteSchema } from "@/features/bookings/notes/schemas";

export const runtime = "nodejs";

type NotesRouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function isPrismaUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// GET /api/bookings/[id]/notes
// RETRIEVE SHARED BOOKING NOTES

export async function GET(
  request: Request,
  { params }: NotesRouteContext,
): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;
  const { id } = await params;

  try {
    const result = await getBookingNotes(organizationId, id);

    if (result.result === "NOT_FOUND") {
      return jsonApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Booking not found.",
      });
    }

    return jsonApiData({
      bookingId: id,
      channelName: getBookingNotesChannelName(organizationId, id),
      note: {
        content: result.note?.content ?? "",
        version: result.note?.version ?? 0,
        updatedAt: result.note?.updatedAt.toISOString() ?? null,
        updatedBy: result.note?.updatedBy ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to retrieve booking notes:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve booking notes.",
    });
  }
}

// PUT /api/bookings/[id]/notes
// CREATE OR UPDATE SHARED BOOKING NOTES

export async function PUT(
  request: Request,
  { params }: NotesRouteContext,
): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId, userId } = authorization;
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

  const validationResult = saveBookingNoteSchema.safeParse(rawBody);

  if (!validationResult.success) {
    return jsonValidationError(validationResult.error);
  }

  const { content, expectedVersion } = validationResult.data;

  try {
    const result = await saveBookingNotes({
      organizationId,
      bookingId: id,
      userId,
      content,
      expectedVersion,
    });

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
        message:
          "These notes have been updated by another team member. Reload the latest version before saving again.",
      });
    }

    const { note } = result;

    return jsonApiData({
      bookingId: id,
      note: {
        content: note.content,
        version: note.version,
        updatedAt: note.updatedAt.toISOString(),
        updatedBy: note.updatedBy,
      },
    });
  } catch (error) {
    if (isPrismaUniqueConstraintError(error)) {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "These notes have already been created by another team member. Reload the latest version before saving again.",
      });
    }

    console.error("Failed to save booking notes:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to save booking notes.",
    });
  }
}
