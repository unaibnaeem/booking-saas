"use client";

import { useParams } from "next/navigation";

import { useBookingNotes } from "@/features/bookings/hooks/use-booking-notes";

import { BookingNotesPageHeader } from "@/features/bookings/components/notes/booking-notes-page-header";
import { BookingNotesStatusBanners } from "@/features/bookings/components/notes/booking-notes-status-banners";
import { BookingNotesEditor } from "@/features/bookings/components/notes/booking-notes-editor";

export default function BookingNotesPage() {
  const params = useParams<{ id: string }>();
  const bookingId = params.id;

  const {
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
  } = useBookingNotes(bookingId);

  const updatedAtLabel = note?.updatedAt
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(note.updatedAt))
    : null;

  return (
    <main className="bg-background min-h-[calc(100vh-4rem)]">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <BookingNotesPageHeader
          bookingId={bookingId}
          isBrowserOnline={isBrowserOnline}
          realtimeStatus={realtimeStatus}
        />

        <BookingNotesStatusBanners
          isBrowserOnline={isBrowserOnline}
          realtimeStatus={realtimeStatus}
          errorMessage={errorMessage}
          hasNote={note !== null}
          isRefreshing={isRefreshing}
          isSaving={isSaving}
          remoteUpdate={remoteUpdate}
          onRefreshLatest={() => void refreshLatestNote(true)}
        />

        <BookingNotesEditor
          updatedBy={note?.updatedBy?.name ?? null}
          updatedAtLabel={updatedAtLabel}
          viewers={viewers}
          isLoading={isLoading}
          hasNote={note !== null}
          draft={draft}
          typingLabel={typingLabel}
          isBrowserOnline={isBrowserOnline}
          isSaving={isSaving}
          isDirty={isDirty}
          hasRemoteUpdate={remoteUpdate !== null}
          isAutoSavePaused={isAutoSavePaused}
          saveMessage={saveMessage}
          onDraftChange={handleDraftChange}
          onSave={() => void handleSave()}
        />
      </div>
    </main>
  );
}

//
//
//
//
//
//
// "use client";

// import {
//   useCallback,
//   useEffect,
//   useRef,
//   useState,
//   useSyncExternalStore,
// } from "react";
// import Link from "next/link";
// import { useParams } from "next/navigation";

// import { getPusherClient } from "@/lib/pusher/client";

// import {
//   getNewerBookingNoteUpdate,
//   getRemoteNoteEventAction,
//   type BookingNoteUpdatedEvent,
// } from "@/features/bookings/notes/collaboration";

// import { ButtonSpinner } from "@/components/ui/button-spinner";

// type BookingNote = {
//   content: string;
//   version: number;
//   updatedAt: string | null;
//   updatedBy: {
//     id: string;
//     name: string;
//   } | null;
// };

// type BookingNoteApiResult = {
//   note: BookingNote;
//   channelName: string;
// };

// type BookingViewer = {
//   id: string;
//   name: string;
// };

// type PresenceMembers = {
//   each: (callback: (member: unknown) => void) => void;
//   me?: {
//     id: string;
//   };
// };

// type ClientEventMetadata = {
//   user_id?: string;
// };

// type TriggerableChannel = {
//   trigger: (eventName: string, data: Record<string, unknown>) => boolean;
// };

// type ApiEnvelope = {
//   data?: {
//     note?: BookingNote;
//     channelName?: string;
//   };
//   error?: {
//     message?: string;
//     code?: string;
//   };
// };

// class ApiRequestError extends Error {
//   constructor(
//     message: string,
//     public readonly status: number,
//   ) {
//     super(message);
//     this.name = "ApiRequestError";
//   }
// }

// async function fetchBookingNote(
//   bookingId: string,
// ): Promise<BookingNoteApiResult> {
//   const response = await fetch(
//     `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
//     {
//       method: "GET",
//       cache: "no-store",
//     },
//   );

//   const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

//   if (!response.ok) {
//     throw new ApiRequestError(
//       body?.error?.message ?? "Unable to retrieve booking notes.",
//       response.status,
//     );
//   }

//   if (!body?.data?.note || !body.data.channelName) {
//     throw new Error("The server returned an invalid notes response.");
//   }

//   return {
//     note: body.data.note,
//     channelName: body.data.channelName,
//   };
// }

// async function updateBookingNote(
//   bookingId: string,
//   content: string,
//   expectedVersion: number,
// ): Promise<BookingNote> {
//   const response = await fetch(
//     `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
//     {
//       method: "PUT",
//       headers: {
//         "Content-Type": "application/json",
//       },
//       body: JSON.stringify({
//         content,
//         expectedVersion,
//       }),
//     },
//   );

//   const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

//   if (!response.ok) {
//     throw new ApiRequestError(
//       body?.error?.message ?? "Unable to save booking notes.",
//       response.status,
//     );
//   }

//   if (!body?.data?.note) {
//     throw new Error("The server returned an invalid notes response.");
//   }

//   return body.data.note;
// }

// function getErrorMessage(error: unknown): string {
//   if (error instanceof Error) {
//     return error.message;
//   }

//   return "Something went wrong. Please try again.";
// }

// function toBookingViewer(member: unknown): BookingViewer | null {
//   if (typeof member !== "object" || member === null) {
//     return null;
//   }

//   const candidate = member as {
//     id?: unknown;
//     info?: unknown;
//   };

//   if (typeof candidate.id !== "string") {
//     return null;
//   }

//   const info =
//     typeof candidate.info === "object" && candidate.info !== null
//       ? (candidate.info as { name?: unknown })
//       : null;

//   const name =
//     typeof info?.name === "string" && info.name.trim().length > 0
//       ? info.name.trim()
//       : "Team member";

//   return {
//     id: candidate.id,
//     name,
//   };
// }

// function getViewerInitials(name: string): string {
//   const parts = name.trim().split(/\s+/).filter(Boolean);

//   return (
//     parts
//       .slice(0, 2)
//       .map((part) => part.charAt(0).toUpperCase())
//       .join("") || "?"
//   );
// }

// function getTypingLabel(typingUsers: BookingViewer[]): string | null {
//   const names = typingUsers.map((user) => user.name);

//   if (names.length === 0) {
//     return null;
//   }

//   if (names.length === 1) {
//     return `${names[0]} is typing...`;
//   }

//   if (names.length === 2) {
//     return `${names[0]} and ${names[1]} are typing...`;
//   }

//   return `${names.length} people are typing...`;
// }

// function subscribeToBrowserOnlineStatus(onChange: () => void) {
//   window.addEventListener("online", onChange);
//   window.addEventListener("offline", onChange);

//   return () => {
//     window.removeEventListener("online", onChange);
//     window.removeEventListener("offline", onChange);
//   };
// }

// function getBrowserOnlineStatus(): boolean {
//   return navigator.onLine;
// }

// function getServerBrowserOnlineStatus(): boolean {
//   return true;
// }

// export default function BookingNotesPage() {
//   const params = useParams<{ id: string }>();
//   const bookingId = params.id;

//   const [note, setNote] = useState<BookingNote | null>(null);
//   const [draft, setDraft] = useState("");

//   const [isLoading, setIsLoading] = useState(true);
//   const [isRefreshing, setIsRefreshing] = useState(false);
//   const [isSaving, setIsSaving] = useState(false);
//   const [isAutoSavePaused, setIsAutoSavePaused] = useState(false);

//   const [errorMessage, setErrorMessage] = useState<string | null>(null);
//   const [saveMessage, setSaveMessage] = useState<string | null>(null);

//   const [remoteUpdate, setRemoteUpdate] =
//     useState<BookingNoteUpdatedEvent | null>(null);

//   const [viewers, setViewers] = useState<BookingViewer[]>([]);
//   const [typingViewers, setTypingViewers] = useState<BookingViewer[]>([]);

//   const [realtimeStatus, setRealtimeStatus] = useState<
//     "connecting" | "connected" | "reconnecting" | "unavailable"
//   >("connecting");

//   const isBrowserOnline = useSyncExternalStore(
//     subscribeToBrowserOnlineStatus,
//     getBrowserOnlineStatus,
//     getServerBrowserOnlineStatus,
//   );

//   // Keep refs synchronized with the editor for real-time callbacks.
//   const draftRef = useRef("");
//   const savedContentRef = useRef("");
//   const versionRef = useRef(0);
//   const isDirtyRef = useRef(false);
//   const isSavingRef = useRef(false);
//   const remoteUpdateRef = useRef<BookingNoteUpdatedEvent | null>(null);
//   const hasConnectedRef = useRef(false);

//   // Presence and typing state used by Pusher callbacks.
//   const viewersRef = useRef<BookingViewer[]>([]);
//   const currentUserIdRef = useRef<string | null>(null);
//   const typingChannelRef = useRef<TriggerableChannel | null>(null);

//   const isLocalTypingRef = useRef(false);
//   const lastTypingBroadcastAtRef = useRef(0);

//   const localTypingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
//     null,
//   );

//   const typingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
//     new Map(),
//   );

//   const isDirty = draft !== (note?.content ?? "");
//   const typingLabel = getTypingLabel(typingViewers);

