import "server-only";

import { withOrganizationTransaction } from "@/lib/api/organization";
import { pusherServer } from "@/lib/pusher/server";

import { publishBookingNoteUpdated } from "@/features/bookings/notes/collaboration";

import {
  getBookingNote,
  saveBookingNote,
} from "@/features/bookings/notes/database";

export async function getBookingNotes(
  organizationId: string,
  bookingId: string,
) {
  return withOrganizationTransaction(organizationId, (tx) =>
    getBookingNote(tx, organizationId, bookingId),
  );
}

type SaveBookingNotesInput = {
  organizationId: string;
  bookingId: string;
  userId: string;
  content: string;
  expectedVersion: number;
};

export async function saveBookingNotes({
  organizationId,
  bookingId,
  userId,
  content,
  expectedVersion,
}: SaveBookingNotesInput) {
  const result = await withOrganizationTransaction(organizationId, (tx) =>
    saveBookingNote({
      tx,
      organizationId,
      bookingId,
      userId,
      content,
      expectedVersion,
    }),
  );

  if (result.result === "SAVED") {
    const { note } = result;

    await publishBookingNoteUpdated(
      (channelName, eventName, data) =>
        pusherServer.trigger(channelName, eventName, data),
      organizationId,
      {
        bookingId,
        version: note.version,
        updatedAt: note.updatedAt.toISOString(),
        updatedBy: note.updatedBy,
      },
      (error) => {
        console.error("Failed to publish booking note update:", error);
      },
    );
  }

  return result;
}
