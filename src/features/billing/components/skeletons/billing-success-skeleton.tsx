export function BillingSuccessSkeleton() {
  return (
    <main
      className="bg-background flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12"
      aria-label="Loading checkout confirmation"
      aria-busy="true"
    >
      <section className="bg-surface border-border w-full max-w-lg rounded-2xl border p-7 text-center shadow-sm sm:p-10">
        <div className="bg-surface-muted mx-auto size-14 animate-pulse rounded-full" />

        <div className="bg-surface-muted mx-auto mt-6 h-3 w-32 animate-pulse rounded" />

        <div className="bg-surface-muted mx-auto mt-3 h-7 w-64 max-w-full animate-pulse rounded" />

        <div className="mt-4 space-y-2">
          <div className="bg-surface-muted mx-auto h-4 w-full max-w-sm animate-pulse rounded" />
          <div className="bg-surface-muted mx-auto h-4 w-full max-w-sm animate-pulse rounded" />
          <div className="bg-surface-muted mx-auto h-4 w-3/4 max-w-sm animate-pulse rounded" />
        </div>

        <div className="mt-8 space-y-3">
          <div className="bg-surface-muted h-11 w-full animate-pulse rounded-lg" />

          <div className="bg-surface-muted mx-auto h-10 w-32 animate-pulse rounded-lg" />
        </div>

        <div className="mt-6 space-y-2">
          <div className="bg-surface-muted mx-auto h-3 w-full max-w-sm animate-pulse rounded" />
          <div className="bg-surface-muted mx-auto h-3 w-48 max-w-full animate-pulse rounded" />
        </div>
      </section>
    </main>
  );
}