//   //
//   useEffect(() => {
//     console.info("[Pusher UI] Status rendered:", {
//       realtimeStatus,
//       browserOnline: isBrowserOnline,
//     });
//   }, [realtimeStatus, isBrowserOnline]);

//   const applyNote = useCallback((nextNote: BookingNote) => {
//     savedContentRef.current = nextNote.content;
//     draftRef.current = nextNote.content;
//     versionRef.current = nextNote.version;
//     isDirtyRef.current = false;
//     remoteUpdateRef.current = null;

//     setNote(nextNote);
//     setDraft(nextNote.content);
//     setRemoteUpdate(null);
//     setIsAutoSavePaused(false);
//   }, []);

//   const showRemoteUpdate = useCallback((update: BookingNoteUpdatedEvent) => {
//     const currentUpdate = remoteUpdateRef.current;
//     const newerUpdate = getNewerBookingNoteUpdate(currentUpdate, update);

//     if (newerUpdate === currentUpdate) {
//       return;
//     }

//     remoteUpdateRef.current = newerUpdate;
//     setRemoteUpdate(newerUpdate);
//   }, []);

//   const refreshLatestNote = useCallback(
//     async (discardDraft: boolean, remoteSave = false) => {
//       if (discardDraft) {
//         setIsRefreshing(true);
//       }

//       try {
//         const result = await fetchBookingNote(bookingId);
//         const latestNote = result.note;
//         const hasNewerVersion = latestNote.version > versionRef.current;

//         // Preserve unsaved edits when a remote update arrives.
//         if (!discardDraft && (isDirtyRef.current || isSavingRef.current)) {
//           if (hasNewerVersion) {
//             showRemoteUpdate({
//               bookingId,
//               version: latestNote.version,
//               updatedAt: latestNote.updatedAt ?? "",
//               updatedBy: latestNote.updatedBy,
//             });
//           }

//           return;
//         }

//         if (discardDraft || hasNewerVersion) {
//           applyNote(latestNote);
//           setErrorMessage(null);

//           setSaveMessage(
//             remoteSave
//               ? `${latestNote.updatedBy?.name ?? "A team member"} saved changes.`
//               : null,
//           );
//         } else if (remoteSave) {
//           setSaveMessage(
//             `${latestNote.updatedBy?.name ?? "A team member"} saved changes.`,
//           );
//         }
//       } catch (error) {
//         setErrorMessage(getErrorMessage(error));
//       } finally {
//         if (discardDraft) {
//           setIsRefreshing(false);
//         }
//       }
//     },
//     [bookingId, applyNote, showRemoteUpdate],
//   );

//   useEffect(() => {
//     const pusher = getPusherClient();

//     const clearPresence = () => {
//       if (localTypingStopTimerRef.current) {
//         clearTimeout(localTypingStopTimerRef.current);
//         localTypingStopTimerRef.current = null;
//       }

//       isLocalTypingRef.current = false;
//       lastTypingBroadcastAtRef.current = 0;

//       viewersRef.current = [];
//       setViewers([]);
//       setTypingViewers([]);

//       lastTypingBroadcastAtRef.current = 0;

//       for (const timer of typingTimeoutsRef.current.values()) {
//         clearTimeout(timer);
//       }

//       typingTimeoutsRef.current.clear();
//     };

//     const handleConnectionStateChange = (states: {
//       previous: string;
//       current: string;
//     }) => {
//       console.info("[Pusher] Connection state:", states);

//       const currentState = states.current;

//       if (currentState === "connected") {
//         // Wait for presence subscription to succeed before showing
//         // "Live updates connected".
//         if (hasConnectedRef.current) {
//           setRealtimeStatus("reconnecting");
//         }

//         return;
//       }

//       if (currentState === "connecting") {
//         setRealtimeStatus(
//           hasConnectedRef.current ? "reconnecting" : "connecting",
//         );

//         clearPresence();
//         return;
//       }

//       if (currentState === "unavailable") {
//         setRealtimeStatus(
//           hasConnectedRef.current ? "reconnecting" : "unavailable",
//         );

//         clearPresence();
//         return;
//       }

//       if (currentState === "failed" || currentState === "disconnected") {
//         setRealtimeStatus("unavailable");
//         clearPresence();
//       }
//     };

//     const handleBrowserOffline = () => {
//       console.warn("[Browser] Offline event:", navigator.onLine);

//       setRealtimeStatus("unavailable");
//       clearPresence();
//     };

//     const handleBrowserOnline = () => {
//       const connectionState = pusher.connection.state;

//       console.warn("[Browser] Online event:", navigator.onLine);

//       console.info("[Pusher] State before reconnect attempt:", connectionState);

//       setRealtimeStatus(
//         hasConnectedRef.current ? "reconnecting" : "connecting",
//       );

//       if (isDirtyRef.current && !remoteUpdateRef.current) {
//         setIsAutoSavePaused(false);
//         setErrorMessage(null);
//       }

//       // A failed state means the browser cannot establish a supported
//       // transport. Do not repeatedly restart an unsupported connection.
//       if (connectionState === "failed") {
//         setRealtimeStatus("unavailable");
//         return;
//       }

//       // Restart Pusher to recover from a potentially stale connection.
//       // Existing channel subscriptions will be re-established by Pusher.
//       console.info("[Pusher] Restarting connection after network recovery.");

//       pusher.disconnect();
//       pusher.connect();
//     };

//     pusher.connection.bind("state_change", handleConnectionStateChange);

//     window.addEventListener("offline", handleBrowserOffline);
//     window.addEventListener("online", handleBrowserOnline);

//     return () => {
//       pusher.connection.unbind("state_change", handleConnectionStateChange);

//       window.removeEventListener("offline", handleBrowserOffline);
//       window.removeEventListener("online", handleBrowserOnline);
//     };
//   }, []);

//   // Load notes and subscribe to the server-provided presence channel.
//   useEffect(() => {
//     let active = true;
//     let cleanupChannel: (() => void) | null = null;

//     async function initialize() {
//       setErrorMessage(null);
//       setRealtimeStatus("connecting");
//       setViewers([]);
//       setTypingViewers([]);
//       viewersRef.current = [];
//       currentUserIdRef.current = null;

//       try {
//         const result = await fetchBookingNote(bookingId);

//         if (!active) {
//           return;
//         }

//         applyNote(result.note);
//         setIsLoading(false);

//         const pusher = getPusherClient();
//         const channel = pusher.subscribe(result.channelName);

//         const presenceChannel = channel as typeof channel & {
//           members: PresenceMembers;
//         };

//         typingChannelRef.current = channel;

//         const clearTypingForUser = (userId: string) => {
//           const existingTimer = typingTimeoutsRef.current.get(userId);

//           if (existingTimer) {
//             clearTimeout(existingTimer);
//             typingTimeoutsRef.current.delete(userId);
//           }

//           setTypingViewers((current) =>
//             current.filter((viewer) => viewer.id !== userId),
//           );
//         };

//         const handleNoteUpdated = (update: BookingNoteUpdatedEvent) => {
//           const action = getRemoteNoteEventAction(update, {
//             bookingId,
//             currentVersion: versionRef.current,
//             hasUnsavedChanges: isDirtyRef.current,
//             isSaving: isSavingRef.current,
//           });

//           if (action === "ignore") {
//             return;
//           }

//           if (action === "preserve-draft") {
//             showRemoteUpdate(update);
//             return;
//           }

//           void refreshLatestNote(false, true);
//         };

//         const handleSubscriptionSucceeded = () => {
//           if (!active) {
//             console.warn(
//               "[Pusher] Ignored subscription success from inactive effect.",
//               result.channelName,
//             );
//             return;
//           }

//           console.info("[Pusher] Active presence subscription succeeded.", {
//             channelName: result.channelName,
//             connectionState: pusher.connection.state,
//             browserOnline: navigator.onLine,
//           });

//           if (pusher.connection.state !== "connected") {
//             console.warn(
//               "[Pusher] Subscription succeeded, but WebSocket is not connected.",
//               pusher.connection.state,
//             );
//             return;
//           }

//           hasConnectedRef.current = true;
//           setRealtimeStatus("connected");

//           currentUserIdRef.current = presenceChannel.members.me?.id ?? null;

//           const currentViewers: BookingViewer[] = [];

//           presenceChannel.members.each((member) => {
//             const viewer = toBookingViewer(member);

//             if (viewer) {
//               currentViewers.push(viewer);
//             }
//           });

//           viewersRef.current = currentViewers;
//           setViewers(currentViewers);

//           if (isLocalTypingRef.current) {
//             channel.trigger("client-typing", {});
//             lastTypingBroadcastAtRef.current = Date.now();
//           }

//           void refreshLatestNote(false);
//         };

//         const handleMemberAdded = (member: unknown) => {
//           if (!active) {
//             return;
//           }

//           const viewer = toBookingViewer(member);

//           if (!viewer) {
//             return;
//           }

//           const nextViewers = [
//             ...viewersRef.current.filter((item) => item.id !== viewer.id),
//             viewer,
//           ];

//           viewersRef.current = nextViewers;
//           setViewers(nextViewers);
//         };

