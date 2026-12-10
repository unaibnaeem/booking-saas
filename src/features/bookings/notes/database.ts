import "server-only";

import type { Prisma } from "@/generated/prisma/client";

const bookingNoteSelect = {
  content: true,
  version: true,
  updatedAt: true,
  updatedBy: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.BookingNoteSelect;

export type BookingNoteRecord = Prisma.BookingNoteGetPayload<{
  select: typeof bookingNoteSelect;
}>;

type GetBookingNoteResult =
  | { result: "NOT_FOUND" }
  | {
      result: "FOUND";
      note: BookingNoteRecord | null;
    };

type SaveBookingNoteOptions = {
  tx: Prisma.TransactionClient;
  organizationId: string;
  bookingId: string;
  userId: string;
  content: string;
  expectedVersion: number;
};

type SaveBookingNoteResult =
  | { result: "NOT_FOUND" }
  | { result: "CONFLICT" }
  | {
      result: "SAVED";
      note: BookingNoteRecord;
    };

export async function getBookingNote(
  tx: Prisma.TransactionClient,
  organizationId: string,
  bookingId: string,
): Promise<GetBookingNoteResult> {
  const booking = await tx.booking.findFirst({
    where: {
      id: bookingId,
      organizationId,
    },
    select: {
      id: true,
    },
  });

  if (!booking) {
    return { result: "NOT_FOUND" };
  }

  const note = await tx.bookingNote.findUnique({
    where: {
      organizationId_bookingId: {
        organizationId,
        bookingId,
      },
    },
    select: bookingNoteSelect,
  });

  return {
    result: "FOUND",
    note,
  };
}

export async function saveBookingNote({
  tx,
  organizationId,
  bookingId,
  userId,
  content,
  expectedVersion,
}: SaveBookingNoteOptions): Promise<SaveBookingNoteResult> {
  const booking = await tx.booking.findFirst({
    where: {
      id: bookingId,
      organizationId,
    },
    select: {
      id: true,
    },
  });

  if (!booking) {
    return { result: "NOT_FOUND" };
  }

  if (expectedVersion === 0) {
    // A concurrent initial creation can raise Prisma P2002.
    // The API route handles that as a 409 conflict.
    const note = await tx.bookingNote.create({
      data: {
        organizationId,
        bookingId,
        content,
        version: 1,
        updatedById: userId,
      },
      select: bookingNoteSelect,
    });

    return {
      result: "SAVED",
      note,
    };
  }

  // Compare-and-swap: update only if the supplied version
  // still matches the version stored in the database.
  const updateResult = await tx.bookingNote.updateMany({
    where: {
      organizationId,
      bookingId,
      version: expectedVersion,
    },
    data: {
      content,
      version: {
        increment: 1,
      },
      updatedById: userId,
      updatedAt: new Date(),
    },
  });

  if (updateResult.count !== 1) {
    return { result: "CONFLICT" };
  }

  const note = await tx.bookingNote.findUnique({
    where: {
      organizationId_bookingId: {
        organizationId,
        bookingId,
      },
    },
    select: bookingNoteSelect,
  });

  if (!note) {
    return { result: "CONFLICT" };
  }

  return {
    result: "SAVED",
    note,
  };
}
