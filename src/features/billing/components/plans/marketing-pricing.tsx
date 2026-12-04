import Link from "next/link";

import type { BookwisePlan } from "@/features/billing/plans";

type MarketingPricingProps = {
  plans: readonly BookwisePlan[];
};

function formatPrice(amountCents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountCents / 100);
}

export function MarketingPricing({ plans }: MarketingPricingProps) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {plans.map((plan) => {
        const isPopular = plan.code === "pro";

        return (
          <article
            key={plan.code}
            className={`relative flex h-full flex-col rounded-2xl border p-6 sm:p-7 ${
              isPopular
                ? "border-primary bg-surface ring-primary/10 shadow-md ring-2"
                : "border-border bg-surface shadow-sm"
            }`}
          >
            {isPopular && (
              <span className="bg-primary text-primary-foreground absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-semibold">
                Popular choice
              </span>
            )}

            <div>
              <h3 className="text-foreground text-xl font-semibold">
                {plan.name}
              </h3>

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

            <Link
              href="/register"
              className={`mt-8 flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors ${
                isPopular
                  ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                  : "border-border bg-surface-muted text-foreground hover:bg-accent-soft"
              }`}
            >
              Get started
            </Link>
          </article>
        );
      })}
    </div>
  );
}