//         const handleMemberRemoved = (member: unknown) => {
//           if (!active) {
//             return;
//           }

//           const viewer = toBookingViewer(member);

//           if (!viewer) {
//             return;
//           }

//           const nextViewers = viewersRef.current.filter(
//             (item) => item.id !== viewer.id,
//           );

//           viewersRef.current = nextViewers;
//           setViewers(nextViewers);
//           clearTypingForUser(viewer.id);
//         };

//         // Pusher supplies the authenticated sender's user_id as metadata.
//         // We deliberately do not accept a user ID in the event payload.
//         const handleClientTyping = (
//           _data: unknown,
//           metadata?: ClientEventMetadata,
//         ) => {
//           if (!active) {
//             return;
//           }

//           const senderId = metadata?.user_id;

//           if (!senderId || senderId === currentUserIdRef.current) {
//             return;
//           }

//           // Only show typing for someone confirmed as a channel member.
//           const sender = viewersRef.current.find(
//             (viewer) => viewer.id === senderId,
//           );

//           if (!sender) {
//             return;
//           }

//           setTypingViewers((current) =>
//             current.some((viewer) => viewer.id === senderId)
//               ? current
//               : [...current, sender],
//           );

//           // Refresh the timeout on every typing heartbeat. This also
//           // clears stale indicators if a stopped-typing event is missed.
//           const previousTimer = typingTimeoutsRef.current.get(senderId);

//           if (previousTimer) {
//             clearTimeout(previousTimer);
//           }

//           const timeout = setTimeout(() => {
//             typingTimeoutsRef.current.delete(senderId);

//             setTypingViewers((current) =>
//               current.filter((viewer) => viewer.id !== senderId),
//             );
//           }, 3_000);

//           typingTimeoutsRef.current.set(senderId, timeout);
//         };

//         const handleClientStoppedTyping = (
//           _data: unknown,
//           metadata?: ClientEventMetadata,
//         ) => {
//           if (!active) {
//             return;
//           }

//           const senderId = metadata?.user_id;

//           if (!senderId || senderId === currentUserIdRef.current) {
//             return;
//           }

//           clearTypingForUser(senderId);
//         };

//         const handleSubscriptionError = (error: unknown) => {
//           if (!active) {
//             return;
//           }

//           console.error("[Pusher] Presence subscription failed:", error);

//           setRealtimeStatus("unavailable");
//           viewersRef.current = [];
//           setViewers([]);
//           setTypingViewers([]);

//           for (const timer of typingTimeoutsRef.current.values()) {
//             clearTimeout(timer);
//           }

//           typingTimeoutsRef.current.clear();
//         };

//         channel.bind("booking-note-updated", handleNoteUpdated);
//         channel.bind(
//           "pusher:subscription_succeeded",
//           handleSubscriptionSucceeded,
//         );
//         channel.bind("pusher:member_added", handleMemberAdded);
//         channel.bind("pusher:member_removed", handleMemberRemoved);
//         channel.bind("client-typing", handleClientTyping);
//         channel.bind("client-stopped-typing", handleClientStoppedTyping);
//         channel.bind("pusher:subscription_error", handleSubscriptionError);

//         cleanupChannel = () => {
//           // Tell collaborators that this user stopped typing before leaving.
//           if (isLocalTypingRef.current) {
//             channel.trigger("client-stopped-typing", {});
//           }

//           isLocalTypingRef.current = false;
//           lastTypingBroadcastAtRef.current = 0;
//           typingChannelRef.current = null;
//           currentUserIdRef.current = null;
//           viewersRef.current = [];

//           if (localTypingStopTimerRef.current) {
//             clearTimeout(localTypingStopTimerRef.current);
//             localTypingStopTimerRef.current = null;
//           }

//           for (const timer of typingTimeoutsRef.current.values()) {
//             clearTimeout(timer);
//           }

//           typingTimeoutsRef.current.clear();

//           channel.unbind("booking-note-updated", handleNoteUpdated);
//           channel.unbind(
//             "pusher:subscription_succeeded",
//             handleSubscriptionSucceeded,
//           );
//           channel.unbind("pusher:member_added", handleMemberAdded);
//           channel.unbind("pusher:member_removed", handleMemberRemoved);
//           channel.unbind("client-typing", handleClientTyping);
//           channel.unbind("client-stopped-typing", handleClientStoppedTyping);
//           channel.unbind("pusher:subscription_error", handleSubscriptionError);

//           pusher.unsubscribe(result.channelName);
//         };

//         // Handle a component unmount while the subscription is being set up.
//         if (!active) {
//           cleanupChannel();
//           cleanupChannel = null;
//         }
//       } catch (error) {
//         if (active) {
//           setErrorMessage(getErrorMessage(error));
//           setIsLoading(false);
//           setRealtimeStatus("unavailable");
//           setViewers([]);
//           setTypingViewers([]);
//         }
//       }
//     }

//     void initialize();

//     return () => {
//       active = false;
//       cleanupChannel?.();
//     };
//   }, [bookingId, applyNote, refreshLatestNote, showRemoteUpdate]);

//   function handleDraftChange(value: string) {
//     draftRef.current = value;
//     isDirtyRef.current = value !== savedContentRef.current;

//     setDraft(value);
//     setSaveMessage(null);
//     setErrorMessage(null);
//     setIsAutoSavePaused(false);

//     // Do not broadcast typing events without an active live connection.
//     if (!isBrowserOnline || realtimeStatus !== "connected") {
//       if (localTypingStopTimerRef.current) {
//         clearTimeout(localTypingStopTimerRef.current);
//         localTypingStopTimerRef.current = null;
//       }

//       isLocalTypingRef.current = false;
//       lastTypingBroadcastAtRef.current = 0;
//       return;
//     }

//     // Broadcast at most once per second.
//     const now = Date.now();

//     if (
//       !isLocalTypingRef.current ||
//       now - lastTypingBroadcastAtRef.current >= 1_000
//     ) {
//       typingChannelRef.current?.trigger("client-typing", {});
//       lastTypingBroadcastAtRef.current = now;
//     }

//     isLocalTypingRef.current = true;

//     if (localTypingStopTimerRef.current) {
//       clearTimeout(localTypingStopTimerRef.current);
//     }

//     localTypingStopTimerRef.current = setTimeout(() => {
//       if (navigator.onLine) {
//         typingChannelRef.current?.trigger("client-stopped-typing", {});
//       }

//       isLocalTypingRef.current = false;
//       lastTypingBroadcastAtRef.current = 0;
//       localTypingStopTimerRef.current = null;
//     }, 1_500);
//   }

//   const handleSave = useCallback(async () => {
//     if (
//       !isBrowserOnline ||
//       !note ||
//       !isDirtyRef.current ||
//       isSavingRef.current ||
//       remoteUpdateRef.current
//     ) {
//       return;
//     }

//     const expectedVersion = versionRef.current;
//     const contentToSave = draftRef.current;

//     isSavingRef.current = true;
//     setIsSaving(true);
//     setIsAutoSavePaused(false);
//     setErrorMessage(null);
//     setSaveMessage(null);

//     try {
//       const savedNote = await updateBookingNote(
//         bookingId,
//         contentToSave,
//         expectedVersion,
//       );

//       const pendingRemoteUpdate =
//         remoteUpdateRef.current as BookingNoteUpdatedEvent | null;

//       applyNote(savedNote);

//       // Retain a notification if another edit occurred after this save.
//       if (
//         pendingRemoteUpdate &&
//         pendingRemoteUpdate.version > savedNote.version
//       ) {
//         showRemoteUpdate(pendingRemoteUpdate);
//       }

//       setSaveMessage("All changes saved.");
//     } catch (error) {
//       // Preserve the draft and stop automatic retries until the user
//       // edits again or explicitly retries the save.
//       setIsAutoSavePaused(true);
//       setErrorMessage(getErrorMessage(error));

//       if (error instanceof ApiRequestError && error.status === 409) {
//         try {
//           const result = await fetchBookingNote(bookingId);
//           const latestNote = result.note;

//           if (latestNote.version > versionRef.current) {
//             showRemoteUpdate({
//               bookingId,
//               version: latestNote.version,
//               updatedAt: latestNote.updatedAt ?? "",
//               updatedBy: latestNote.updatedBy,
//             });
//           }
//         } catch (refreshError) {
//           console.error(
//             "Unable to retrieve latest notes after conflict:",
//             refreshError,
//           );
//         }
//       }
//     } finally {
//       isSavingRef.current = false;
//       setIsSaving(false);
//     }
//   }, [bookingId, note, isBrowserOnline, applyNote, showRemoteUpdate]);

//   // Automatically save one second after the user stops editing.
//   useEffect(() => {
//     if (
//       !isBrowserOnline ||
//       !note ||
//       isLoading ||
//       !isDirty ||
//       isSaving ||
//       remoteUpdate ||
//       isAutoSavePaused
//     ) {
//       return;
//     }

//     const timeout = setTimeout(() => {
//       void handleSave();
//     }, 2_000);

