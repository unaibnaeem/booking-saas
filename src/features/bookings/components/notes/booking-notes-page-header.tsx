import Link from "next/link";

type BookingNotesPageHeaderProps = {
  bookingId: string;
  isBrowserOnline: boolean;
  realtimeStatus: "connecting" | "connected" | "reconnecting" | "unavailable";
};

export function BookingNotesPageHeader({
  bookingId,
  isBrowserOnline,
  realtimeStatus,
}: BookingNotesPageHeaderProps) {
  const realtimeLabel = !isBrowserOnline
    ? "You are offline"
    : realtimeStatus === "connected"
      ? "Live updates connected"
      : realtimeStatus === "reconnecting"
        ? "Reconnecting to live updates"
        : realtimeStatus === "connecting"
          ? "Connecting to live updates"
          : "Live updates unavailable";

  const indicatorClass =
    !isBrowserOnline || realtimeStatus === "unavailable"
      ? "bg-danger"
      : realtimeStatus === "connected"
        ? "bg-success"
        : "bg-warning";

  return (
    <>
      <Link
        href={`/bookings/${bookingId}`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm font-medium transition-colors"
      >
        <span aria-hidden="true">←</span>
        Back to booking
      </Link>

      <header className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-accent text-xs font-semibold tracking-wider uppercase">
            Booking collaboration
          </p>

          <h1 className="text-foreground mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Team notes
          </h1>

          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
            Share important information about this booking with your
            organization team. Changes are saved to one shared document.
          </p>
        </div>

        <div
          className="text-muted-foreground flex shrink-0 items-center gap-2 text-xs"
          aria-live="polite"
        >
          <span className={`size-2 rounded-full ${indicatorClass}`} />
          {realtimeLabel}
        </div>
      </header>
    </>
  );
}
