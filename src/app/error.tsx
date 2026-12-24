"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-10 inline-flex items-center justify-center gap-2.5">
          <div className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-xl text-lg font-bold">
            B
          </div>

          <span className="text-foreground text-2xl font-bold tracking-tight">
            bookwise
          </span>
        </div>

        <div className="border-border bg-surface rounded-2xl border p-8 shadow-sm sm:p-10">
          <div className="bg-accent-soft text-primary mx-auto flex size-16 items-center justify-center rounded-2xl text-2xl font-bold">
            500
          </div>

          <p className="text-accent mt-6 text-xs font-semibold tracking-wider uppercase">
            Something went wrong
          </p>

          <h1 className="text-foreground mt-2 text-2xl font-semibold tracking-tight">
            We hit a problem.
          </h1>

          <p className="text-muted-foreground mt-3 text-sm leading-6">
            An unexpected error occurred while loading this page. Please try
            again.
          </p>

          <button
            type="button"
            onClick={() => reset()}
            className="bg-primary text-primary-foreground hover:bg-primary-hover mt-7 flex h-11 w-full items-center justify-center rounded-lg px-5 text-sm font-semibold transition-colors"
          >
            Try again
          </button>
        </div>

        <p className="text-muted-foreground mt-6 text-xs">
          © Bookwise. All rights reserved.
        </p>
      </div>
    </main>
  );
}
