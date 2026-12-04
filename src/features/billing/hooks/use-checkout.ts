"use client";

import { useCallback, useRef, useState } from "react";

import { useIdempotencyKey } from "./use-idempotency-key";

import type { PlanCode } from "@/features/billing/plans";

type CheckoutPayload = {
  data?: {
    clientSecret?: unknown;
    subscriptionId?: unknown;
    subscriptionStatus?: unknown;
  };
  error?: {
    message?: unknown;
  };
};

export type CheckoutDetails = {
  planCode: PlanCode;
  clientSecret: string | null;
  subscriptionId: string;
  subscriptionStatus: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getErrorMessage(payload: unknown): string | null {
  if (!isRecord(payload) || !isRecord(payload.error)) {
    return null;
  }

  return typeof payload.error.message === "string"
    ? payload.error.message
    : null;
}

export function useCheckout() {
  const [loadingPlan, setLoadingPlan] = useState<PlanCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [checkoutDetails, setCheckoutDetails] =
    useState<CheckoutDetails | null>(null);

  const { getIdempotencyKey, clearIdempotencyKey } =
    useIdempotencyKey("checkout");

  const checkoutInProgress = useRef(false);

  const startCheckout = useCallback(
    async (planCode: PlanCode) => {
      if (checkoutInProgress.current) {
        return;
      }

      checkoutInProgress.current = true;
      setLoadingPlan(planCode);
      setErrorMessage(null);
      setCheckoutDetails(null);

      try {
        const response = await fetch("/api/billing/checkout", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": getIdempotencyKey(`plan:${planCode}`),
          },
          body: JSON.stringify({
            planCode,
          }),
        });

        const payload: CheckoutPayload | null = await response
          .json()
          .catch(() => null);

        if (!response.ok) {
          throw new Error(
            getErrorMessage(payload) ||
              "Unable to initialize subscription payment. Please try again.",
          );
        }

        const data = payload?.data;

        if (
          !data ||
          typeof data.subscriptionId !== "string" ||
          typeof data.subscriptionStatus !== "string" ||
          (data.clientSecret !== null && typeof data.clientSecret !== "string")
        ) {
          throw new Error("Stripe returned an invalid subscription response.");
        }

        if (data.subscriptionStatus === "incomplete" && !data.clientSecret) {
          throw new Error("Stripe did not return the payment details.");
        }

        setCheckoutDetails({
          planCode,
          subscriptionId: data.subscriptionId,
          subscriptionStatus: data.subscriptionStatus,
          clientSecret: data.clientSecret,
        });

        clearIdempotencyKey();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
        );
      } finally {
        checkoutInProgress.current = false;
        setLoadingPlan(null);
      }
    },
    [getIdempotencyKey, clearIdempotencyKey],
  );

  const clearCheckout = useCallback(() => {
    setCheckoutDetails(null);
    setErrorMessage(null);
  }, []);

  return {
    loadingPlan,
    errorMessage,
    checkoutDetails,
    startCheckout,
    clearCheckout,
  };
}