//     return () => {
//       clearTimeout(timeout);
//     };
//   }, [
//     draft,
//     isBrowserOnline,
//     note,
//     isLoading,
//     isDirty,
//     isSaving,
//     remoteUpdate,
//     isAutoSavePaused,
//     handleSave,
//   ]);

//   const realtimeLabel = !isBrowserOnline
//     ? "You are offline"
//     : realtimeStatus === "connected"
//       ? "Live updates connected"
//       : realtimeStatus === "reconnecting"
//         ? "Reconnecting to live updates"
//         : realtimeStatus === "connecting"
//           ? "Connecting to live updates"
//           : "Live updates unavailable";

//   const updatedAtLabel = note?.updatedAt
//     ? new Intl.DateTimeFormat(undefined, {
//         dateStyle: "medium",
//         timeStyle: "short",
//       }).format(new Date(note.updatedAt))
//     : null;

//   return (
//     <div className="bg-background min-h-[calc(100vh-4rem)]">
//       <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
//         <Link
//           href={`/bookings/${bookingId}`}
//           className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm font-medium transition-colors"
//         >
//           <span aria-hidden="true">←</span>
//           Back to booking
//         </Link>

//         <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
//           <div>
//             <p className="text-accent text-xs font-semibold tracking-wider uppercase">
//               Booking collaboration
//             </p>

//             <h1 className="text-foreground mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
//               Team notes
//             </h1>

//             <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
//               Share important information about this booking with your
//               organization team. Changes are saved to one shared document.
//             </p>
//           </div>

//           <div
//             className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs"
//             aria-live="polite"
//           >
//             <span
//               className={`size-2 rounded-full ${
//                 !isBrowserOnline || realtimeStatus === "unavailable"
//                   ? "bg-danger"
//                   : realtimeStatus === "connected"
//                     ? "bg-success"
//                     : "bg-warning"
//               }`}
//             />
//             {realtimeLabel}
//           </div>
//         </div>

//         {!isBrowserOnline && (
//           <div
//             role="status"
//             aria-live="polite"
//             className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
//           >
//             <p className="font-semibold">You are offline</p>
//             <p className="mt-1 leading-6">
//               Your current draft is preserved. Autosave and live collaboration
//               will resume when your internet connection returns.
//             </p>
//           </div>
//         )}

//         {isBrowserOnline && realtimeStatus === "reconnecting" && (
//           <div
//             role="status"
//             aria-live="polite"
//             className="border-warning/30 bg-warning/5 text-foreground mt-6 rounded-xl border p-4 text-sm"
//           >
//             <p className="font-semibold">Reconnecting to live collaboration</p>
//             <p className="text-muted-foreground mt-1 leading-6">
//               Your draft is preserved. Active viewers and live updates will
//               return when the connection is restored.
//             </p>
//           </div>
//         )}

//         {isBrowserOnline && realtimeStatus === "unavailable" && (
//           <div
//             role="status"
//             aria-live="polite"
//             className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
//           >
//             <p className="font-semibold">Live collaboration unavailable</p>
//             <p className="mt-1 leading-6">
//               You can continue editing your notes. Your draft is preserved. Try
//               refreshing the page if live updates remain unavailable.
//             </p>
//           </div>
//         )}

//         {errorMessage && (
//           <div
//             role="alert"
//             className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
//           >
//             {errorMessage}

//             {!note && (
//               <button
//                 type="button"
//                 onClick={() => void refreshLatestNote(true)}
//                 disabled={isRefreshing}
//                 className="bg-danger/10 hover:bg-danger/15 mt-3 block h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60"
//               >
//                 {isRefreshing ? (
//                   <ButtonSpinner label="Retrying..." />
//                 ) : (
//                   "Try again"
//                 )}
//               </button>
//             )}
//           </div>
//         )}

//         {remoteUpdate && (
//           <div
//             role="alert"
//             className="border-warning/30 bg-warning/5 mt-6 rounded-xl border p-4"
//           >
//             <p className="text-foreground text-sm font-semibold">
//               A newer version of these notes is available.
//             </p>

//             <p className="text-muted-foreground mt-1 text-sm leading-6">
//               {remoteUpdate.updatedBy?.name ?? "A team member"} saved version{" "}
//               {remoteUpdate.version}. Your unsaved draft is preserved. Reloading
//               will replace it with the latest version.
//             </p>

//             <button
//               type="button"
//               onClick={() => void refreshLatestNote(true)}
//               disabled={isRefreshing || isSaving}
//               className="bg-primary text-primary-foreground hover:bg-primary-hover mt-3 h-10 cursor-pointer rounded-lg px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
//             >
//               {isRefreshing ? (
//                 <ButtonSpinner label="Loading latest notes..." />
//               ) : (
//                 "Discard draft and load latest"
//               )}
//             </button>
//           </div>
//         )}

//         <section className="border-border bg-surface mt-8 overflow-hidden rounded-2xl border shadow-sm">
//           <div className="border-border flex flex-col gap-4 border-b px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
//             <div>
//               <h2 className="text-foreground text-base font-semibold">
//                 Shared booking notes
//               </h2>

//               <p className="text-muted-foreground mt-1 text-xs">
//                 {note?.updatedBy
//                   ? `Last edited by ${note.updatedBy.name}`
//                   : "No saved notes yet"}
//                 {updatedAtLabel ? ` · ${updatedAtLabel}` : ""}
//               </p>
//             </div>

//             <div className="flex items-center gap-3">
//               <div
//                 className="flex items-center -space-x-2"
//                 aria-label={`${viewers.length} active viewers`}
//               >
//                 {viewers.slice(0, 5).map((viewer) => (
//                   <span
//                     key={viewer.id}
//                     title={viewer.name}
//                     aria-label={`${viewer.name} is viewing these notes`}
//                     className="border-surface bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold"
//                   >
//                     {getViewerInitials(viewer.name)}
//                   </span>
//                 ))}

//                 {viewers.length > 5 && (
//                   <span
//                     title={`${viewers.length - 5} more viewers`}
//                     className="border-surface bg-surface-muted text-foreground flex size-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold"
//                   >
//                     +{viewers.length - 5}
//                   </span>
//                 )}
//               </div>

//               <div className="min-w-24">
//                 <p className="text-foreground text-xs font-medium">
//                   {viewers.length} active{" "}
//                   {viewers.length === 1 ? "viewer" : "viewers"}
//                 </p>
//                 <p className="text-muted-foreground mt-0.5 text-[11px]">
//                   Viewing now
//                 </p>
//               </div>
//             </div>
//           </div>

//           <div className="p-5 sm:p-6">
//             {isLoading && !note ? (
//               <div className="space-y-3">
//                 <div className="bg-surface-muted h-5 w-1/3 animate-pulse rounded" />
//                 <div className="bg-surface-muted h-64 animate-pulse rounded-xl" />
//               </div>
//             ) : (
//               <>
//                 <div className="mb-2 flex items-center justify-between gap-3">
//                   <label
//                     htmlFor="booking-notes"
//                     className="text-foreground text-sm font-medium"
//                   >
//                     Notes
//                   </label>

//                   {typingLabel && (
//                     <span
//                       role="status"
//                       aria-live="polite"
//                       className="text-primary text-xs font-medium"
//                     >
//                       {typingLabel}
//                     </span>
//                   )}
//                 </div>

//                 <textarea
//                   id="booking-notes"
//                   value={draft}
//                   onChange={(event) => handleDraftChange(event.target.value)}
//                   placeholder="Write notes for your team about this booking..."
//                   maxLength={20_000}
//                   disabled={!note || isLoading || isSaving}
//                   rows={14}
//                   className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/15 w-full resize-y rounded-xl border p-4 text-sm leading-7 transition-colors outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60"
//                 />

//                 <div className="text-muted-foreground mt-2 flex flex-col gap-2 text-xs sm:flex-row sm:items-start sm:justify-between">
//                   <div className="flex flex-col gap-1">
//                     <span>
//                       Shared with authorized members of this organization.
//                     </span>
//                   </div>

//                   <span className="tabular-nums">
//                     {draft.length.toLocaleString()} / 20,000 characters
//                   </span>
//                 </div>
//               </>
//             )}
//           </div>

//           <div className="border-border bg-surface-muted/50 flex flex-col-reverse gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
//             <p className="text-muted-foreground text-xs leading-5">
//               Changes are saved automatically after you stop typing. You can
//               also save immediately.
//             </p>

//             <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
//               <p
//                 className="text-muted-foreground text-xs sm:mr-2"
//                 aria-live="polite"
//               >
//                 {isLoading
//                   ? "Loading notes..."
//                   : isSaving
//                     ? "Saving changes..."
//                     : remoteUpdate
//                       ? "A newer version is available"
//                       : !isBrowserOnline
//                         ? "Offline · Changes waiting to sync"
//                         : isAutoSavePaused
//                           ? "Save failed · Your draft is preserved"
//                           : isDirty
//                             ? "Unsaved changes · Saving automatically..."
//                             : (saveMessage ?? "All changes saved")}
//               </p>

