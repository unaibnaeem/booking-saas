export function BillingPageSkeleton() {
  return (
    <main
      aria-label="Loading billing page"
      aria-busy="true"
      className="bg-background min-h-[calc(100vh-4rem)]"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header aria-hidden="true" className="space-y-2">
          <div className="bg-surface-muted h-3 w-28 animate-pulse rounded" />

          <div className="bg-surface-muted h-8 w-64 max-w-full animate-pulse rounded" />

          <div className="bg-surface-muted h-4 w-96 max-w-full animate-pulse rounded" />
        </header>

        <section
          aria-hidden="true"
          className="border-border bg-surface space-y-7 rounded-2xl border p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="bg-surface-muted h-3 w-32 animate-pulse rounded" />

              <div className="bg-surface-muted h-8 w-48 max-w-full animate-pulse rounded" />

              <div className="bg-surface-muted h-4 w-64 max-w-full animate-pulse rounded" />
            </div>

            <div className="space-y-2 sm:text-right">
              <div className="bg-surface-muted h-9 w-32 animate-pulse rounded sm:ml-auto" />

              <div className="bg-surface-muted h-4 w-20 animate-pulse rounded sm:ml-auto" />
            </div>
          </div>

          <div className="border-border border-t" />

          <div className="grid gap-6 sm:grid-cols-2">
            {[0, 1].map((item) => (
              <div key={item} className="space-y-3">
                <div className="bg-surface-muted h-3 w-36 animate-pulse rounded" />

                <div className="bg-surface-muted h-5 w-32 animate-pulse rounded" />
              </div>
            ))}
          </div>

          <div className="border-border border-t pt-6">
            <div className="bg-surface-muted h-10 w-40 animate-pulse rounded-lg" />
          </div>
        </section>

        <section aria-hidden="true" className="space-y-4">
          <div className="space-y-2">
            <div className="bg-surface-muted h-6 w-48 animate-pulse rounded" />

            <div className="bg-surface-muted h-4 w-72 max-w-full animate-pulse rounded" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((item) => (
              <div
                key={item}
                className="border-border bg-surface flex h-full flex-col justify-between gap-5 rounded-2xl border p-5 sm:p-6"
              >
                <div className="space-y-3">
                  <div className="bg-surface-muted h-5 w-32 animate-pulse rounded" />

                  <div className="bg-surface-muted h-4 w-full max-w-sm animate-pulse rounded" />

                  <div className="bg-surface-muted h-4 w-3/4 max-w-xs animate-pulse rounded" />
                </div>

                <div className="bg-surface-muted h-4 w-32 animate-pulse rounded" />
              </div>
            ))}
          </div>
        </section>

        <section
          aria-hidden="true"
          className="border-border bg-surface overflow-hidden rounded-2xl border"
        >
          <div className="border-border space-y-3 border-b px-5 py-5 sm:px-7">
            <div className="bg-surface-muted h-6 w-40 animate-pulse rounded" />

            <div className="bg-surface-muted h-4 w-72 max-w-full animate-pulse rounded" />
          </div>

          <div className="divide-border divide-y">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="grid gap-4 px-5 py-5 sm:px-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="bg-surface-muted h-5 w-28 animate-pulse rounded" />

                    <div className="bg-surface-muted h-6 w-20 animate-pulse rounded-full" />
                  </div>

                  <div className="bg-surface-muted h-3 w-40 animate-pulse rounded" />
                </div>

                <div className="flex items-center justify-between gap-4 md:justify-end">
                  <div className="bg-surface-muted h-6 w-24 animate-pulse rounded" />

                  <div className="flex gap-2">
                    <div className="bg-surface-muted h-9 w-14 animate-pulse rounded-lg" />

                    <div className="bg-surface-muted h-9 w-14 animate-pulse rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div aria-hidden="true" className="border-border border-t pt-5">
          <div className="bg-surface-muted h-3 w-72 max-w-full animate-pulse rounded" />
        </div>
      </div>
    </main>
  );
}
