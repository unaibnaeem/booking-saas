"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useIdempotencyKey } from "./use-idempotency-key";

type CancellationAction = "cancel" | "resume";

type CancellationPayload = {
  data?: {
    subscriptionId?: unknown;
    action?: unknown;
    cancelAtPeriodEnd?: unknown;
    cancelAt?: unknown;
  };
  error?: {
    message?: unknown;
  };
};

export type CancellationState = {
  cancelAtPeriodEnd: boolean;
  cancelAt: string | null;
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

export function useSubscriptionCancellation() {
  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const { getIdempotencyKey, clearIdempotencyKey } = useIdempotencyKey(
    "subscription-cancellation",
  );
  const [cancellationState, setCancellationState] =
    useState<CancellationState | null>(null);

  const requestInProgress = useRef(false);

  const updateCancellation = useCallback(
    async (action: CancellationAction) => {
      if (requestInProgress.current) {
        return;
      }

      requestInProgress.current = true;
      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      try {
        const response = await fetch("/api/billing/cancellation", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": getIdempotencyKey(`action:${action}`),
          },
          body: JSON.stringify({
            action,
          }),
        });

        const payload: CancellationPayload | null = await response
          .json()
          .catch(() => null);

        if (!response.ok) {
          throw new Error(
            getErrorMessage(payload) ||
              "Unable to update your subscription. Please try again.",
          );
        }

        const data = payload?.data;

        if (
          !data ||
          typeof data.subscriptionId !== "string" ||
          data.action !== action ||
          typeof data.cancelAtPeriodEnd !== "boolean" ||
          (data.cancelAt !== null && typeof data.cancelAt !== "string")
        ) {
          throw new Error("The server returned an invalid response.");
        }

        setCancellationState({
          cancelAtPeriodEnd: data.cancelAtPeriodEnd,
          cancelAt: data.cancelAt,
        });

        clearIdempotencyKey();

        setSuccessMessage(
          action === "cancel"
            ? "Your subscription cancellation has been scheduled."
            : "Your subscription has been resumed successfully.",
        );

        router.refresh();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.",
        );
      } finally {
        requestInProgress.current = false;
        setIsSubmitting(false);
      }
    },
    [getIdempotencyKey, clearIdempotencyKey, router],
  );

  const scheduleCancellation = useCallback(
    () => updateCancellation("cancel"),
    [updateCancellation],
  );

  const resumeSubscription = useCallback(
    () => updateCancellation("resume"),
    [updateCancellation],
  );

  return {
    isSubmitting,
    errorMessage,
    successMessage,
    cancellationState,
    scheduleCancellation,
    resumeSubscription,
  };
}
