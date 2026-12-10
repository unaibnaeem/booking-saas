"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { getPusherClient } from "@/lib/pusher/client";

import {
  getNewerBookingNoteUpdate,
  getRemoteNoteEventAction,
  type BookingNoteUpdatedEvent,
} from "@/features/bookings/notes/collaboration";

import {
  ApiRequestError,
  fetchBookingNote,
  getErrorMessage,
  updateBookingNote,
} from "@/features/bookings/notes/api";

import type {
  BookingNote,
  BookingViewer,
  ClientEventMetadata,
  PresenceMembers,
  TriggerableChannel,
} from "@/features/bookings/notes/types";

function toBookingViewer(member: unknown): BookingViewer | null {
  if (typeof member !== "object" || member === null) {
    return null;
  }

  const candidate = member as {
    id?: unknown;
    info?: unknown;
  };

  if (typeof candidate.id !== "string") {
    return null;
  }

  const info =
    typeof candidate.info === "object" && candidate.info !== null
      ? (candidate.info as { name?: unknown })
      : null;

  const name =
    typeof info?.name === "string" && info.name.trim().length > 0
      ? info.name.trim()
      : "Team member";

  return {
    id: candidate.id,
    name,
  };
}

function getTypingLabel(typingUsers: BookingViewer[]): string | null {
  const names = typingUsers.map((user) => user.name);

  if (names.length === 0) {
    return null;
  }

  if (names.length === 1) {
    return `${names[0]} is typing...`;
  }

  if (names.length === 2) {
    return `${names[0]} and ${names[1]} are typing...`;
  }

  return `${names.length} people are typing...`;
}

function subscribeToBrowserOnlineStatus(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);

  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

function getBrowserOnlineStatus(): boolean {
  return navigator.onLine;
}

function getServerBrowserOnlineStatus(): boolean {
  return true;
}

