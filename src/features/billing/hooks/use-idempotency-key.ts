"use client";

import { useCallback, useRef } from "react";

type StoredIdempotencyKey = {
  operation: string;
  key: string;
};

function isStoredIdempotencyKey(value: unknown): value is StoredIdempotencyKey {
  return (
    typeof value === "object" &&
    value !== null &&
    "operation" in value &&
    typeof value.operation === "string" &&
    "key" in value &&
    typeof value.key === "string"
  );
}

function readStoredKey(storageKey: string): StoredIdempotencyKey | null {
  try {
    const stored = window.sessionStorage.getItem(storageKey);

    if (!stored) {
      return null;
    }

    const parsed: unknown = JSON.parse(stored);

    return isStoredIdempotencyKey(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function useIdempotencyKey(scope: string) {
  const keyRef = useRef<StoredIdempotencyKey | null>(null);

  const storageKey = `bookwise:billing:idempotency:${scope}`;

  const getIdempotencyKey = useCallback(
    (operation: string) => {
      if (keyRef.current?.operation === operation) {
        return keyRef.current.key;
      }

      const stored = readStoredKey(storageKey);

      if (stored?.operation === operation) {
        keyRef.current = stored;
        return stored.key;
      }

      const next: StoredIdempotencyKey = {
        operation,
        key: `bookwise-${scope}-${window.crypto.randomUUID()}`,
      };

      keyRef.current = next;

      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // The ref still protects retries while this component is mounted.
      }

      return next.key;
    },
    [scope, storageKey],
  );

  const clearIdempotencyKey = useCallback(() => {
    keyRef.current = null;

    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Storage may be unavailable. The in-memory key is still cleared.
    }
  }, [storageKey]);

  return {
    getIdempotencyKey,
    clearIdempotencyKey,
  };
}
