type DashboardOrganizationCardProps = {
  organization: {
    name: string;
    slug: string;
  };
};

export function DashboardOrganizationCard({
  organization,
}: DashboardOrganizationCardProps) {
  return (
    <section className="border-border bg-surface flex items-center gap-4 rounded-2xl border p-5 sm:p-6">
      <div className="bg-accent-soft text-primary flex size-12 shrink-0 items-center justify-center rounded-xl text-xl font-semibold">
        {organization.name.charAt(0).toUpperCase()}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-accent text-xs font-semibold tracking-wider uppercase">
          Active organization
        </p>

        <h2 className="text-foreground mt-1 text-base font-semibold wrap-break-word">
          {organization.name}
        </h2>

        <p className="text-muted-foreground mt-1 text-sm break-all">
          bookwise/{organization.slug}
        </p>
      </div>

      <span className="bg-success/10 text-success shrink-0 rounded-full px-3 py-1 text-xs font-medium">
        Active
      </span>
    </section>
  );
}

{
  /* Switch workspace will be enabled when multiple organization management is implemented. */
}

{
  /*
      <div className="border-border mt-4 border-t pt-4">
        <Link href="/select-organization">
          Switch workspace
        </Link>
      </div>
      */
}
