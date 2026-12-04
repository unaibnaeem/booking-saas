export function DashboardSkeleton() {
  return (
    <main
      className="bg-background min-h-[calc(100vh-4rem)]"
      aria-label="Loading dashboard"
      aria-busy="true"
    >
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <header>
          <div className="bg-surface-muted h-3 w-36 animate-pulse rounded" />

          <div className="bg-surface-muted mt-3 h-8 w-72 max-w-full animate-pulse rounded sm:h-9" />

          <div className="mt-3 space-y-2">
            <div className="bg-surface-muted h-4 w-full max-w-xl animate-pulse rounded" />
            <div className="bg-surface-muted h-4 w-80 max-w-full animate-pulse rounded" />
          </div>
        </header>

        <section className="mt-6 space-y-5">
          <section className="border-border bg-surface flex items-center gap-4 rounded-2xl border p-5 sm:p-6">
            <div className="bg-surface-muted size-12 shrink-0 animate-pulse rounded-xl" />

            <div className="min-w-0 flex-1 space-y-2">
              <div className="bg-surface-muted h-3 w-32 animate-pulse rounded" />

              <div className="bg-surface-muted h-5 w-48 max-w-full animate-pulse rounded" />

              <div className="bg-surface-muted h-4 w-36 max-w-full animate-pulse rounded" />
            </div>

            <div className="bg-surface-muted h-6 w-16 shrink-0 animate-pulse rounded-full" />
          </section>

          <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
            <section className="border-border bg-surface flex flex-col rounded-2xl border p-6 sm:p-7">
              <div className="flex items-start gap-4">
                <div className="bg-surface-muted size-12 shrink-0 animate-pulse rounded-xl" />

                <div className="min-w-0 flex-1 space-y-3">
                  <div className="bg-surface-muted h-3 w-24 animate-pulse rounded" />

                  <div className="bg-surface-muted h-6 w-48 max-w-full animate-pulse rounded" />

                  <div className="space-y-2">
                    <div className="bg-surface-muted h-4 w-full max-w-lg animate-pulse rounded" />

                    <div className="bg-surface-muted h-4 w-full max-w-md animate-pulse rounded" />

                    <div className="bg-surface-muted h-4 w-3/4 max-w-sm animate-pulse rounded" />
                  </div>
                </div>
              </div>

              <div className="bg-surface-muted mt-6 h-11 w-full animate-pulse rounded-lg sm:w-40" />
            </section>

            <section className="border-border bg-surface flex flex-col rounded-2xl border p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="bg-surface-muted h-3 w-24 animate-pulse rounded" />

                  <div className="bg-surface-muted h-5 w-36 max-w-full animate-pulse rounded" />

                  <div className="bg-surface-muted h-4 w-28 max-w-full animate-pulse rounded" />
                </div>

                <div className="bg-surface-muted h-6 w-16 shrink-0 animate-pulse rounded-full" />
              </div>

              <div className="border-border mt-5 border-t pt-4">
                <div className="bg-surface-muted h-3 w-28 animate-pulse rounded" />

                <div className="bg-surface-muted mt-2 h-4 w-32 animate-pulse rounded" />
              </div>

              <div className="bg-surface-muted mt-5 h-4 w-28 animate-pulse rounded" />
            </section>
          </div>
        </section>

        <footer className="border-border mt-12 border-t pt-6">
          <div className="bg-surface-muted h-3 w-64 max-w-full animate-pulse rounded" />
        </footer>
      </div>
    </main>
  );
}
