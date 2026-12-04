import Link from "next/link";

export function DashboardBookingsCard() {
  return (
    <section className="border-border bg-surface flex flex-col rounded-2xl border p-6 sm:p-7">
      <div className="flex items-start gap-4">
        <div className="bg-accent-soft text-primary flex size-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold">
          B
        </div>

        <div className="min-w-0">
          <p className="text-accent text-xs font-semibold tracking-wider uppercase">
            Scheduling
          </p>

          <h2 className="text-foreground mt-2 text-xl font-semibold tracking-tight">
            Manage bookings
          </h2>

          <p className="text-muted-foreground mt-2 max-w-xl text-sm leading-6">
            View and manage your appointments, keep track of upcoming bookings,
            and organize your organization&apos;s schedule.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <Link
          href="/bookings"
          className="bg-primary text-primary-foreground hover:bg-primary-hover inline-flex h-11 w-full items-center justify-center rounded-lg px-5 text-sm font-semibold transition-colors sm:w-fit"
        >
          Open bookings
          <span className="ml-2" aria-hidden="true">
            →
          </span>
        </Link>
      </div>
    </section>
  );
}
