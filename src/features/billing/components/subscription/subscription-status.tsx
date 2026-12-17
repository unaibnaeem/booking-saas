"use client";

import { useState } from "react";
import Link from "next/link";

import { useSubscriptionCancellation } from "@/features/billing/hooks/use-subscription-cancellation";
import { getPlan, isPlanCode } from "@/features/billing/plans";

import { ButtonSpinner } from "@/components/ui/button-spinner";

import type { SubscriptionSummary } from "@/features/billing/types";

type SubscriptionStatusProps = {
  subscription: SubscriptionSummary | null;
};

function formatDate(value: string | null) {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function getStatusPresentation(status: string) {
  switch (status) {
    case "active":
      return {
        label: "Active",
        className: "bg-success/10 text-success",
      };

    case "trialing":
      return {
        label: "Trialing",
        className: "bg-accent-soft text-accent",
      };

    case "past_due":
      return {
        label: "Payment overdue",
        className: "bg-warning/10 text-warning",
      };

    case "unpaid":
      return {
        label: "Unpaid",
        className: "bg-danger/10 text-danger",
      };

    case "canceled":
      return {
        label: "Canceled",
        className: "bg-surface-muted text-muted-foreground",
      };

    case "incomplete":
      return {
        label: "Incomplete",
        className: "bg-warning/10 text-warning",
      };

    case "incomplete_expired":
      return {
        label: "Expired",
        className: "bg-danger/10 text-danger",
      };

    case "paused":
      return {
        label: "Paused",
        className: "bg-surface-muted text-muted-foreground",
      };

    default:
      return {
        label: status.replaceAll("_", " "),
        className: "bg-surface-muted text-muted-foreground",
      };
  }
}

function formatPrice(amountCents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 0,
  }).format(amountCents / 100);
}

export function SubscriptionStatus({ subscription }: SubscriptionStatusProps) {
  const [isConfirmingCancellation, setIsConfirmingCancellation] =
    useState(false);

  const {
    isSubmitting,
    errorMessage,
    successMessage,
    cancellationState,
    scheduleCancellation,
    resumeSubscription,
  } = useSubscriptionCancellation();

  if (!subscription) {
    return (
      <section className="border-border bg-surface rounded-2xl border p-6 shadow-sm sm:p-8">
        <p className="text-accent text-xs font-semibold tracking-wider uppercase">
          Subscription
        </p>

        <h2 className="text-foreground mt-3 text-xl font-semibold">
          No subscription yet
        </h2>

        <p className="text-muted-foreground mt-2 max-w-lg text-sm leading-6">
          Choose a Bookwise plan to manage your organization&apos;s bookings,
          customers, services, and resources.
        </p>

        <Link
          href="/pricing"
          className="bg-primary text-primary-foreground hover:bg-primary-hover mt-6 inline-flex h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold transition-colors"
        >
          View plans
        </Link>
      </section>
    );
  }

  const plan = isPlanCode(subscription.planCode)
    ? getPlan(subscription.planCode)
    : null;

  const status = getStatusPresentation(subscription.status);

  const price = plan
    ? formatPrice(plan.amountCents, subscription.currency)
    : null;

  const hasScheduledCancellation = cancellationState
    ? cancellationState.cancelAtPeriodEnd || cancellationState.cancelAt !== null
    : subscription.cancelAtPeriodEnd || subscription.cancelAt !== null;

  const isScheduledForCancellation =
    subscription.status === "active" && hasScheduledCancellation;

  const cancellationDate = cancellationState
    ? (cancellationState.cancelAt ?? subscription.currentPeriodEnd)
    : (subscription.cancelAt ?? subscription.currentPeriodEnd);

  const canManageCancellation = subscription.status === "active";

  return (
    <section className="border-border bg-surface rounded-2xl border p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-accent text-xs font-semibold tracking-wider uppercase">
            Current subscription
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h2 className="text-foreground text-2xl font-semibold">
              {plan?.name ?? subscription.planCode}
            </h2>

            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}
            >
              {status.label}
            </span>
          </div>

          <p className="text-muted-foreground mt-2 text-sm">
            {plan ? plan.description : "Your Bookwise subscription plan."}
          </p>
        </div>

        {price && (
          <div className="sm:text-right">
            <p className="text-foreground text-3xl font-semibold tracking-tight">
              {price}
            </p>

            <p className="text-muted-foreground mt-1 text-sm">
              / {subscription.billingInterval}
            </p>
          </div>
        )}
      </div>

      <div className="border-border my-7 border-t" />

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-muted-foreground text-xs font-medium">
            Billing period started
          </p>

          <p className="text-foreground mt-2 text-sm font-semibold">
            {formatDate(subscription.currentPeriodStart)}
          </p>
        </div>

        <div>
          <p className="text-muted-foreground text-xs font-medium">
            {isScheduledForCancellation
              ? "Subscription ends on"
              : subscription.status === "canceled"
                ? "Subscription ended"
                : "Next billing date"}
          </p>

          <p className="text-foreground mt-2 text-sm font-semibold">
            {formatDate(
              subscription.status === "canceled"
                ? subscription.endedAt
                : isScheduledForCancellation
                  ? cancellationDate
                  : subscription.currentPeriodEnd,
            )}
          </p>
        </div>
      </div>

      {isScheduledForCancellation && (
        <div className="border-warning/20 bg-warning/5 text-warning mt-6 rounded-xl border px-4 py-3 text-sm leading-6">
          Your subscription is scheduled to end on{" "}
          {formatDate(cancellationDate)}. You can continue using Bookwise until
          then.
        </div>
      )}

      {canManageCancellation && (
        <div className="border-border mt-7 border-t pt-6">
          {isScheduledForCancellation ? (
            <button
              type="button"
              onClick={() => void resumeSubscription()}
              disabled={isSubmitting}
              className="border-border bg-surface text-foreground hover:bg-surface-muted flex h-11 cursor-pointer items-center justify-center rounded-lg border px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <ButtonSpinner label="Resuming..." />
              ) : (
                "Resume subscription"
              )}
            </button>
          ) : (
            <>
              {!isConfirmingCancellation ? (
                <button
                  type="button"
                  onClick={() => setIsConfirmingCancellation(true)}
                  className="text-danger hover:text-danger/80 cursor-pointer text-sm font-semibold transition-colors hover:underline"
                >
                  Cancel subscription
                </button>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-foreground text-sm font-semibold">
                      Confirm subscription cancellation
                    </h3>

                    <p className="text-muted-foreground mt-2 text-sm leading-6">
                      Your subscription will remain active until{" "}
                      {formatDate(subscription.currentPeriodEnd)}. It will not
                      renew after that date.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => void scheduleCancellation()}
                      disabled={isSubmitting}
                      className="bg-danger hover:bg-danger/90 flex h-11 cursor-pointer items-center justify-center rounded-lg px-5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <ButtonSpinner label="Scheduling cancellation..." />
                      ) : (
                        "Confirm cancellation"
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsConfirmingCancellation(false)}
                      disabled={isSubmitting}
                      className="border-border bg-surface text-foreground hover:bg-surface-muted flex h-11 cursor-pointer items-center justify-center rounded-lg border px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Keep subscription
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="border-danger/20 bg-danger/5 text-danger mt-4 rounded-lg border px-4 py-3 text-sm leading-6"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="border-success/20 bg-success/5 text-success mt-4 rounded-lg border px-4 py-3 text-sm leading-6"
            >
              {successMessage}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
