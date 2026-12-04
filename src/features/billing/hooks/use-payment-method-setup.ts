"use client";

import { useCallback, useRef, useState } from "react";

import { useIdempotencyKey } from "./use-idempotency-key";

type SetupPayload = {
  data?: {
    setupIntentId?: unknown;
    clientSecret?: unknown;
  };
  error?: {
    message?: unknown;
  };
};

export type PaymentMethodSetupDetails = {
  setupIntentId: string;
  clientSecret: string;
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

export function usePaymentMethodSetup() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [setupDetails, setSetupDetails] =
    useState<PaymentMethodSetupDetails | null>(null);
  const { getIdempotencyKey, clearIdempotencyKey } = useIdempotencyKey(
    "payment-method-setup",
  );

  const requestInProgress = useRef(false);

  const startSetup = useCallback(async () => {
    if (requestInProgress.current) {
      return;
    }

    requestInProgress.current = true;
    setIsLoading(true);
    setErrorMessage(null);
    setSetupDetails(null);

    try {
      const response = await fetch("/api/billing/payment-method/setup-intent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": getIdempotencyKey("setup"),
        },
      });

      const payload: SetupPayload | null = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(payload) ||
            "Unable to initialize payment-method setup. Please try again.",
        );
      }

      const data = payload?.data;

      if (
        !data ||
        typeof data.setupIntentId !== "string" ||
        typeof data.clientSecret !== "string"
      ) {
        throw new Error("Stripe returned invalid payment-method details.");
      }

      setSetupDetails({
        setupIntentId: data.setupIntentId,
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
      requestInProgress.current = false;
      setIsLoading(false);
    }
  }, [getIdempotencyKey, clearIdempotencyKey]);

  const clearSetup = useCallback(() => {
    setSetupDetails(null);
    setErrorMessage(null);
  }, []);

  return {
    isLoading,
    errorMessage,
    setupDetails,
    startSetup,
    clearSetup,
  };
}
