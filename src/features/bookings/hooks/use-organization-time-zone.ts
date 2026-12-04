"use client";

import { useEffect, useState } from "react";

type UseOrganizationTimeZoneOptions = {
  enabled: boolean;
};

type TimeZoneResponse = {
  data?: {
    timeZone?: string;
  };
};

type TimeZoneErrorResponse = {
  error?: {
    message?: string;
  };
};

export function useOrganizationTimeZone({
  enabled,
}: UseOrganizationTimeZoneOptions) {
  const [timeZone, setTimeZone] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!enabled || timeZone) {
      return;
    }

    const controller = new AbortController();

    async function loadTimeZone() {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch("/api/organization/time-zone", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        const payload: unknown = await response.json();

        if (!response.ok) {
          const apiError = payload as TimeZoneErrorResponse;

          throw new Error(
            apiError.error?.message || "Unable to retrieve calendar settings.",
          );
        }

        const result = payload as TimeZoneResponse;

        if (
          typeof result.data?.timeZone !== "string" ||
          !result.data.timeZone.trim()
        ) {
          throw new Error("The server returned an invalid timezone.");
        }

        if (!controller.signal.aborted) {
          setTimeZone(result.data.timeZone);
          setErrorMessage(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Something went wrong while loading calendar settings.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadTimeZone();

    return () => {
      controller.abort();
    };
  }, [enabled, retryKey, timeZone]);

  function handleRetry() {
    setTimeZone("");
    setErrorMessage(null);
    setIsLoading(true);
    setRetryKey((current) => current + 1);
  }

  return {
    timeZone,
    isLoading: enabled && isLoading,
    errorMessage: enabled ? errorMessage : null,
    handleRetry,
  };
}