//               <button
//                 type="button"
//                 onClick={() => void handleSave()}
//                 disabled={
//                   !note ||
//                   !isDirty ||
//                   isSaving ||
//                   isLoading ||
//                   !isBrowserOnline ||
//                   remoteUpdate !== null
//                 }
//                 className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-11 cursor-pointer items-center justify-center rounded-lg px-6 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
//               >
//                 {!isBrowserOnline ? (
//                   "Offline"
//                 ) : isSaving ? (
//                   <ButtonSpinner label="Saving..." />
//                 ) : isAutoSavePaused ? (
//                   "Retry save"
//                 ) : (
//                   "Save now"
//                 )}
//               </button>
//             </div>
//           </div>
//         </section>
//       </div>
//     </div>
//   );
// }

//
//
//
// "use client";

// import { useCallback, useEffect, useRef, useState } from "react";
// import Link from "next/link";
// import { useParams } from "next/navigation";

// import { getPusherClient } from "@/lib/pusher/client";

// type BookingNote = {
//   content: string;
//   version: number;
//   updatedAt: string | null;
//   updatedBy: {
//     id: string;
//     name: string;
//   } | null;
// };

// type BookingNoteApiResult = {
//   note: BookingNote;
//   channelName: string;
// };

// type BookingNoteUpdatedEvent = {
//   bookingId: string;
//   version: number;
//   updatedAt: string;
//   updatedBy: BookingNote["updatedBy"];
// };

// type BookingViewer = {
//   id: string;
//   name: string;
// };

// type PresenceMembers = {
//   each: (callback: (member: unknown) => void) => void;
// };

// type ApiEnvelope = {
//   data?: {
//     note?: BookingNote;
//     channelName?: string;
//   };
//   error?: {
//     message?: string;
//     code?: string;
//   };
// };

// class ApiRequestError extends Error {
//   constructor(
//     message: string,
//     public readonly status: number,
//   ) {
//     super(message);
//     this.name = "ApiRequestError";
//   }
// }

// async function fetchBookingNote(
//   bookingId: string,
// ): Promise<BookingNoteApiResult> {
//   const response = await fetch(
//     `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
//     {
//       method: "GET",
//       cache: "no-store",
//     },
//   );

//   const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

//   if (!response.ok) {
//     throw new ApiRequestError(
//       body?.error?.message ?? "Unable to retrieve booking notes.",
//       response.status,
//     );
//   }

//   if (!body?.data?.note || !body.data.channelName) {
//     throw new Error("The server returned an invalid notes response.");
//   }

//   return {
//     note: body.data.note,
//     channelName: body.data.channelName,
//   };
// }

// async function updateBookingNote(
//   bookingId: string,
//   content: string,
//   expectedVersion: number,
// ): Promise<BookingNote> {
//   const response = await fetch(
//     `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
//     {
//       method: "PUT",
//       headers: {
//         "Content-Type": "application/json",
//       },
//       body: JSON.stringify({
//         content,
//         expectedVersion,
//       }),
//     },
//   );

//   const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

//   if (!response.ok) {
//     throw new ApiRequestError(
//       body?.error?.message ?? "Unable to save booking notes.",
//       response.status,
//     );
//   }

//   if (!body?.data?.note) {
//     throw new Error("The server returned an invalid notes response.");
//   }

//   return body.data.note;
// }

// function getErrorMessage(error: unknown): string {
//   if (error instanceof Error) {
//     return error.message;
//   }

//   return "Something went wrong. Please try again.";
// }

// function toBookingViewer(member: unknown): BookingViewer | null {
//   if (typeof member !== "object" || member === null) {
//     return null;
//   }

//   const candidate = member as {
//     id?: unknown;
//     info?: unknown;
//   };

//   if (typeof candidate.id !== "string") {
//     return null;
//   }

//   const info =
//     typeof candidate.info === "object" && candidate.info !== null
//       ? (candidate.info as { name?: unknown })
//       : null;

//   const name =
//     typeof info?.name === "string" && info.name.trim().length > 0
//       ? info.name.trim()
//       : "Team member";

//   return {
//     id: candidate.id,
//     name,
//   };
// }

// function getViewerInitials(name: string): string {
//   const parts = name.trim().split(/\s+/).filter(Boolean);

//   return (
//     parts
//       .slice(0, 2)
//       .map((part) => part.charAt(0).toUpperCase())
//       .join("") || "?"
//   );
// }

// export default function BookingNotesPage() {
//   const params = useParams<{ id: string }>();
//   const bookingId = params.id;

//   const [note, setNote] = useState<BookingNote | null>(null);
//   const [draft, setDraft] = useState("");

//   const [isLoading, setIsLoading] = useState(true);
//   const [isRefreshing, setIsRefreshing] = useState(false);
//   const [isSaving, setIsSaving] = useState(false);

//   const [errorMessage, setErrorMessage] = useState<string | null>(null);
//   const [saveMessage, setSaveMessage] = useState<string | null>(null);

//   const [remoteUpdate, setRemoteUpdate] =
//     useState<BookingNoteUpdatedEvent | null>(null);

//   const [viewers, setViewers] = useState<BookingViewer[]>([]);

//   const [realtimeStatus, setRealtimeStatus] = useState<
//     "connecting" | "connected" | "unavailable"
//   >("connecting");

//   // Keep refs synchronized with the editor for real-time callbacks.
//   const draftRef = useRef("");
//   const savedContentRef = useRef("");
//   const versionRef = useRef(0);
//   const isDirtyRef = useRef(false);
//   const isSavingRef = useRef(false);
//   const remoteUpdateRef = useRef<BookingNoteUpdatedEvent | null>(null);

//   const isDirty = draft !== (note?.content ?? "");

//   const applyNote = useCallback((nextNote: BookingNote) => {
//     savedContentRef.current = nextNote.content;
//     draftRef.current = nextNote.content;
//     versionRef.current = nextNote.version;
//     isDirtyRef.current = false;
//     remoteUpdateRef.current = null;

//     setNote(nextNote);
//     setDraft(nextNote.content);
//     setRemoteUpdate(null);
//   }, []);

//   const showRemoteUpdate = useCallback((update: BookingNoteUpdatedEvent) => {
//     if (update.version <= versionRef.current) {
//       return;
//     }

//     const currentUpdate = remoteUpdateRef.current;

//     if (!currentUpdate || update.version > currentUpdate.version) {
//       remoteUpdateRef.current = update;
//       setRemoteUpdate(update);
//     }
//   }, []);

//   const refreshLatestNote = useCallback(
//     async (discardDraft: boolean) => {
//       if (discardDraft) {
//         setIsRefreshing(true);
//       }

//       try {
//         const result = await fetchBookingNote(bookingId);
//         const latestNote = result.note;

//         // Preserve unsaved edits when a remote update arrives.
//         if (!discardDraft && (isDirtyRef.current || isSavingRef.current)) {
//           if (latestNote.version > versionRef.current) {
//             showRemoteUpdate({
//               bookingId,
//               version: latestNote.version,
//               updatedAt: latestNote.updatedAt ?? "",
//               updatedBy: latestNote.updatedBy,
//             });
//           }

//           return;
//         }

//         // Do not replace a newer local version with an older response.
//         if (latestNote.version >= versionRef.current || discardDraft) {
//           applyNote(latestNote);
//           setErrorMessage(null);
//           setSaveMessage(null);
//         }
//       } catch (error) {
//         setErrorMessage(getErrorMessage(error));
//       } finally {
//         if (discardDraft) {
//           setIsRefreshing(false);
//         }
//       }
//     },
//     [bookingId, applyNote, showRemoteUpdate],
//   );

//   // Load notes and subscribe to the server-provided presence channel.
//   useEffect(() => {
//     let active = true;
//     let cleanupChannel: (() => void) | null = null;

//     async function initialize() {
//       setErrorMessage(null);
//       setRealtimeStatus("connecting");
//       setViewers([]);

//       try {
//         const result = await fetchBookingNote(bookingId);

//         if (!active) {
//           return;
//         }

//         applyNote(result.note);
//         setIsLoading(false);

//         const pusher = getPusherClient();
//         const channel = pusher.subscribe(result.channelName);

//         // Pusher returns a general Channel type from subscribe().
//         // The presence channel additionally exposes its members collection.
//         const presenceChannel = channel as typeof channel & {
//           members: PresenceMembers;
//         };

//         const handleNoteUpdated = (update: BookingNoteUpdatedEvent) => {
//           if (
//             !active ||
//             !update ||
//             update.bookingId !== bookingId ||
//             typeof update.version !== "number"
//           ) {
//             return;
//           }

//           if (update.version <= versionRef.current) {
//             return;
//           }

//           if (isDirtyRef.current || isSavingRef.current) {
//             showRemoteUpdate(update);
//             return;
//           }

//           void refreshLatestNote(false);
//         };

//         const handleSubscriptionSucceeded = () => {
//           if (!active) {
//             return;
//           }

//           setRealtimeStatus("connected");

//           // Populate the complete list, including users who joined before us.
//           const currentViewers: BookingViewer[] = [];

//           presenceChannel.members.each((member) => {
//             const viewer = toBookingViewer(member);

//             if (viewer) {
//               currentViewers.push(viewer);
//             }
//           });

//           setViewers(currentViewers);