export function useBookingNotes(bookingId: string) {
  const [note, setNote] = useState<BookingNote | null>(null);
  const [draft, setDraft] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoSavePaused, setIsAutoSavePaused] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [remoteUpdate, setRemoteUpdate] =
    useState<BookingNoteUpdatedEvent | null>(null);

  const [viewers, setViewers] = useState<BookingViewer[]>([]);
  const [typingViewers, setTypingViewers] = useState<BookingViewer[]>([]);

  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "connected" | "reconnecting" | "unavailable"
  >("connecting");

  const isBrowserOnline = useSyncExternalStore(
    subscribeToBrowserOnlineStatus,
    getBrowserOnlineStatus,
    getServerBrowserOnlineStatus,
  );

  // Keep refs synchronized with the editor for real-time callbacks.
  const draftRef = useRef("");
  const savedContentRef = useRef("");
  const versionRef = useRef(0);
  const isDirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const remoteUpdateRef = useRef<BookingNoteUpdatedEvent | null>(null);
  const hasConnectedRef = useRef(false);

  // Presence and typing state used by Pusher callbacks.
  const viewersRef = useRef<BookingViewer[]>([]);
  const currentUserIdRef = useRef<string | null>(null);
  const typingChannelRef = useRef<TriggerableChannel | null>(null);

  const isLocalTypingRef = useRef(false);
  const lastTypingBroadcastAtRef = useRef(0);

  const localTypingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const typingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const isDirty = draft !== (note?.content ?? "");
  const typingLabel = getTypingLabel(typingViewers);

  useEffect(() => {
    console.info("[Pusher UI] Status rendered:", {
      realtimeStatus,
      browserOnline: isBrowserOnline,
    });
  }, [realtimeStatus, isBrowserOnline]);

  const applyNote = useCallback((nextNote: BookingNote) => {
    savedContentRef.current = nextNote.content;
    draftRef.current = nextNote.content;
    versionRef.current = nextNote.version;
    isDirtyRef.current = false;
    remoteUpdateRef.current = null;

    setNote(nextNote);
    setDraft(nextNote.content);
    setRemoteUpdate(null);
    setIsAutoSavePaused(false);
  }, []);

  const showRemoteUpdate = useCallback((update: BookingNoteUpdatedEvent) => {
    const currentUpdate = remoteUpdateRef.current;
    const newerUpdate = getNewerBookingNoteUpdate(currentUpdate, update);

    if (newerUpdate === currentUpdate) {
      return;
    }

    remoteUpdateRef.current = newerUpdate;
    setRemoteUpdate(newerUpdate);
  }, []);

  const refreshLatestNote = useCallback(
    async (discardDraft: boolean, remoteSave = false) => {
      if (discardDraft) {
        setIsRefreshing(true);
      }

      try {
        const result = await fetchBookingNote(bookingId);
        const latestNote = result.note;
        const hasNewerVersion = latestNote.version > versionRef.current;

        // Preserve unsaved edits when a remote update arrives.
        if (!discardDraft && (isDirtyRef.current || isSavingRef.current)) {
          if (hasNewerVersion) {
            showRemoteUpdate({
              bookingId,
              version: latestNote.version,
              updatedAt: latestNote.updatedAt ?? "",
              updatedBy: latestNote.updatedBy,
            });
          }

          return;
        }

        if (discardDraft || hasNewerVersion) {
          applyNote(latestNote);
          setErrorMessage(null);

          setSaveMessage(
            remoteSave
              ? `${latestNote.updatedBy?.name ?? "A team member"} saved changes.`
              : null,
          );
        } else if (remoteSave) {
          setSaveMessage(
            `${latestNote.updatedBy?.name ?? "A team member"} saved changes.`,
          );
        }
      } catch (error) {
        setErrorMessage(getErrorMessage(error));
      } finally {
        if (discardDraft) {
          setIsRefreshing(false);
        }
      }
    },
    [bookingId, applyNote, showRemoteUpdate],
  );

  // Monitor the Pusher connection and browser network status.
  useEffect(() => {
    const pusher = getPusherClient();

    const clearPresence = () => {
      if (localTypingStopTimerRef.current) {
        clearTimeout(localTypingStopTimerRef.current);
        localTypingStopTimerRef.current = null;
      }

      isLocalTypingRef.current = false;
      lastTypingBroadcastAtRef.current = 0;

      viewersRef.current = [];
      setViewers([]);
      setTypingViewers([]);

      for (const timer of typingTimeoutsRef.current.values()) {
        clearTimeout(timer);
      }

      typingTimeoutsRef.current.clear();
    };

    const handleConnectionStateChange = (states: {
      previous: string;
      current: string;
    }) => {
      console.info("[Pusher] Connection state:", states);

      const currentState = states.current;

      if (currentState === "connected") {
        if (hasConnectedRef.current) {
          setRealtimeStatus("reconnecting");
        }

        return;
      }

      if (currentState === "connecting") {
        setRealtimeStatus(
          hasConnectedRef.current ? "reconnecting" : "connecting",
        );

        clearPresence();
        return;
      }

      if (currentState === "unavailable") {
        setRealtimeStatus(
          hasConnectedRef.current ? "reconnecting" : "unavailable",
        );

        clearPresence();
        return;
      }

      if (currentState === "failed" || currentState === "disconnected") {
        setRealtimeStatus("unavailable");
        clearPresence();
      }
    };

    const handleBrowserOffline = () => {
      console.warn("[Browser] Offline event:", navigator.onLine);

      setRealtimeStatus("unavailable");
      clearPresence();
    };

    const handleBrowserOnline = () => {
      const connectionState = pusher.connection.state;

      console.warn("[Browser] Online event:", navigator.onLine);

      console.info("[Pusher] State before reconnect attempt:", connectionState);

      setRealtimeStatus(
        hasConnectedRef.current ? "reconnecting" : "connecting",
      );

      if (isDirtyRef.current && !remoteUpdateRef.current) {
        setIsAutoSavePaused(false);
        setErrorMessage(null);
      }

      // Do not repeatedly restart an unsupported connection.
      if (connectionState === "failed") {
        setRealtimeStatus("unavailable");
        return;
      }

      console.info("[Pusher] Restarting connection after network recovery.");

      pusher.disconnect();
      pusher.connect();
    };

    pusher.connection.bind("state_change", handleConnectionStateChange);

    window.addEventListener("offline", handleBrowserOffline);
    window.addEventListener("online", handleBrowserOnline);

    return () => {
      pusher.connection.unbind("state_change", handleConnectionStateChange);

      window.removeEventListener("offline", handleBrowserOffline);
      window.removeEventListener("online", handleBrowserOnline);
    };
  }, []);

  // Load notes and subscribe to the server-provided presence channel.
  useEffect(() => {
    let active = true;
    let cleanupChannel: (() => void) | null = null;

    async function initialize() {
      setErrorMessage(null);
      setRealtimeStatus("connecting");
      setViewers([]);
      setTypingViewers([]);
      viewersRef.current = [];
      currentUserIdRef.current = null;

      try {
        const result = await fetchBookingNote(bookingId);

        if (!active) {
          return;
        }

        applyNote(result.note);
        setIsLoading(false);

        const pusher = getPusherClient();
        const channel = pusher.subscribe(result.channelName);

        const presenceChannel = channel as typeof channel & {
          members: PresenceMembers;
        };

        typingChannelRef.current = channel;

        const clearTypingForUser = (userId: string) => {
          const existingTimer = typingTimeoutsRef.current.get(userId);

          if (existingTimer) {
            clearTimeout(existingTimer);
            typingTimeoutsRef.current.delete(userId);
          }

          setTypingViewers((current) =>
            current.filter((viewer) => viewer.id !== userId),
          );
        };

        const handleNoteUpdated = (update: BookingNoteUpdatedEvent) => {
          const action = getRemoteNoteEventAction(update, {
            bookingId,
            currentVersion: versionRef.current,
            hasUnsavedChanges: isDirtyRef.current,
            isSaving: isSavingRef.current,
          });

          if (action === "ignore") {
            return;
          }

          if (action === "preserve-draft") {
            showRemoteUpdate(update);
            return;
          }

          void refreshLatestNote(false, true);
        };

        const handleSubscriptionSucceeded = () => {
          if (!active) {
            console.warn(
              "[Pusher] Ignored subscription success from inactive effect.",
              result.channelName,
            );
            return;
          }

          console.info("[Pusher] Active presence subscription succeeded.", {
            channelName: result.channelName,
            connectionState: pusher.connection.state,
            browserOnline: navigator.onLine,
          });

          if (pusher.connection.state !== "connected") {
            console.warn(
              "[Pusher] Subscription succeeded, but WebSocket is not connected.",
              pusher.connection.state,
            );
            return;
          }

          hasConnectedRef.current = true;
          setRealtimeStatus("connected");

          currentUserIdRef.current = presenceChannel.members.me?.id ?? null;

          const currentViewers: BookingViewer[] = [];

          presenceChannel.members.each((member) => {
            const viewer = toBookingViewer(member);

            if (viewer) {
              currentViewers.push(viewer);
            }
          });

          viewersRef.current = currentViewers;
          setViewers(currentViewers);

          if (isLocalTypingRef.current) {
            channel.trigger("client-typing", {});
            lastTypingBroadcastAtRef.current = Date.now();
          }

          void refreshLatestNote(false);
        };

        const handleMemberAdded = (member: unknown) => {
          if (!active) {
            return;
          }

          const viewer = toBookingViewer(member);

          if (!viewer) {
            return;
          }

          const nextViewers = [
            ...viewersRef.current.filter((item) => item.id !== viewer.id),
            viewer,
          ];

          viewersRef.current = nextViewers;
          setViewers(nextViewers);
        };

        const handleMemberRemoved = (member: unknown) => {
          if (!active) {
            return;
          }

          const viewer = toBookingViewer(member);

          if (!viewer) {
            return;
          }

          const nextViewers = viewersRef.current.filter(
            (item) => item.id !== viewer.id,
          );

          viewersRef.current = nextViewers;
          setViewers(nextViewers);
          clearTypingForUser(viewer.id);
        };

        // Pusher supplies the authenticated sender's user_id as metadata.
        // We deliberately do not accept a user ID in the event payload.
        const handleClientTyping = (
          _data: unknown,
          metadata?: ClientEventMetadata,
        ) => {
          if (!active) {
            return;
          }

          const senderId = metadata?.user_id;

          if (!senderId || senderId === currentUserIdRef.current) {
            return;
          }

          const sender = viewersRef.current.find(
            (viewer) => viewer.id === senderId,
          );

          if (!sender) {
            return;
          }

          setTypingViewers((current) =>
            current.some((viewer) => viewer.id === senderId)
              ? current
              : [...current, sender],
          );

          const previousTimer = typingTimeoutsRef.current.get(senderId);

          if (previousTimer) {
            clearTimeout(previousTimer);
          }

          const timeout = setTimeout(() => {
            typingTimeoutsRef.current.delete(senderId);

            setTypingViewers((current) =>
              current.filter((viewer) => viewer.id !== senderId),
            );
          }, 3_000);

          typingTimeoutsRef.current.set(senderId, timeout);
        };

        const handleClientStoppedTyping = (
          _data: unknown,
          metadata?: ClientEventMetadata,
        ) => {
          if (!active) {
            return;
          }

          const senderId = metadata?.user_id;

          if (!senderId || senderId === currentUserIdRef.current) {
            return;
          }

          clearTypingForUser(senderId);
        };

        const handleSubscriptionError = (error: unknown) => {
          if (!active) {
            return;
          }

          console.error("[Pusher] Presence subscription failed:", error);

          setRealtimeStatus("unavailable");
          viewersRef.current = [];
          setViewers([]);
          setTypingViewers([]);

          for (const timer of typingTimeoutsRef.current.values()) {
            clearTimeout(timer);
          }

          typingTimeoutsRef.current.clear();
        };

        channel.bind("booking-note-updated", handleNoteUpdated);
        channel.bind(
          "pusher:subscription_succeeded",
          handleSubscriptionSucceeded,
        );
        channel.bind("pusher:member_added", handleMemberAdded);
        channel.bind("pusher:member_removed", handleMemberRemoved);
        channel.bind("client-typing", handleClientTyping);
        channel.bind("client-stopped-typing", handleClientStoppedTyping);
        channel.bind("pusher:subscription_error", handleSubscriptionError);

        cleanupChannel = () => {
          if (isLocalTypingRef.current) {
            channel.trigger("client-stopped-typing", {});
          }

          isLocalTypingRef.current = false;
          lastTypingBroadcastAtRef.current = 0;
          typingChannelRef.current = null;
          currentUserIdRef.current = null;
          viewersRef.current = [];

          if (localTypingStopTimerRef.current) {
            clearTimeout(localTypingStopTimerRef.current);
            localTypingStopTimerRef.current = null;
          }

          for (const timer of typingTimeoutsRef.current.values()) {
            clearTimeout(timer);
          }

          typingTimeoutsRef.current.clear();

          channel.unbind("booking-note-updated", handleNoteUpdated);
          channel.unbind(
            "pusher:subscription_succeeded",
            handleSubscriptionSucceeded,
          );
          channel.unbind("pusher:member_added", handleMemberAdded);
          channel.unbind("pusher:member_removed", handleMemberRemoved);
          channel.unbind("client-typing", handleClientTyping);
          channel.unbind("client-stopped-typing", handleClientStoppedTyping);
          channel.unbind("pusher:subscription_error", handleSubscriptionError);

          pusher.unsubscribe(result.channelName);
        };

        // Handle a component unmount while the subscription is being set up.
        if (!active) {
          cleanupChannel();
          cleanupChannel = null;
        }
      } catch (error) {
        if (active) {
          setErrorMessage(getErrorMessage(error));
          setIsLoading(false);
          setRealtimeStatus("unavailable");
          setViewers([]);
          setTypingViewers([]);
        }
      }
    }

    void initialize();

    return () => {
      active = false;
      cleanupChannel?.();
    };
  }, [bookingId, applyNote, refreshLatestNote, showRemoteUpdate]);

  function handleDraftChange(value: string) {
    draftRef.current = value;
    isDirtyRef.current = value !== savedContentRef.current;

    setDraft(value);
    setSaveMessage(null);
    setErrorMessage(null);
    setIsAutoSavePaused(false);

    // Do not broadcast typing events without an active live connection.
    if (!isBrowserOnline || realtimeStatus !== "connected") {
      if (localTypingStopTimerRef.current) {
        clearTimeout(localTypingStopTimerRef.current);
        localTypingStopTimerRef.current = null;
      }

      isLocalTypingRef.current = false;
      lastTypingBroadcastAtRef.current = 0;
      return;
    }

    // Broadcast at most once per second.
    const now = Date.now();

    if (
      !isLocalTypingRef.current ||
      now - lastTypingBroadcastAtRef.current >= 1_000
    ) {
      typingChannelRef.current?.trigger("client-typing", {});
      lastTypingBroadcastAtRef.current = now;
    }

    isLocalTypingRef.current = true;

    if (localTypingStopTimerRef.current) {
      clearTimeout(localTypingStopTimerRef.current);
    }

    localTypingStopTimerRef.current = setTimeout(() => {
      if (navigator.onLine) {
        typingChannelRef.current?.trigger("client-stopped-typing", {});
      }

      isLocalTypingRef.current = false;
      lastTypingBroadcastAtRef.current = 0;
      localTypingStopTimerRef.current = null;
    }, 1_500);
  }

  const handleSave = useCallback(async () => {
    if (
      !isBrowserOnline ||
      !note ||
      !isDirtyRef.current ||
      isSavingRef.current ||
      remoteUpdateRef.current
    ) {
      return;
    }

    const expectedVersion = versionRef.current;
    const contentToSave = draftRef.current;

    isSavingRef.current = true;
    setIsSaving(true);
    setIsAutoSavePaused(false);
    setErrorMessage(null);
    setSaveMessage(null);

    try {
      const savedNote = await updateBookingNote(
        bookingId,
        contentToSave,
        expectedVersion,
      );

      const pendingRemoteUpdate =
        remoteUpdateRef.current as BookingNoteUpdatedEvent | null;

      applyNote(savedNote);

      if (
        pendingRemoteUpdate &&
        pendingRemoteUpdate.version > savedNote.version
      ) {
        showRemoteUpdate(pendingRemoteUpdate);
      }

      setSaveMessage("All changes saved.");
    } catch (error) {
      setIsAutoSavePaused(true);
      setErrorMessage(getErrorMessage(error));

      if (error instanceof ApiRequestError && error.status === 409) {
        try {
          const result = await fetchBookingNote(bookingId);
          const latestNote = result.note;

          if (latestNote.version > versionRef.current) {
            showRemoteUpdate({
              bookingId,
              version: latestNote.version,
              updatedAt: latestNote.updatedAt ?? "",
              updatedBy: latestNote.updatedBy,
            });
          }
        } catch (refreshError) {
          console.error(
            "Unable to retrieve latest notes after conflict:",
            refreshError,
          );
        }
      }
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  }, [bookingId, note, isBrowserOnline, applyNote, showRemoteUpdate]);

  // Automatically save two seconds after the user stops editing.
  useEffect(() => {
    if (
      !isBrowserOnline ||
      !note ||
      isLoading ||
      !isDirty ||
      isSaving ||
      remoteUpdate ||
      isAutoSavePaused
    ) {
      return;
    }

    const timeout = setTimeout(() => {
      void handleSave();
    }, 2_000);

    return () => {
      clearTimeout(timeout);
    };
  }, [
    draft,
    isBrowserOnline,
    note,
    isLoading,
    isDirty,
    isSaving,
    remoteUpdate,
    isAutoSavePaused,
    handleSave,
  ]);

  return {
    note,
    draft,

    isLoading,
    isRefreshing,
    isSaving,
    isAutoSavePaused,
    isBrowserOnline,

    errorMessage,
    saveMessage,
    remoteUpdate,

    viewers,
    typingLabel,
    realtimeStatus,

    isDirty,

    handleDraftChange,
    handleSave,
    refreshLatestNote,
  };
}
