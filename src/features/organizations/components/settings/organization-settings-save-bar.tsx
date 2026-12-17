import { ButtonSpinner } from "@/components/ui/button-spinner";

import type { CacheStatus } from "@/features/organizations/types";

type OrganizationSettingsSaveBarProps = {
  isSaving: boolean;
  hasChanges: boolean;
  saveStatus: "idle" | "saved" | "error";
  saveError: string | null;
  cacheWarning: boolean;
  cacheStatus: CacheStatus | null;
};

export function OrganizationSettingsSaveBar({
  isSaving,
  hasChanges,
  saveStatus,
  saveError,
  cacheWarning,
  cacheStatus,
}: OrganizationSettingsSaveBarProps) {
  return (
    <>
      {saveError && (
        <p
          role="alert"
          className="border-danger/20 bg-danger/5 text-danger rounded-xl border p-4 text-sm"
        >
          {saveError}
        </p>
      )}

      {cacheWarning && (
        <p
          role="status"
          className="border-border bg-surface-muted text-muted-foreground rounded-xl border p-4 text-sm"
        >
          Your settings were saved to the database, but Redis cache invalidation
          was unavailable. Cached values may remain outdated until their
          expiration.
        </p>
      )}

      <div className="border-border flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div aria-live="polite">
          <p className="text-foreground text-sm font-medium">
            {isSaving
              ? "Saving changes..."
              : saveStatus === "saved"
                ? "All changes saved"
                : saveStatus === "error"
                  ? "Save failed"
                  : hasChanges
                    ? "You have unsaved changes"
                    : "No unsaved changes"}
          </p>

          <p className="text-muted-foreground mt-1 text-xs">
            {cacheStatus === "redis"
              ? "Redis-backed settings cache."
              : cacheStatus === "database-fallback"
                ? "Settings are being served using the database fallback."
                : "Cache status is unavailable."}
          </p>
        </div>

        <button
          type="submit"
          disabled={isSaving || !hasChanges}
          className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:outline-primary inline-flex h-11 cursor-pointer items-center justify-center rounded-lg px-6 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? <ButtonSpinner label="Saving..." /> : "Save changes"}
        </button>
      </div>
    </>
  );
}