//           // Retrieve again after subscribing to avoid missing an update
//           // between the initial GET and channel subscription.
//           void refreshLatestNote(false);
//         };

//         const handleMemberAdded = (member: unknown) => {
//           if (!active) {
//             return;
//           }

//           const viewer = toBookingViewer(member);

//           if (!viewer) {
//             return;
//           }

//           setViewers((current) => {
//             const withoutExisting = current.filter(
//               (item) => item.id !== viewer.id,
//             );

//             return [...withoutExisting, viewer];
//           });
//         };

//         const handleMemberRemoved = (member: unknown) => {
//           if (!active) {
//             return;
//           }

//           const viewer = toBookingViewer(member);

//           if (!viewer) {
//             return;
//           }

//           setViewers((current) =>
//             current.filter((item) => item.id !== viewer.id),
//           );
//         };

//         const handleSubscriptionError = () => {
//           if (!active) {
//             return;
//           }

//           setRealtimeStatus("unavailable");
//           setViewers([]);
//         };

//         channel.bind("booking-note-updated", handleNoteUpdated);
//         channel.bind(
//           "pusher:subscription_succeeded",
//           handleSubscriptionSucceeded,
//         );
//         channel.bind("pusher:member_added", handleMemberAdded);
//         channel.bind("pusher:member_removed", handleMemberRemoved);
//         channel.bind("pusher:subscription_error", handleSubscriptionError);

//         cleanupChannel = () => {
//           channel.unbind("booking-note-updated", handleNoteUpdated);
//           channel.unbind(
//             "pusher:subscription_succeeded",
//             handleSubscriptionSucceeded,
//           );
//           channel.unbind("pusher:member_added", handleMemberAdded);
//           channel.unbind("pusher:member_removed", handleMemberRemoved);
//           channel.unbind("pusher:subscription_error", handleSubscriptionError);

//           pusher.unsubscribe(result.channelName);
//         };

//         // Handle a component unmount while the subscription is being set up.
//         if (!active) {
//           cleanupChannel();
//           cleanupChannel = null;
//         }
//       } catch (error) {
//         if (active) {
//           setErrorMessage(getErrorMessage(error));
//           setIsLoading(false);
//           setRealtimeStatus("unavailable");
//           setViewers([]);
//         }
//       }
//     }

//     void initialize();

//     return () => {
//       active = false;
//       cleanupChannel?.();
//     };
//   }, [bookingId, applyNote, refreshLatestNote, showRemoteUpdate]);

//   function handleDraftChange(value: string) {
//     draftRef.current = value;
//     isDirtyRef.current = value !== savedContentRef.current;

//     setDraft(value);
//     setSaveMessage(null);
//     setErrorMessage(null);
//   }

//   async function handleSave() {
//     if (!note || !isDirty || isSaving || remoteUpdate) {
//       return;
//     }

//     const expectedVersion = versionRef.current;
//     const contentToSave = draftRef.current;

//     isSavingRef.current = true;
//     setIsSaving(true);
//     setErrorMessage(null);
//     setSaveMessage(null);

//     try {
//       const savedNote = await updateBookingNote(
//         bookingId,
//         contentToSave,
//         expectedVersion,
//       );

//       const pendingRemoteUpdate = remoteUpdateRef.current;

//       applyNote(savedNote);

//       // Retain a notification if another edit occurred after this save.
//       if (
//         pendingRemoteUpdate &&
//         pendingRemoteUpdate.version > savedNote.version
//       ) {
//         showRemoteUpdate(pendingRemoteUpdate);
//       }

//       setSaveMessage("Your notes have been saved.");
//     } catch (error) {
//       setErrorMessage(getErrorMessage(error));

//       if (error instanceof ApiRequestError && error.status === 409) {
//         // Preserve the draft and show that a newer version exists.
//         try {
//           const result = await fetchBookingNote(bookingId);
//           const latestNote = result.note;

//           if (latestNote.version > versionRef.current) {
//             showRemoteUpdate({
//               bookingId,
//               version: latestNote.version,
//               updatedAt: latestNote.updatedAt ?? "",
//               updatedBy: latestNote.updatedBy,
//             });
//           }
//         } catch (refreshError) {
//           console.error(
//             "Unable to retrieve latest notes after conflict:",
//             refreshError,
//           );
//         }
//       }
//     } finally {
//       isSavingRef.current = false;
//       setIsSaving(false);
//     }
//   }

//   const realtimeLabel =
//     realtimeStatus === "connected"
//       ? "Live updates connected"
//       : realtimeStatus === "connecting"
//         ? "Connecting to live updates"
//         : "Live updates unavailable";

//   const updatedAtLabel = note?.updatedAt
//     ? new Intl.DateTimeFormat(undefined, {
//         dateStyle: "medium",
//         timeStyle: "short",
//       }).format(new Date(note.updatedAt))
//     : null;

//   return (
//     <div className="bg-background min-h-[calc(100vh-4rem)]">
//       <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
//         <Link
//           href={`/bookings/${bookingId}`}
//           className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm font-medium transition-colors"
//         >
//           <span aria-hidden="true">←</span>
//           Back to booking
//         </Link>

//         <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
//           <div>
//             <p className="text-accent text-xs font-semibold tracking-wider uppercase">
//               Booking collaboration
//             </p>

//             <h1 className="text-foreground mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
//               Team notes
//             </h1>

//             <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
//               Share important information about this booking with your
//               organization team. Changes are saved to one shared document.
//             </p>
//           </div>

//           <div
//             className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs"
//             aria-live="polite"
//           >
//             <span
//               className={`size-2 rounded-full ${
//                 realtimeStatus === "connected"
//                   ? "bg-success"
//                   : realtimeStatus === "connecting"
//                     ? "bg-warning"
//                     : "bg-danger"
//               }`}
//             />
//             {realtimeLabel}
//           </div>
//         </div>

//         {errorMessage && (
//           <div
//             role="alert"
//             className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
//           >
//             {errorMessage}

//             {!note && (
//               <button
//                 type="button"
//                 onClick={() => void refreshLatestNote(true)}
//                 disabled={isRefreshing}
//                 className="bg-danger/10 hover:bg-danger/15 mt-3 block h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60"
//               >
//                 {isRefreshing ? "Retrying..." : "Try again"}
//               </button>
//             )}
//           </div>
//         )}

//         {remoteUpdate && (
//           <div
//             role="alert"
//             className="border-warning/30 bg-warning/5 mt-6 rounded-xl border p-4"
//           >
//             <p className="text-foreground text-sm font-semibold">
//               A newer version of these notes is available.
//             </p>

//             <p className="text-muted-foreground mt-1 text-sm leading-6">
//               {remoteUpdate.updatedBy?.name ?? "A team member"} saved version{" "}
//               {remoteUpdate.version}. Your unsaved draft is preserved. Reloading
//               will replace it with the latest version.
//             </p>

//             <button
//               type="button"
//               onClick={() => void refreshLatestNote(true)}
//               disabled={isRefreshing || isSaving}
//               className="bg-primary text-primary-foreground hover:bg-primary-hover mt-3 h-10 cursor-pointer rounded-lg px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
//             >
//               {isRefreshing
//                 ? "Loading latest notes..."
//                 : "Discard draft and load latest"}
//             </button>
//           </div>
//         )}

//         <section className="border-border bg-surface mt-8 overflow-hidden rounded-2xl border shadow-sm">
//           <div className="border-border flex flex-col gap-4 border-b px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
//             <div>
//               <h2 className="text-foreground text-base font-semibold">
//                 Shared booking notes
//               </h2>

//               <p className="text-muted-foreground mt-1 text-xs">
//                 Version {note?.version ?? 0}
//                 {note?.updatedBy
//                   ? ` · Last edited by ${note.updatedBy.name}`
//                   : " · No saved notes yet"}
//                 {updatedAtLabel ? ` · ${updatedAtLabel}` : ""}
//               </p>
//             </div>

//             <div className="flex items-center gap-3">
//               <div
//                 className="flex items-center -space-x-2"
//                 aria-label={`${viewers.length} active viewers`}
//               >
//                 {viewers.slice(0, 5).map((viewer) => (
//                   <span
//                     key={viewer.id}
//                     title={viewer.name}
//                     aria-label={`${viewer.name} is viewing these notes`}
//                     className="border-surface bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold"
//                   >
//                     {getViewerInitials(viewer.name)}
//                   </span>
//                 ))}

//                 {viewers.length > 5 && (
//                   <span
//                     title={`${viewers.length - 5} more viewers`}
//                     className="border-surface bg-surface-muted text-foreground flex size-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold"
//                   >
//                     +{viewers.length - 5}
//                   </span>
//                 )}
//               </div>

//               <div className="min-w-24">
//                 <p className="text-foreground text-xs font-medium">
//                   {viewers.length} active{" "}
//                   {viewers.length === 1 ? "viewer" : "viewers"}
//                 </p>
//                 <p className="text-muted-foreground mt-0.5 text-[11px]">
//                   Viewing now
//                 </p>
//               </div>
//             </div>
//           </div>

