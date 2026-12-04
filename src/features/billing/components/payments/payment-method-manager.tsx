"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { usePaymentMethodSetup } from "@/features/billing/hooks/use-payment-method-setup";

import { PaymentMethodForm } from "@/features/billing/components/payments/payment-method-form";

import { ButtonSpinner } from "@/components/ui/button-spinner";
import type { PaymentMethodSummary } from "@/features/billing/types";

type PaymentMethodManagerProps = {
  paymentMethod: PaymentMethodSummary | null;
};

export function PaymentMethodManager({
  paymentMethod,
}: PaymentMethodManagerProps) {
  const router = useRouter();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const { isLoading, errorMessage, setupDetails, startSetup, clearSetup } =
    usePaymentMethodSetup();

  const card = paymentMethod?.card;

  function handleSetupSuccess() {
    clearSetup();
    setSuccessMessage("Your payment method has been updated successfully.");
    router.refresh();
  }

  return (
    <section className="border-border bg-surface rounded-2xl border p-6 shadow-sm sm:p-8">
      {!setupDetails && (
        <>
          {paymentMethod && (
            <div className="border-border bg-background mt-6 rounded-xl border p-4">
              {card ? (
                <>
                  <p className="text-foreground text-sm font-semibold capitalize">
                    {card.brand} ending in {card.last4}
                  </p>

                  <p className="text-muted-foreground mt-1 text-xs">
                    Expires {String(card.expMonth).padStart(2, "0")}/
                    {card.expYear}
                  </p>
                </>
              ) : (
                <p className="text-foreground text-sm font-semibold">
                  Default payment method:{" "}
                  {paymentMethod.type === "link"
                    ? "Stripe Link"
                    : paymentMethod.type}
                </p>
              )}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="border-success/20 bg-success/5 text-success mt-5 rounded-lg border px-4 py-3 text-sm leading-6"
            >
              {successMessage}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              void startSetup();
            }}
            disabled={isLoading}
            className="bg-primary text-primary-foreground hover:bg-primary-hover mt-6 flex h-11 cursor-pointer items-center justify-center rounded-lg px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <ButtonSpinner label="Preparing payment form..." />
            ) : paymentMethod ? (
              "Replace payment method"
            ) : (
              "Add payment method"
            )}
          </button>
        </>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="border-danger/20 bg-danger/5 text-danger mt-5 rounded-lg border px-4 py-3 text-sm leading-6"
        >
          {errorMessage}
        </div>
      )}

      {setupDetails && (
        <div className="mt-6">
          <PaymentMethodForm
            clientSecret={setupDetails.clientSecret}
            onSuccess={handleSetupSuccess}
            onCancel={clearSetup}
          />
        </div>
      )}
    </section>
  );
}
