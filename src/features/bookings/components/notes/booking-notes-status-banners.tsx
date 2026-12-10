import { ButtonSpinner } from "@/components/ui/button-spinner";

import type { BookingNoteUpdatedEvent } from "@/features/bookings/notes/collaboration";

type BookingNotesStatusBannersProps = {
  isBrowserOnline: boolean;
  realtimeStatus: "connecting" | "connected" | "reconnecting" | "unavailable";
  errorMessage: string | null;
  hasNote: boolean;
  isRefreshing: boolean;
  isSaving: boolean;
  remoteUpdate: BookingNoteUpdatedEvent | null;
  onRefreshLatest: () => void;
};

export function BookingNotesStatusBanners({
  isBrowserOnline,
  realtimeStatus,
  errorMessage,
  hasNote,
  isRefreshing,
  isSaving,
  remoteUpdate,
  onRefreshLatest,
}: BookingNotesStatusBannersProps) {
  return (
    <>
      {!isBrowserOnline && (
        <div
          role="status"
          aria-live="polite"
          className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
        >
          <p className="font-semibold">You are offline</p>

          <p className="mt-1 leading-6">
            Your current draft is preserved. Autosave and live collaboration
            will resume when your internet connection returns.
          </p>
        </div>
      )}

      {isBrowserOnline && realtimeStatus === "reconnecting" && (
        <div
          role="status"
          aria-live="polite"
          className="border-warning/30 bg-warning/5 text-foreground mt-6 rounded-xl border p-4 text-sm"
        >
          <p className="font-semibold">Reconnecting to live collaboration</p>

          <p className="text-muted-foreground mt-1 leading-6">
            Your draft is preserved. Active viewers and live updates will return
            when the connection is restored.
          </p>
        </div>
      )}

      {isBrowserOnline && realtimeStatus === "unavailable" && (
        <div
          role="status"
          aria-live="polite"
          className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
        >
          <p className="font-semibold">Live collaboration unavailable</p>

          <p className="mt-1 leading-6">
            You can continue editing your notes. Your draft is preserved. Try
            refreshing the page if live updates remain unavailable.
          </p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="border-danger/20 bg-danger/5 text-danger mt-6 rounded-xl border p-4 text-sm"
        >
          {errorMessage}

          {!hasNote && (
            <button
              type="button"
              onClick={onRefreshLatest}
              disabled={isRefreshing}
              className="bg-danger/10 hover:bg-danger/15 mt-3 block h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60"
            >
              {isRefreshing ? (
                <ButtonSpinner label="Retrying..." />
              ) : (
                "Try again"
              )}
            </button>
          )}
        </div>
      )}

      {remoteUpdate && (
        <div
          role="alert"
          className="border-warning/30 bg-warning/5 mt-6 rounded-xl border p-4"
        >
          <p className="text-foreground text-sm font-semibold">
            A newer version of these notes is available.
          </p>

          <p className="text-muted-foreground mt-1 text-sm leading-6">
            {remoteUpdate.updatedBy?.name ?? "A team member"} saved version{" "}
            {remoteUpdate.version}. Your unsaved draft is preserved. Reloading
            will replace it with the latest version.
          </p>

          <button
            type="button"
            onClick={onRefreshLatest}
            disabled={isRefreshing || isSaving}
            className="bg-primary text-primary-foreground hover:bg-primary-hover mt-3 h-10 cursor-pointer rounded-lg px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRefreshing ? (
              <ButtonSpinner label="Loading latest notes..." />
            ) : (
              "Discard draft and load latest"
            )}
          </button>
        </div>
      )}
    </>
  );
}
