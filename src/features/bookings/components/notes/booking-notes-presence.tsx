type BookingNotesPresenceProps = {
  viewers: {
    id: string;
    name: string;
  }[];
};

function getViewerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  return (
    parts
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "?"
  );
}

export function BookingNotesPresence({ viewers }: BookingNotesPresenceProps) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex items-center -space-x-2"
        aria-label={`${viewers.length} active viewers`}
      >
        {viewers.slice(0, 5).map((viewer) => (
          <span
            key={viewer.id}
            title={viewer.name}
            aria-label={`${viewer.name} is viewing these notes`}
            className="border-surface bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold"
          >
            {getViewerInitials(viewer.name)}
          </span>
        ))}

        {viewers.length > 5 && (
          <span
            title={`${viewers.length - 5} more viewers`}
            className="border-surface bg-surface-muted text-foreground flex size-9 items-center justify-center rounded-full border-2 text-[11px] font-semibold"
          >
            +{viewers.length - 5}
          </span>
        )}
      </div>

      <div className="min-w-24">
        <p className="text-foreground text-xs font-medium">
          {viewers.length} active {viewers.length === 1 ? "viewer" : "viewers"}
        </p>

        <p className="text-muted-foreground mt-0.5 text-[11px]">Viewing now</p>
      </div>
    </div>
  );
}
