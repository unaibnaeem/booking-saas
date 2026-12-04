"use client";

import { useRef } from "react";

import { useCheckout } from "@/features/billing/hooks/use-checkout";

import { PlanCard } from "@/features/billing/components/plans/plan-card";
import { PaymentForm } from "@/features/billing/components/payments/payment-form";

import type { BookwisePlan, PlanCode } from "@/features/billing/plans";

type PricingPlansProps = {
  plans: readonly BookwisePlan[];
  canPurchase: boolean;
  purchaseMessage: string;
};

function formatPrice(plan: BookwisePlan) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: plan.currency,
    maximumFractionDigits: 0,
  }).format(plan.amountCents / 100);
}

export function PricingPlans({
  plans,
  canPurchase,
  purchaseMessage,
}: PricingPlansProps) {
  const paymentSectionRef = useRef<HTMLElement | null>(null);

  const {
    loadingPlan,
    errorMessage,
    checkoutDetails,
    startCheckout,
    clearCheckout,
  } = useCheckout();

  const selectedPlanCode = checkoutDetails?.planCode ?? loadingPlan;

  const selectedPlan = selectedPlanCode
    ? (plans.find((plan) => plan.code === selectedPlanCode) ?? null)
    : null;

  function handleSelectPlan(planCode: PlanCode) {
    if (!canPurchase) {
      return;
    }

    void startCheckout(planCode);
  }

  function handleCancelPayment() {
    clearCheckout();
  }

  function handlePaymentElementReady() {
    requestAnimationFrame(() => {
      paymentSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  return (
    <div className="space-y-6">
      {!canPurchase && (
        <section
          role="status"
          className="border-border bg-surface mx-auto max-w-2xl rounded-xl border p-5"
        >
          <h2 className="text-foreground text-base font-semibold">
            Plan purchase unavailable
          </h2>

          <p className="text-muted-foreground mt-2 text-sm leading-6">
            {purchaseMessage}
          </p>
        </section>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="border-danger/20 bg-danger/5 text-danger mx-auto max-w-2xl rounded-xl border px-4 py-3 text-sm leading-6"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <PlanCard
            key={plan.code}
            plan={plan}
            isSelected={checkoutDetails?.planCode === plan.code}
            isLoading={loadingPlan === plan.code}
            isDisabled={loadingPlan !== null}
            canPurchase={canPurchase}
            onSelect={handleSelectPlan}
          />
        ))}
      </div>

      {canPurchase && checkoutDetails?.clientSecret && selectedPlan && (
        <section
          ref={paymentSectionRef}
          className="border-border bg-surface mx-auto w-full max-w-2xl scroll-mt-24 space-y-6 rounded-xl border p-6 shadow-sm"
        >
          <div className="space-y-2">
            <h2 className="text-xl font-semibold">
              Complete your subscription
            </h2>

            <p className="text-muted-foreground text-sm leading-6">
              Review your selected plan and enter your payment details to
              subscribe to Bookwise.
            </p>
          </div>

          <div className="border-border bg-background flex flex-col gap-2 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-xs">
                Selected plan
              </span>

              <span className="text-foreground text-sm font-semibold">
                {selectedPlan.name}
              </span>
            </div>

            <p className="text-foreground text-sm font-semibold">
              {formatPrice(selectedPlan)}
              <span className="text-muted-foreground ml-1 font-normal">
                / {selectedPlan.interval}
              </span>
            </p>
          </div>

          <div>
            <h3 className="text-foreground mb-4 text-sm font-semibold">
              Payment details
            </h3>

            <PaymentForm
              clientSecret={checkoutDetails.clientSecret}
              onCancel={handleCancelPayment}
              onReady={handlePaymentElementReady}
            />
          </div>
        </section>
      )}
    </div>
  );
}
