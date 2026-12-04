export function PaymentMethodSkeleton() {
  return (
    <main
      className="bg-background min-h-full"
      aria-label="Loading payment method"
      aria-busy="true"
    >
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header>
          <div className="bg-surface-muted h-4 w-28 animate-pulse rounded" />

          <div className="bg-surface-muted mt-6 h-3 w-36 animate-pulse rounded" />

          <div className="bg-surface-muted mt-2 h-8 w-56 max-w-full animate-pulse rounded" />

          <div className="mt-2 space-y-2">
            <div className="bg-surface-muted h-4 w-full max-w-lg animate-pulse rounded" />
            <div className="bg-surface-muted h-4 w-72 max-w-full animate-pulse rounded" />
          </div>
        </header>

        <section className="border-border bg-surface rounded-2xl border p-6 shadow-sm sm:p-8">
          <div className="space-y-4">
            <div className="bg-surface-muted h-5 w-40 animate-pulse rounded" />

            <div className="border-border bg-background rounded-xl border p-4">
              <div className="bg-surface-muted h-4 w-48 max-w-full animate-pulse rounded" />
              <div className="bg-surface-muted mt-2 h-3 w-32 animate-pulse rounded" />
            </div>

            <div className="bg-surface-muted h-11 w-48 animate-pulse rounded-lg" />
          </div>
        </section>
      </div>
    </main>
  );
}
