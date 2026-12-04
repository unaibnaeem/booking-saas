import type { BookwisePlan, PlanCode } from "@/features/billing/plans";

import { ButtonSpinner } from "@/components/ui/button-spinner";

type PlanCardProps = {
  plan: BookwisePlan;
  isLoading: boolean;
  isDisabled: boolean;
  onSelect: (planCode: PlanCode) => void;
  isCurrentPlan?: boolean;
  isSelected?: boolean;
  canPurchase?: boolean;
  actionLabel?: string;
  loadingLabel?: string;
};

function formatPrice(amountCents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountCents / 100);
}

export function PlanCard({
  plan,
  isLoading,
  isDisabled,
  onSelect,
  isCurrentPlan = false,
  isSelected = false,
  canPurchase = true,
  actionLabel = "Choose plan",
  loadingLabel = "Preparing payment...",
}: PlanCardProps) {
  return (
    <article
      className={`bg-surface border-border hover:border-sage flex h-full flex-col rounded-2xl border p-6 shadow-sm transition-colors sm:p-7 ${
        isCurrentPlan || isSelected
          ? "border-primary/50 ring-primary/20 ring-1"
          : ""
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-foreground text-xl font-semibold">{plan.name}</h2>

          {isCurrentPlan ? (
            <span className="bg-accent-soft text-accent rounded-full px-2.5 py-1 text-xs font-semibold">
              Current plan
            </span>
          ) : isSelected ? (
            <span className="bg-accent-soft text-accent rounded-full px-2.5 py-1 text-xs font-semibold">
              Selected plan
            </span>
          ) : null}
        </div>

        <p className="text-muted-foreground mt-2 min-h-12 text-sm leading-6">
          {plan.description}
        </p>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-foreground text-4xl font-semibold tracking-tight">
            {formatPrice(plan.amountCents, plan.currency)}
          </span>

          <span className="text-muted-foreground text-sm">
            / {plan.interval}
          </span>
        </div>
      </div>

      <div className="border-border my-5 border-t" />

      <div className="flex-1">
        <p className="text-foreground text-sm font-semibold">
          What&apos;s included
        </p>

        <ul className="mt-4 space-y-3.5">
          {plan.features.map((feature) => (
            <li
              key={feature}
              className="flex items-start gap-3 text-sm leading-5"
            >
              <span
                aria-hidden="true"
                className="bg-accent-soft text-accent mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              >
                ✓
              </span>

              <span className="text-muted-foreground">{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => onSelect(plan.code)}
        disabled={!canPurchase || isDisabled || isCurrentPlan || isSelected}
        aria-busy={isLoading}
        className="bg-primary text-primary-foreground hover:bg-primary-hover mt-8 flex h-11 w-full cursor-pointer items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? (
          <ButtonSpinner label={loadingLabel} />
        ) : isCurrentPlan ? (
          "Current plan"
        ) : isSelected ? (
          "Selected plan"
        ) : !canPurchase ? (
          "View only"
        ) : (
          actionLabel
        )}
      </button>
    </article>
  );
}
