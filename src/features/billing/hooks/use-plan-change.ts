"use client";

import { useCallback, useRef, useState } from "react";

import { useIdempotencyKey } from "./use-idempotency-key";

import type { PlanCode } from "@/features/billing/plans";

export type PlanChangeDetails = {
  subscriptionId: string;
  subscriptionStatus: string;
  pendingUpdate: boolean;
  clientSecret: string | null;
  targetPlanCode: PlanCode;
};

type PlanChangePayload = {
  data?: {
    subscriptionId?: unknown;
    subscriptionStatus?: unknown;
    pendingUpdate?: unknown;
    clientSecret?: unknown;
    targetPlanCode?: unknown;
  };
  error?: {
    message?: unknown;
  };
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

export function usePlanChange() {
  const [loadingPlan, setLoadingPlan] = useState<PlanCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [changeDetails, setChangeDetails] = useState<PlanChangeDetails | null>(
    null,
  );
  const { getIdempotencyKey, clearIdempotencyKey } =
    useIdempotencyKey("plan-change");

  const requestInProgress = useRef(false);

  const startPlanChange = useCallback(
    async (planCode: PlanCode) => {
      if (requestInProgress.current) {
        return;
      }

      requestInProgress.current = true;
      setLoadingPlan(planCode);
      setErrorMessage(null);
      setChangeDetails(null);

      try {
        const response = await fetch("/api/billing/change-plan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": getIdempotencyKey(`plan:${planCode}`),
          },
          body: JSON.stringify({
            planCode,
          }),
        });

        const payload: PlanChangePayload | null = await response
          .json()
          .catch(() => null);

        if (!response.ok) {
          throw new Error(
            getErrorMessage(payload) ||
              "Unable to change your subscription plan. Please try again.",
          );
        }

        const data = payload?.data;

        if (
          !data ||
          typeof data.subscriptionId !== "string" ||
          typeof data.subscriptionStatus !== "string" ||
          typeof data.pendingUpdate !== "boolean" ||
          (data.clientSecret !== null &&
            typeof data.clientSecret !== "string") ||
          data.targetPlanCode !== planCode
        ) {
          throw new Error("Stripe returned an invalid plan-change response.");
        }

        if (data.pendingUpdate && !data.clientSecret) {
          throw new Error(
            "Stripe did not return the required payment details.",
          );
        }

        setChangeDetails({
          subscriptionId: data.subscriptionId,
          subscriptionStatus: data.subscriptionStatus,
          pendingUpdate: data.pendingUpdate,
          clientSecret: data.clientSecret,
          targetPlanCode: planCode,
        });

        clearIdempotencyKey();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
        );
      } finally {
        requestInProgress.current = false;
        setLoadingPlan(null);
      }
    },
    [getIdempotencyKey, clearIdempotencyKey],
  );

  const clearPlanChange = useCallback(() => {
    setChangeDetails(null);
    setErrorMessage(null);
  }, []);

  return {
    loadingPlan,
    errorMessage,
    changeDetails,
    startPlanChange,
    clearPlanChange,
  };
}