//           <div className="p-5 sm:p-6">
//             {isLoading && !note ? (
//               <div className="space-y-3">
//                 <div className="bg-surface-muted h-5 w-1/3 animate-pulse rounded" />
//                 <div className="bg-surface-muted h-64 animate-pulse rounded-xl" />
//               </div>
//             ) : (
//               <>
//                 <label
//                   htmlFor="booking-notes"
//                   className="text-foreground mb-2 block text-sm font-medium"
//                 >
//                   Notes
//                 </label>

//                 <textarea
//                   id="booking-notes"
//                   value={draft}
//                   onChange={(event) => handleDraftChange(event.target.value)}
//                   placeholder="Write notes for your team about this booking..."
//                   maxLength={20_000}
//                   disabled={!note || isLoading || isSaving}
//                   rows={14}
//                   className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/15 w-full resize-y rounded-xl border p-4 text-sm leading-7 transition-colors outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60"
//                 />

//                 <div className="text-muted-foreground mt-2 flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
//                   <span>
//                     Shared with authorized members of this organization.
//                   </span>

//                   <span className="tabular-nums">
//                     {draft.length.toLocaleString()} / 20,000 characters
//                   </span>
//                 </div>
//               </>
//             )}
//           </div>

//           <div className="border-border bg-surface-muted/50 flex flex-col-reverse gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
//             <p className="text-muted-foreground text-xs leading-5">
//               Save your changes to make them available to the team.
//             </p>

//             <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
//               <p
//                 className="text-muted-foreground text-xs sm:mr-2"
//                 aria-live="polite"
//               >
//                 {isLoading
//                   ? "Loading notes..."
//                   : isSaving
//                     ? "Saving changes..."
//                     : isDirty
//                       ? "Unsaved changes"
//                       : (saveMessage ?? "All changes saved")}
//               </p>

//               <button
//                 type="button"
//                 onClick={() => void handleSave()}
//                 disabled={
//                   !note ||
//                   !isDirty ||
//                   isSaving ||
//                   isLoading ||
//                   remoteUpdate !== null
//                 }
//                 className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-11 cursor-pointer items-center justify-center rounded-lg px-6 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
//               >
//                 {isSaving ? "Saving..." : "Save notes"}
//               </button>
//             </div>
//           </div>
//         </section>
//       </div>
//     </div>
//   );
// }

//
//
//
// "use client";

// import { useCallback, useEffect, useRef, useState } from "react";
// import Link from "next/link";
// import { useParams } from "next/navigation";

// import { getPusherClient } from "@/lib/pusher/client";

// type BookingNote = {
//   content: string;
//   version: number;
//   updatedAt: string | null;
//   updatedBy: {
//     id: string;
//     name: string;
//   } | null;
// };

// type BookingNoteApiResult = {
//   note: BookingNote;
//   channelName: string;
// };

// type BookingNoteUpdatedEvent = {
//   bookingId: string;
//   version: number;
//   updatedAt: string;
//   updatedBy: BookingNote["updatedBy"];
// };

// type ApiEnvelope = {
//   data?: {
//     note?: BookingNote;
//     channelName?: string;
//   };
//   error?: {
//     message?: string;
//     code?: string;
//   };
// };

// class ApiRequestError extends Error {
//   constructor(
//     message: string,
//     public readonly status: number,
//   ) {
//     super(message);
//     this.name = "ApiRequestError";
//   }
// }

// async function fetchBookingNote(
//   bookingId: string,
// ): Promise<BookingNoteApiResult> {
//   const response = await fetch(
//     `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
//     {
//       method: "GET",
//       cache: "no-store",
//     },
//   );

//   const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

//   if (!response.ok) {
//     throw new ApiRequestError(
//       body?.error?.message ?? "Unable to retrieve booking notes.",
//       response.status,
//     );
//   }

//   if (!body?.data?.note || !body.data.channelName) {
//     throw new Error("The server returned an invalid notes response.");
//   }

//   return {
//     note: body.data.note,
//     channelName: body.data.channelName,
//   };
// }

// async function updateBookingNote(
//   bookingId: string,
//   content: string,
//   expectedVersion: number,
// ): Promise<BookingNote> {
//   const response = await fetch(
//     `/api/bookings/${encodeURIComponent(bookingId)}/notes`,
//     {
//       method: "PUT",
//       headers: {
//         "Content-Type": "application/json",
//       },
//       body: JSON.stringify({
//         content,
//         expectedVersion,
//       }),
//     },
//   );

//   const body = (await response.json().catch(() => null)) as ApiEnvelope | null;

//   if (!response.ok) {
//     throw new ApiRequestError(
//       body?.error?.message ?? "Unable to save booking notes.",
//       response.status,
//     );
//   }

//   if (!body?.data?.note) {
//     throw new Error("The server returned an invalid notes response.");
//   }

//   return body.data.note;
// }

// function getErrorMessage(error: unknown): string {
//   if (error instanceof Error) {
//     return error.message;
//   }

//   return "Something went wrong. Please try again.";
// }

// export default function BookingNotesPage() {
//   const params = useParams<{ id: string }>();
//   const bookingId = params.id;

//   const [note, setNote] = useState<BookingNote | null>(null);
//   const [draft, setDraft] = useState("");

//   const [isLoading, setIsLoading] = useState(true);
//   const [isRefreshing, setIsRefreshing] = useState(false);
//   const [isSaving, setIsSaving] = useState(false);

//   const [errorMessage, setErrorMessage] = useState<string | null>(null);
//   const [saveMessage, setSaveMessage] = useState<string | null>(null);

//   const [remoteUpdate, setRemoteUpdate] =
//     useState<BookingNoteUpdatedEvent | null>(null);

//   const [realtimeStatus, setRealtimeStatus] = useState<
//     "connecting" | "connected" | "unavailable"
//   >("connecting");

//   // Keep refs synchronized with the editor for real-time callbacks.
//   const draftRef = useRef("");
//   const savedContentRef = useRef("");
//   const versionRef = useRef(0);
//   const isDirtyRef = useRef(false);
//   const isSavingRef = useRef(false);
//   const remoteUpdateRef = useRef<BookingNoteUpdatedEvent | null>(null);

//   const isDirty = draft !== (note?.content ?? "");

//   const applyNote = useCallback((nextNote: BookingNote) => {
//     savedContentRef.current = nextNote.content;
//     draftRef.current = nextNote.content;
//     versionRef.current = nextNote.version;
//     isDirtyRef.current = false;
//     remoteUpdateRef.current = null;

//     setNote(nextNote);
//     setDraft(nextNote.content);
//     setRemoteUpdate(null);
//   }, []);

//   const showRemoteUpdate = useCallback((update: BookingNoteUpdatedEvent) => {
//     if (update.version <= versionRef.current) {
//       return;
//     }

//     const currentUpdate = remoteUpdateRef.current;

//     if (!currentUpdate || update.version > currentUpdate.version) {
//       remoteUpdateRef.current = update;
//       setRemoteUpdate(update);
//     }
//   }, []);

//   const refreshLatestNote = useCallback(
//     async (discardDraft: boolean) => {
//       if (discardDraft) {
//         setIsRefreshing(true);
//       }

//       try {
//         const result = await fetchBookingNote(bookingId);
//         const latestNote = result.note;

//         // Preserve unsaved edits when a remote update arrives.
//         if (!discardDraft && (isDirtyRef.current || isSavingRef.current)) {
//           if (latestNote.version > versionRef.current) {
//             showRemoteUpdate({
//               bookingId,
//               version: latestNote.version,
//               updatedAt: latestNote.updatedAt ?? "",
//               updatedBy: latestNote.updatedBy,
//             });
//           }

//           return;
//         }

//         // Do not replace a newer local version with an older response.
//         if (latestNote.version >= versionRef.current || discardDraft) {
//           applyNote(latestNote);
//           setErrorMessage(null);
//           setSaveMessage(null);
//         }
//       } catch (error) {
//         setErrorMessage(getErrorMessage(error));
//       } finally {
//         if (discardDraft) {
//           setIsRefreshing(false);
//         }
//       }
//     },
//     [bookingId, applyNote, showRemoteUpdate],
//   );

//   // Load notes and subscribe to the server-provided private channel.
//   useEffect(() => {
//     let active = true;
//     let cleanupChannel: (() => void) | null = null;

//     async function initialize() {
//       setErrorMessage(null);
//       setRealtimeStatus("connecting");

//       try {
//         const result = await fetchBookingNote(bookingId);

//         if (!active) {
//           return;
//         }

//         applyNote(result.note);
//         setIsLoading(false);

//         const pusher = getPusherClient();
//         const channel = pusher.subscribe(result.channelName);

//         const handleNoteUpdated = (update: BookingNoteUpdatedEvent) => {
//           if (
//             !active ||
//             !update ||
//             update.bookingId !== bookingId ||
//             typeof update.version !== "number"
//           ) {
//             return;
//           }

//           if (update.version <= versionRef.current) {
//             return;
//           }

//           if (isDirtyRef.current || isSavingRef.current) {
//             showRemoteUpdate(update);
//             return;
//           }

//           void refreshLatestNote(false);
//         };

//         const handleSubscriptionSucceeded = () => {
//           if (!active) {
//             return;
//           }

//           setRealtimeStatus("connected");

