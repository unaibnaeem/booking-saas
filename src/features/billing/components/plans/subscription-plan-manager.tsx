"use client";

import { useRouter } from "next/navigation";

import { usePlanChange } from "@/features/billing/hooks/use-plan-change";

import { PlanCard } from "@/features/billing/components/plans/plan-card";
import { PaymentForm } from "@/features/billing/components/payments/payment-form";

import { BOOKWISE_PLANS, type PlanCode } from "@/features/billing/plans";

type SubscriptionPlanManagerProps = {
  currentPlanCode: PlanCode;
};

const PLAN_ORDER: Record<PlanCode, number> = {
  basic: 1,
  pro: 2,
  business: 3,
};

export function SubscriptionPlanManager({
  currentPlanCode,
}: SubscriptionPlanManagerProps) {
  const router = useRouter();

  const {
    loadingPlan,
    errorMessage,
    changeDetails,
    startPlanChange,
    clearPlanChange,
  } = usePlanChange();

  const plans = Object.values(BOOKWISE_PLANS);

  function handleSelectPlan(planCode: PlanCode) {
    clearPlanChange();
    void startPlanChange(planCode);
  }

  function handleCancelPayment() {
    clearPlanChange();
  }

  function getActionLabel(planCode: PlanCode) {
    return PLAN_ORDER[planCode] > PLAN_ORDER[currentPlanCode]
      ? `Upgrade to ${BOOKWISE_PLANS[planCode].name}`
      : `Downgrade to ${BOOKWISE_PLANS[planCode].name}`;
  }

  const requiresPayment =
    changeDetails?.pendingUpdate === true &&
    changeDetails.clientSecret !== null;

  return (
    <section id="plan-management" className="space-y-6">
      {errorMessage && (
        <div
          role="alert"
          className="border-danger/20 bg-danger/5 text-danger rounded-xl border px-4 py-3 text-sm leading-6"
        >
          {errorMessage}
        </div>
      )}

      {!changeDetails && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {plans.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              isCurrentPlan={plan.code === currentPlanCode}
              isLoading={loadingPlan === plan.code}
              isDisabled={loadingPlan !== null}
              actionLabel={getActionLabel(plan.code)}
              loadingLabel="Updating plan..."
              onSelect={handleSelectPlan}
            />
          ))}
        </div>
      )}

      {requiresPayment && changeDetails?.clientSecret && (
        <div className="border-border bg-surface mx-auto w-full max-w-2xl space-y-6 rounded-xl border p-6 shadow-sm">
          <div>
            <h3 className="text-foreground text-lg font-semibold">
              Confirm your plan change
            </h3>

            <p className="text-muted-foreground mt-2 text-sm leading-6">
              Your selected plan requires an additional payment. Confirm the
              payment details below to complete the change.
            </p>
          </div>

          <PaymentForm
            clientSecret={changeDetails.clientSecret}
            onCancel={handleCancelPayment}
            returnPath="/billing?plan_change=processing"
          />
        </div>
      )}

      {changeDetails && !changeDetails.pendingUpdate && (
        <div
          role="status"
          className="border-border bg-surface rounded-xl border p-5"
        >
          <h3 className="text-foreground font-semibold">
            Plan change submitted
          </h3>

          <p className="text-muted-foreground mt-2 text-sm leading-6">
            Your request to change to the{" "}
            {BOOKWISE_PLANS[changeDetails.targetPlanCode].name} plan has been
            submitted. Your billing details will update after Stripe confirms
            the change.
          </p>

          <button
            type="button"
            onClick={() => {
              clearPlanChange();
              router.refresh();
            }}
            className="text-primary mt-4 cursor-pointer text-sm font-semibold hover:underline"
          >
            Check billing status
          </button>
        </div>
      )}
    </section>
  );
}
