type OrganizationSettingsLoadStateProps = {
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
};

function OrganizationSettingsSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-label="Loading organization settings"
      aria-busy="true"
    >
      <section className="border-border bg-surface rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="bg-surface-muted h-5 w-44 animate-pulse rounded" />
            <div className="bg-surface-muted h-4 w-72 max-w-full animate-pulse rounded" />
          </div>

          <div className="space-y-2">
            <div className="bg-surface-muted h-3 w-20 animate-pulse rounded" />
            <div className="bg-surface-muted h-4 w-32 animate-pulse rounded" />
          </div>
        </div>
      </section>

      <section className="border-border bg-surface rounded-2xl border p-5 sm:p-6">
        <div className="space-y-2">
          <div className="bg-surface-muted h-5 w-40 animate-pulse rounded" />
          <div className="bg-surface-muted h-4 w-full max-w-md animate-pulse rounded" />
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {[0, 1].map((item) => (
            <div key={item} className="space-y-3">
              <div className="bg-surface-muted h-4 w-20 animate-pulse rounded" />
              <div className="bg-surface-muted h-11 w-full animate-pulse rounded-lg" />
              <div className="bg-surface-muted h-3 w-48 max-w-full animate-pulse rounded" />
            </div>
          ))}
        </div>
      </section>

      <section className="border-border bg-surface rounded-2xl border p-5 sm:p-6">
        <div className="space-y-2">
          <div className="bg-surface-muted h-5 w-40 animate-pulse rounded" />
          <div className="bg-surface-muted h-4 w-full max-w-sm animate-pulse rounded" />
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {[0, 1].map((item) => (
            <div key={item} className="space-y-3">
              <div className="bg-surface-muted h-4 w-28 animate-pulse rounded" />
              <div className="bg-surface-muted h-11 w-full animate-pulse rounded-lg" />
            </div>
          ))}

          <div className="space-y-3 md:col-span-2">
            <div className="bg-surface-muted h-4 w-24 animate-pulse rounded" />
            <div className="bg-surface-muted h-11 w-full animate-pulse rounded-lg" />
          </div>
        </div>
      </section>

      <div className="border-border flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="bg-surface-muted h-4 w-36 animate-pulse rounded" />
          <div className="bg-surface-muted h-3 w-48 animate-pulse rounded" />
        </div>

        <div className="bg-surface-muted h-11 w-full animate-pulse rounded-lg sm:w-36" />
      </div>
    </div>
  );
}

export function OrganizationSettingsLoadState({
  isLoading,
  error,
  onRetry,
}: OrganizationSettingsLoadStateProps) {
  if (isLoading) {
    return <OrganizationSettingsSkeleton />;
  }

  return (
    <section className="border-border bg-surface rounded-2xl border p-6">
      <p role="alert" className="text-danger text-sm">
        {error ?? "Unable to load organization settings."}
      </p>

      <button
        type="button"
        onClick={onRetry}
        className="bg-primary text-primary-foreground hover:bg-primary-hover mt-4 inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors"
      >
        Try again
      </button>
    </section>
  );
}
