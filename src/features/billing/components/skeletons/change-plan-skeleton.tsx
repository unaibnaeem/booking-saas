export function ChangePlanSkeleton() {
  return (
    <main
      aria-label="Loading change plan page"
      aria-busy="true"
      className="bg-background min-h-full"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header aria-hidden="true">
          <div className="bg-surface-muted h-4 w-28 animate-pulse rounded" />

          <div className="mt-6 space-y-3">
            <div className="bg-surface-muted h-3 w-36 animate-pulse rounded" />

            <div className="bg-surface-muted h-8 w-64 max-w-full animate-pulse rounded" />

            <div className="space-y-2 pt-1">
              <div className="bg-surface-muted h-4 w-full max-w-2xl animate-pulse rounded" />
              <div className="bg-surface-muted h-4 w-full max-w-xl animate-pulse rounded" />
            </div>
          </div>
        </header>

        <section
          aria-label="Loading subscription plans"
          className="grid grid-cols-1 gap-6 md:grid-cols-3"
        >
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              aria-hidden="true"
              className="border-border bg-surface flex h-full flex-col rounded-2xl border p-6 shadow-sm sm:p-7"
            >
              <div className="space-y-3">
                <div className="bg-surface-muted h-6 w-32 animate-pulse rounded" />

                <div className="space-y-2 pt-1">
                  <div className="bg-surface-muted h-4 w-full animate-pulse rounded" />
                  <div className="bg-surface-muted h-4 w-4/5 animate-pulse rounded" />
                </div>

                <div className="flex items-baseline gap-2 pt-4">
                  <div className="bg-surface-muted h-10 w-32 animate-pulse rounded" />
                  <div className="bg-surface-muted h-4 w-16 animate-pulse rounded" />
                </div>
              </div>

              <div className="border-border my-7 border-t" />

              <div className="flex-1 space-y-5">
                <div className="bg-surface-muted h-4 w-32 animate-pulse rounded" />

                <div className="space-y-4">
                  {[0, 1, 2, 3, 4].map((feature) => (
                    <div key={feature} className="flex items-center gap-3">
                      <div className="bg-surface-muted size-5 shrink-0 animate-pulse rounded-full" />
                      <div
                        className={`bg-surface-muted h-4 animate-pulse rounded ${
                          feature % 2 === 0 ? "w-4/5" : "w-3/5"
                        }`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-surface-muted mt-8 h-11 w-full animate-pulse rounded-lg" />
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
