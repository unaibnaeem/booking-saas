import Link from "next/link";

import { getPlan, isPlanCode } from "@/features/billing/plans";

import type { getDashboardBillingOverview } from "@/features/billing/queries";

type DashboardBillingCardProps = {
  subscription: NonNullable<
    Awaited<ReturnType<typeof getDashboardBillingOverview>>
  >;
  canManageBilling: boolean;
};

export function DashboardBillingCard({
  subscription,
  canManageBilling,
}: DashboardBillingCardProps) {
  const plan = isPlanCode(subscription.planCode)
    ? getPlan(subscription.planCode)
    : null;

  const cancellationScheduled =
    subscription.cancelAtPeriodEnd || subscription.cancelAt !== null;

  const relevantDate = cancellationScheduled
    ? (subscription.cancelAt ?? subscription.currentPeriodEnd)
    : subscription.currentPeriodEnd;

  const dateLabel = cancellationScheduled
    ? "Access ends on"
    : "Next billing date";

  const formattedDate = relevantDate
    ? new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
      }).format(relevantDate)
    : "Not available";

  const formattedPrice = plan
    ? `${new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: plan.currency,
      }).format(plan.amountCents / 100)} / ${plan.interval}`
    : null;

  return (
    <section className="border-border bg-surface flex flex-col rounded-2xl border p-6 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-accent text-xs font-semibold tracking-wider uppercase">
            Subscription
          </p>

          <h2 className="text-foreground mt-2 text-lg font-semibold tracking-tight">
            {plan?.name ?? "Current plan"}
          </h2>

          {formattedPrice && (
            <p className="text-muted-foreground mt-1 text-sm">
              {formattedPrice}
            </p>
          )}
        </div>

        <span className="bg-success/10 text-success shrink-0 rounded-full px-3 py-1 text-xs font-medium">
          Active
        </span>
      </div>

      <div className="border-border mt-5 border-t pt-4">
        <p className="text-muted-foreground text-xs">{dateLabel}</p>

        <p className="text-foreground mt-1 text-sm font-medium">
          {formattedDate}
        </p>
      </div>

      {canManageBilling && (
        <Link
          href="/billing"
          className="text-primary mt-5 inline-flex w-fit items-center text-sm font-medium hover:underline"
        >
          Manage billing
          <span aria-hidden="true" className="ml-1">
            →
          </span>
        </Link>
      )}
    </section>
  );
}

//
//
//
//
//
// import Link from "next/link";

// import { getPlan, isPlanCode } from "@/features/billing/plans";

// import type { getDashboardBillingOverview } from "@/features/billing/queries";

// type DashboardBillingCardProps = {
//   subscription: NonNullable<
//     Awaited<ReturnType<typeof getDashboardBillingOverview>>
//   >;
// };

// export function DashboardBillingCard({
//   subscription,
// }: DashboardBillingCardProps) {
//   const plan = isPlanCode(subscription.planCode)
//     ? getPlan(subscription.planCode)
//     : null;

//   const cancellationScheduled =
//     subscription.cancelAtPeriodEnd || subscription.cancelAt !== null;

//   const relevantDate = cancellationScheduled
//     ? (subscription.cancelAt ?? subscription.currentPeriodEnd)
//     : subscription.currentPeriodEnd;

//   const dateLabel = cancellationScheduled
//     ? "Access ends on"
//     : "Next billing date";

//   const formattedDate = relevantDate
//     ? new Intl.DateTimeFormat("en-US", {
//         dateStyle: "medium",
//       }).format(relevantDate)
//     : "Not available";

//   const formattedPrice = plan
//     ? `${new Intl.NumberFormat("en-US", {
//         style: "currency",
//         currency: plan.currency,
//       }).format(plan.amountCents / 100)} / ${plan.interval}`
//     : null;

//   return (
//     <section className="border-border bg-surface flex flex-col rounded-2xl border p-6 sm:p-7">
//       <div className="flex items-start justify-between gap-4">
//         <div className="min-w-0">
//           <p className="text-accent text-xs font-semibold tracking-wider uppercase">
//             Subscription
//           </p>

//           <h2 className="text-foreground mt-2 text-lg font-semibold tracking-tight">
//             {plan?.name ?? "Current plan"}
//           </h2>

//           {formattedPrice && (
//             <p className="text-muted-foreground mt-1 text-sm">
//               {formattedPrice}
//             </p>
//           )}
//         </div>

//         <span className="bg-success/10 text-success shrink-0 rounded-full px-3 py-1 text-xs font-medium">
//           Active
//         </span>
//       </div>

//       <div className="border-border mt-5 border-t pt-4">
//         <p className="text-muted-foreground text-xs">{dateLabel}</p>

//         <p className="text-foreground mt-1 text-sm font-medium">
//           {formattedDate}
//         </p>
//       </div>

//       <Link
//         href="/billing"
//         className="text-primary mt-5 inline-flex w-fit items-center text-sm font-medium hover:underline"
//       >
//         Manage billing
//         <span aria-hidden="true" className="ml-1">
//           →
//         </span>
//       </Link>
//     </section>
//   );
// }
