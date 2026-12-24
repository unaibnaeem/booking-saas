"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type WorkspaceNavigationProps = {
  isOrganizationOwner: boolean;
};

const navigationItems = [
  {
    label: "Overview",
    href: "/dashboard",
  },
  {
    label: "Bookings",
    href: "/bookings",
  },
  {
    label: "Billing",
    href: "/billing",
    ownerOnly: true,
  },
  {
    label: "Settings",
    href: "/settings",
    ownerOnly: true,
  },
];

export function WorkspaceNavigation({
  isOrganizationOwner,
}: WorkspaceNavigationProps) {
  const pathname = usePathname();

  const isWorkspacePage =
    pathname === "/dashboard" ||
    pathname.startsWith("/bookings") ||
    pathname.startsWith("/billing") ||
    pathname.startsWith("/settings");

  if (!isWorkspacePage) {
    return null;
  }

  const visibleNavigationItems = navigationItems.filter(
    (item) => !item.ownerOnly || isOrganizationOwner,
  );

  return (
    <div className="border-border bg-surface border-b">
      <nav
        aria-label="Workspace navigation"
        className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8"
      >
        {visibleNavigationItems.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`focus-visible:outline-primary shrink-0 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isActive
                  ? "bg-accent-soft text-primary"
                  : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