//           // Retrieve again after subscribing to avoid missing an update
//           // between the initial GET and channel subscription.
//           void refreshLatestNote(false);
//         };

//         const handleSubscriptionError = () => {
//           if (active) {
//             setRealtimeStatus("unavailable");
//           }
//         };

//         channel.bind("booking-note-updated", handleNoteUpdated);
//         channel.bind(
//           "pusher:subscription_succeeded",
//           handleSubscriptionSucceeded,
//         );
//         channel.bind("pusher:subscription_error", handleSubscriptionError);

//         cleanupChannel = () => {
//           channel.unbind("booking-note-updated", handleNoteUpdated);
//           channel.unbind(
//             "pusher:subscription_succeeded",
//             handleSubscriptionSucceeded,
//           );
//           channel.unbind("pusher:subscription_error", handleSubscriptionError);

//           pusher.unsubscribe(result.channelName);
//         };

//         // Handle a component unmount while the subscription is being set up.
//         if (!active) {
//           cleanupChannel();
//           cleanupChannel = null;
//         }
//       } catch (error) {
//         if (active) {
//           setErrorMessage(getErrorMessage(error));
//           setIsLoading(false);
//           setRealtimeStatus("unavailable");
//         }
//       }
//     }

//     void initialize();

//     return () => {
//       active = false;
//       cleanupChannel?.();
//     };
//   }, [bookingId, applyNote, refreshLatestNote, showRemoteUpdate]);

//   function handleDraftChange(value: string) {
//     draftRef.current = value;
//     isDirtyRef.current = value !== savedContentRef.current;

//     setDraft(value);
//     setSaveMessage(null);
//     setErrorMessage(null);
//   }

//   async function handleSave() {
//     if (!note || !isDirty || isSaving || remoteUpdate) {
//       return;
//     }

//     const expectedVersion = versionRef.current;
//     const contentToSave = draftRef.current;

//     isSavingRef.current = true;
//     setIsSaving(true);
//     setErrorMessage(null);
//     setSaveMessage(null);

//     try {
//       const savedNote = await updateBookingNote(
//         bookingId,
//         contentToSave,
//         expectedVersion,
//       );

//       const pendingRemoteUpdate = remoteUpdateRef.current;

//       applyNote(savedNote);

//       // Retain a notification if another edit occurred after this save.
//       if (
//         pendingRemoteUpdate &&
//         pendingRemoteUpdate.version > savedNote.version
//       ) {
//         showRemoteUpdate(pendingRemoteUpdate);
//       }

//       setSaveMessage("Your notes have been saved.");
//     } catch (error) {
//       setErrorMessage(getErrorMessage(error));

//       if (error instanceof ApiRequestError && error.status === 409) {
//         // Preserve the draft and show that a newer version exists.
//         try {
//           const result = await fetchBookingNote(bookingId);
//           const latestNote = result.note;

//           if (latestNote.version > versionRef.current) {
//             showRemoteUpdate({
//               bookingId,
//               version: latestNote.version,
//               updatedAt: latestNote.updatedAt ?? "",
//               updatedBy: latestNote.updatedBy,
//             });
//           }
//         } catch (refreshError) {
//           console.error(
//             "Unable to retrieve latest notes after conflict:",
//             refreshError,
//           );
//         }
//       }
//     } finally {
//       isSavingRef.current = false;
//       setIsSaving(false);
//     }
//   }

//   const realtimeLabel =
//     realtimeStatus === "connected"
//       ? "Live updates connected"
//       : realtimeStatus === "connecting"
//         ? "Connecting to live updates"
//         : "Live updates unavailable";

//   const updatedAtLabel = note?.updatedAt
//     ? new Intl.DateTimeFormat(undefined, {
//         dateStyle: "medium",
//         timeStyle: "short",
//       }).format(new Date(note.updatedAt))
//     : null;

//   return (
//     <div className="bg-background min-h-[calc(100vh-4rem)]">
//       <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
//         <Link
//           href={`/bookings/${bookingId}`}
//           className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm font-medium transition-colors"
//         >
//           <span aria-hidden="true">←</span>
//           Back to booking
//         </Link>

//         <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
//           <div>
//             <p className="text-accent text-xs font-semibold tracking-wider uppercase">
//               Booking collaboration
//             </p>

//             <h1 className="text-foreground mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
//               Team notes
//             </h1>

//             <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
//               Share important information about this booking with your
//               organization team. Changes are saved to one shared document.
//             </p>
//           </div>

//           <div
//             className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs"
//             aria-live="polite"
//           >
//             <span
//               className={`size-2 rounded-full ${
//                 realtimeStatus === "connected"
//                   ? "bg-success"
//                   : realtimeStatus === "connecting"
//                     ? "bg-warning"
//                     : "bg-danger"
//               }`}
//             />
//             {realtimeLabel}
//           </div>
//         </div>

//         {errorMessage && (
//           <div
//             role="alert"
//             className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
//           >
//             {errorMessage}

//             {!note && (
//               <button
//                 type="button"
//                 onClick={() => void refreshLatestNote(true)}
//                 disabled={isRefreshing}
//                 className="bg-danger/10 hover:bg-danger/15 mt-3 block h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60"
//               >
//                 {isRefreshing ? "Retrying..." : "Try again"}
//               </button>
//             )}
//           </div>
//         )}

//         {remoteUpdate && (
//           <div
//             role="alert"
//             className="border-warning/30 bg-warning/5 mt-6 rounded-xl border p-4"
//           >
//             <p className="text-foreground text-sm font-semibold">
//               A newer version of these notes is available.
//             </p>

//             <p className="text-muted-foreground mt-1 text-sm leading-6">
//               {remoteUpdate.updatedBy?.name ?? "A team member"} saved version{" "}
//               {remoteUpdate.version}. Your unsaved draft is preserved. Reloading
//               will replace it with the latest version.
//             </p>

//             <button
//               type="button"
//               onClick={() => void refreshLatestNote(true)}
//               disabled={isRefreshing || isSaving}
//               className="bg-primary text-primary-foreground hover:bg-primary-hover mt-3 h-10 cursor-pointer rounded-lg px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
//             >
//               {isRefreshing
//                 ? "Loading latest notes..."
//                 : "Discard draft and load latest"}
//             </button>
//           </div>
//         )}

//         <section className="border-border bg-surface mt-8 overflow-hidden rounded-2xl border shadow-sm">
//           <div className="border-border flex flex-col gap-3 border-b px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
//             <div>
//               <h2 className="text-foreground text-base font-semibold">
//                 Shared booking notes
//               </h2>

//               <p className="text-muted-foreground mt-1 text-xs">
//                 Version {note?.version ?? 0}
//                 {note?.updatedBy
//                   ? ` · Last edited by ${note.updatedBy.name}`
//                   : " · No saved notes yet"}
//                 {updatedAtLabel ? ` · ${updatedAtLabel}` : ""}
//               </p>
//             </div>

//             <p className="text-muted-foreground text-xs" aria-live="polite">
//               {isLoading
//                 ? "Loading notes..."
//                 : isSaving
//                   ? "Saving changes..."
//                   : isDirty
//                     ? "Unsaved changes"
//                     : (saveMessage ?? "All changes saved")}
//             </p>
//           </div>

//           <div className="p-5 sm:p-6">
//             {isLoading && !note ? (
//               <div className="space-y-3">
//                 <div className="bg-surface-muted h-5 w-1/3 animate-pulse rounded" />
//                 <div className="bg-surface-muted h-64 animate-pulse rounded-xl" />
//               </div>
//             ) : (
//               <>
//                 <label
//                   htmlFor="booking-notes"
//                   className="text-foreground mb-2 block text-sm font-medium"
//                 >
//                   Notes
//                 </label>

//                 <textarea
//                   id="booking-notes"
//                   value={draft}
//                   onChange={(event) => handleDraftChange(event.target.value)}
//                   placeholder="Write notes for your team about this booking..."
//                   maxLength={20_000}
//                   disabled={!note || isLoading || isSaving}
//                   rows={14}
//                   className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/15 w-full resize-y rounded-xl border p-4 text-sm leading-7 transition-colors outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60"
//                 />

//                 <div className="text-muted-foreground mt-2 flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
//                   <span>
//                     Shared with authorized members of this organization.
//                   </span>

//                   <span className="tabular-nums">
//                     {draft.length.toLocaleString()} / 20,000 characters
//                   </span>
//                 </div>
//               </>
//             )}
//           </div>

//           <div className="border-border bg-surface-muted/50 flex flex-col-reverse gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
//             <p className="text-muted-foreground text-xs leading-5">
//               Save your changes to make them available to the team.
//             </p>

//             <button
//               type="button"
//               onClick={() => void handleSave()}
//               disabled={
//                 !note ||
//                 !isDirty ||
//                 isSaving ||
//                 isLoading ||
//                 remoteUpdate !== null
//               }
//               className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-11 cursor-pointer items-center justify-center rounded-lg px-6 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
//             >
//               {isSaving ? "Saving..." : "Save notes"}
//             </button>
//           </div>
//         </section>
//       </div>
//     </div>
//   );
// }
