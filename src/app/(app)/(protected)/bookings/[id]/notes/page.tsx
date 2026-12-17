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
