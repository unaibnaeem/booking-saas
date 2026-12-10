export type BookingNoteUpdatedEvent = {
  bookingId: string;
  version: number;
  updatedAt: string;
  updatedBy: {
    id: string;
    name: string;
  } | null;
};

export type BookingNoteEventTrigger = (
  channelName: string,
  eventName: "booking-note-updated",
  data: BookingNoteUpdatedEvent,
) => Promise<unknown>;

export type RemoteNoteEventContext = {
  bookingId: string;
  currentVersion: number;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
};

export type RemoteNoteEventAction = "ignore" | "preserve-draft" | "refresh";

export function getBookingNotesChannelName(
  organizationId: string,
  bookingId: string,
): string {
  return `presence-org-${organizationId}-booking-${bookingId}`;
}

export async function publishBookingNoteUpdated(
  trigger: BookingNoteEventTrigger,
  organizationId: string,
  update: BookingNoteUpdatedEvent,
  onError: (error: unknown) => void,
): Promise<boolean> {
  try {
    await trigger(
      getBookingNotesChannelName(organizationId, update.bookingId),
      "booking-note-updated",
      update,
    );

    return true;
  } catch (error) {
    onError(error);
    return false;
  }
}

export function getRemoteNoteEventAction(
  update: BookingNoteUpdatedEvent | null | undefined,
  context: RemoteNoteEventContext,
): RemoteNoteEventAction {
  if (
    !update ||
    update.bookingId !== context.bookingId ||
    !Number.isSafeInteger(update.version) ||
    update.version <= context.currentVersion
  ) {
    return "ignore";
  }

  if (context.hasUnsavedChanges || context.isSaving) {
    return "preserve-draft";
  }

  return "refresh";
}

export function getNewerBookingNoteUpdate(
  current: BookingNoteUpdatedEvent | null,
  incoming: BookingNoteUpdatedEvent,
): BookingNoteUpdatedEvent {
  if (!current || incoming.version > current.version) {
    return incoming;
  }

  return current;
}
