export function BillingHistorySkeleton() {
  return (
    <main
      className="bg-background min-h-[calc(100vh-4rem)]"
      aria-label="Loading billing history"
      aria-busy="true"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <div className="bg-surface-muted h-4 w-28 animate-pulse rounded" />

          <div className="bg-surface-muted mt-6 h-3 w-28 animate-pulse rounded" />

          <div className="bg-surface-muted mt-2 h-8 w-64 max-w-full animate-pulse rounded" />

          <div className="bg-surface-muted mt-2 h-4 w-full max-w-xl animate-pulse rounded" />
        </header>

        <section className="border-border bg-surface overflow-hidden rounded-2xl border">
          <div className="border-border flex flex-col gap-3 border-b px-5 py-5 sm:px-7">
            <div className="bg-surface-muted h-5 w-36 animate-pulse rounded" />

            <div className="bg-surface-muted h-4 w-full max-w-md animate-pulse rounded" />
          </div>

          <div className="divide-border divide-y">
            {[0, 1, 2].map((item) => (
              <article
                key={item}
                aria-hidden="true"
                className="grid gap-4 px-5 py-5 sm:px-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="bg-surface-muted h-4 w-28 animate-pulse rounded" />

                    <div className="bg-surface-muted h-6 w-16 animate-pulse rounded-full" />
                  </div>

                  <div className="flex flex-wrap gap-4">
                    <div className="bg-surface-muted h-3 w-28 animate-pulse rounded" />

                    <div className="bg-surface-muted h-3 w-24 animate-pulse rounded" />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 md:justify-end">
                  <div className="bg-surface-muted h-5 w-24 animate-pulse rounded md:ml-auto" />

                  <div className="flex items-center gap-2">
                    <div className="bg-surface-muted h-9 w-16 animate-pulse rounded-lg" />

                    <div className="bg-surface-muted h-9 w-14 animate-pulse rounded-lg" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <footer className="border-border border-t pt-5">
          <div className="bg-surface-muted h-3 w-72 max-w-full animate-pulse rounded" />
        </footer>
      </div>
    </main>
  );
}
