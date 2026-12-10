import type {
  ApiEnvelope,
  BookingNote,
  BookingNoteApiResult,
} from "@/features/bookings/notes/types";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function fetchBookingNote(
  bookingId: string,
): Promise<BookingNoteApiResult> {
  const response = await fetch(
    `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
    {
      method: "GET",
      cache: "no-store",
    },
  );

  const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

  if (!response.ok) {
    throw new ApiRequestError(
      body?.error?.message ?? "Unable to retrieve booking notes.",
      response.status,
    );
  }

  if (!body?.data?.note || !body.data.channelName) {
    throw new Error("The server returned an invalid notes response.");
  }

  return {
    note: body.data.note,
    channelName: body.data.channelName,
  };
}

export async function updateBookingNote(
  bookingId: string,
  content: string,
  expectedVersion: number,
): Promise<BookingNote> {
  const response = await fetch(
    `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content,
        expectedVersion,
      }),
    },
  );

  const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

  if (!response.ok) {
    throw new ApiRequestError(
      body?.error?.message ?? "Unable to save booking notes.",
      response.status,
    );
  }

  if (!body?.data?.note) {
    throw new Error("The server returned an invalid notes response.");
  }

  return body.data.note;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}
