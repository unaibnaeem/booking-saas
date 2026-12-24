"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
          <div className="w-full max-w-md text-center">
            <div className="mb-10 inline-flex items-center justify-center gap-2.5">
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">
                B
              </div>

              <span className="text-2xl font-bold tracking-tight text-gray-900">
                bookwise
              </span>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm sm:p-10">
              <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 text-2xl font-bold text-blue-600">
                500
              </div>

              <p className="mt-6 text-xs font-semibold tracking-wider text-blue-600 uppercase">
                Application error
              </p>

              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-gray-900">
                Something went wrong.
              </h1>

              <p className="mt-3 text-sm leading-6 text-gray-500">
                Bookwise encountered an unexpected error. Please try again.
              </p>

              <button
                type="button"
                onClick={() => reset()}
                className="mt-7 flex h-11 w-full items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Try again
              </button>
            </div>

            <p className="mt-6 text-xs text-gray-500">
              © Bookwise. All rights reserved.
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}
