import assert from "node:assert/strict";
import test from "node:test";

import {
  getBookingNotesChannelName,
  getNewerBookingNoteUpdate,
  getRemoteNoteEventAction,
  publishBookingNoteUpdated,
  type BookingNoteEventTrigger,
  type BookingNoteUpdatedEvent,
} from "./collaboration";

const update: BookingNoteUpdatedEvent = {
  bookingId: "booking-123",
  version: 3,
  updatedAt: "2026-12-06T12:00:00.000Z",
  updatedBy: {
    id: "member-1",
    name: "Omar Farooq",
  },
};

test("creates an organization- and booking-scoped presence channel", () => {
  assert.equal(
    getBookingNotesChannelName("org-1", "booking-123"),
    "presence-org-org-1-booking-booking-123",
  );

  assert.notEqual(
    getBookingNotesChannelName("org-1", "booking-123"),
    getBookingNotesChannelName("org-2", "booking-123"),
  );

  assert.notEqual(
    getBookingNotesChannelName("org-1", "booking-123"),
    getBookingNotesChannelName("org-1", "booking-456"),
  );
});

test("broadcasts a note update to collaborators on the correct channel only", async () => {
  const ownerEvents: BookingNoteUpdatedEvent[] = [];
  const memberEvents: BookingNoteUpdatedEvent[] = [];
  const otherOrganizationEvents: BookingNoteUpdatedEvent[] = [];
  const otherBookingEvents: BookingNoteUpdatedEvent[] = [];

  const ownerChannel = getBookingNotesChannelName("org-1", "booking-123");

  const memberChannel = getBookingNotesChannelName("org-1", "booking-123");

  const otherOrganizationChannel = getBookingNotesChannelName(
    "org-2",
    "booking-123",
  );

  const otherBookingChannel = getBookingNotesChannelName(
    "org-1",
    "booking-456",
  );

  const subscribers = new Map<
    string,
    ((event: BookingNoteUpdatedEvent) => void)[]
  >();

  function subscribe(
    channelName: string,
    receive: (event: BookingNoteUpdatedEvent) => void,
  ) {
    const current = subscribers.get(channelName) ?? [];
    subscribers.set(channelName, [...current, receive]);
  }

  subscribe(ownerChannel, (event) => ownerEvents.push(event));
  subscribe(memberChannel, (event) => memberEvents.push(event));

  subscribe(otherOrganizationChannel, (event) =>
    otherOrganizationEvents.push(event),
  );

  subscribe(otherBookingChannel, (event) => otherBookingEvents.push(event));

  const trigger: BookingNoteEventTrigger = async (
    channelName,
    eventName,
    data,
  ) => {
    assert.equal(eventName, "booking-note-updated");

    for (const receive of subscribers.get(channelName) ?? []) {
      receive(data);
    }
  };

  const published = await publishBookingNoteUpdated(
    trigger,
    "org-1",
    update,
    (error) => {
      throw error;
    },
  );

  assert.equal(published, true);

  assert.deepEqual(ownerEvents, [update]);
  assert.deepEqual(memberEvents, [update]);
  assert.deepEqual(otherOrganizationEvents, []);
  assert.deepEqual(otherBookingEvents, []);
});

test("Pusher publishing failure does not escape the publishing helper", async () => {
  const expectedError = new Error("Pusher is unavailable");
  let reportedError: unknown;

  const trigger: BookingNoteEventTrigger = async () => {
    throw expectedError;
  };

  const published = await publishBookingNoteUpdated(
    trigger,
    "org-1",
    update,
    (error) => {
      reportedError = error;
    },
  );

  assert.equal(published, false);
  assert.equal(reportedError, expectedError);
});

test("a new remote version requests a refresh when the editor is clean", () => {
  const action = getRemoteNoteEventAction(update, {
    bookingId: "booking-123",
    currentVersion: 2,
    hasUnsavedChanges: false,
    isSaving: false,
  });

  assert.equal(action, "refresh");
});

test("a remote update preserves an editor's unsaved draft", () => {
  const action = getRemoteNoteEventAction(update, {
    bookingId: "booking-123",
    currentVersion: 2,
    hasUnsavedChanges: true,
    isSaving: false,
  });

  assert.equal(action, "preserve-draft");
});

test("a remote update preserves the draft while a save is in progress", () => {
  const action = getRemoteNoteEventAction(update, {
    bookingId: "booking-123",
    currentVersion: 2,
    hasUnsavedChanges: false,
    isSaving: true,
  });

  assert.equal(action, "preserve-draft");
});

test("stale, duplicate, and unrelated booking events are ignored", () => {
  const context = {
    bookingId: "booking-123",
    currentVersion: 3,
    hasUnsavedChanges: false,
    isSaving: false,
  };

  assert.equal(
    getRemoteNoteEventAction({ ...update, version: 2 }, context),
    "ignore",
  );

  assert.equal(getRemoteNoteEventAction(update, context), "ignore");

  assert.equal(
    getRemoteNoteEventAction(
      { ...update, bookingId: "another-booking" },
      context,
    ),
    "ignore",
  );

  assert.equal(
    getRemoteNoteEventAction({ ...update, version: Number.NaN }, context),
    "ignore",
  );
});

test("out-of-order events cannot replace a newer pending update", () => {
  const newerUpdate = { ...update, version: 5 };
  const olderUpdate = { ...update, version: 4 };

  assert.equal(
    getNewerBookingNoteUpdate(newerUpdate, olderUpdate),
    newerUpdate,
  );

  assert.equal(
    getNewerBookingNoteUpdate(olderUpdate, newerUpdate),
    newerUpdate,
  );
});
