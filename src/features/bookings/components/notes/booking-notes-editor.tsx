import { BookingNotesPresence } from "@/features/bookings/components/notes/booking-notes-presence";

import { ButtonSpinner } from "@/components/ui/button-spinner";

type BookingNotesEditorProps = {
  updatedBy: string | null;
  updatedAtLabel: string | null;
  viewers: {
    id: string;
    name: string;
  }[];
  isLoading: boolean;
  hasNote: boolean;
  draft: string;
  typingLabel: string | null;
  isBrowserOnline: boolean;
  isSaving: boolean;
  isDirty: boolean;
  hasRemoteUpdate: boolean;
  isAutoSavePaused: boolean;
  saveMessage: string | null;
  onDraftChange: (value: string) => void;
  onSave: () => void;
};

export function BookingNotesEditor({
  updatedBy,
  updatedAtLabel,
  viewers,
  isLoading,
  hasNote,
  draft,
  typingLabel,
  isBrowserOnline,
  isSaving,
  isDirty,
  hasRemoteUpdate,
  isAutoSavePaused,
  saveMessage,
  onDraftChange,
  onSave,
}: BookingNotesEditorProps) {
  return (
    <section className="border-border bg-surface mt-8 overflow-hidden rounded-2xl border shadow-sm">
      {/* Section header */}
      <div className="border-border flex flex-col gap-4 border-b px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-foreground text-base font-semibold">
            Shared booking notes
          </h2>

          <p className="text-muted-foreground mt-1 text-xs">
            {updatedBy ? `Last edited by ${updatedBy}` : "No saved notes yet"}
            {updatedAtLabel ? ` · ${updatedAtLabel}` : ""}
          </p>
        </div>

        <BookingNotesPresence viewers={viewers} />
      </div>

      {/* Editor */}
      <div className="p-5 sm:p-6">
        {isLoading && !hasNote ? (
          <div className="space-y-3">
            <div className="bg-surface-muted h-5 w-1/3 animate-pulse rounded" />
            <div className="bg-surface-muted h-64 animate-pulse rounded-xl" />
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between gap-3">
              <label
                htmlFor="booking-notes"
                className="text-foreground text-sm font-medium"
              >
                Notes
              </label>

              {typingLabel && (
                <span
                  role="status"
                  aria-live="polite"
                  className="text-primary text-xs font-medium"
                >
                  {typingLabel}
                </span>
              )}
            </div>

            <textarea
              id="booking-notes"
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              placeholder="Write notes for your team about this booking..."
              maxLength={20_000}
              disabled={!hasNote || isLoading || isSaving}
              rows={14}
              className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/15 w-full resize-y rounded-xl border p-4 text-sm leading-7 transition-colors outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60"
            />

            <div className="text-muted-foreground mt-2 flex flex-col gap-2 text-xs sm:flex-row sm:items-start sm:justify-between">
              <span>Shared with authorized members of this organization.</span>

              <span className="tabular-nums">
                {draft.length.toLocaleString()} / 20,000 characters
              </span>
            </div>
          </>
        )}
      </div>

      {/* Save controls */}
      <div className="border-border bg-surface-muted/50 flex flex-col-reverse gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-muted-foreground text-xs leading-5">
          Changes are saved automatically after you stop typing. You can also
          save immediately.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p
            className="text-muted-foreground text-xs sm:mr-2"
            aria-live="polite"
          >
            {isLoading
              ? "Loading notes..."
              : isSaving
                ? "Saving changes..."
                : hasRemoteUpdate
                  ? "A newer version is available"
                  : !isBrowserOnline
                    ? "Offline · Changes waiting to sync"
                    : isAutoSavePaused
                      ? "Save failed · Your draft is preserved"
                      : isDirty
                        ? "Unsaved changes · Saving automatically..."
                        : (saveMessage ?? "All changes saved")}
          </p>

          <button
            type="button"
            onClick={onSave}
            disabled={
              !hasNote ||
              !isDirty ||
              isSaving ||
              isLoading ||
              !isBrowserOnline ||
              hasRemoteUpdate
            }
            className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-11 cursor-pointer items-center justify-center rounded-lg px-6 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {!isBrowserOnline ? (
              "Offline"
            ) : isSaving ? (
              <ButtonSpinner label="Saving..." />
            ) : isAutoSavePaused ? (
              "Retry save"
            ) : (
              "Save now"
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
