"use client";

import { useState } from "react";
import type { SubmitEvent } from "react";

import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";

import { stripePromise } from "@/lib/stripe/browser";
import { stripeAppearance } from "@/lib/stripe/appearance";

import { ButtonSpinner } from "@/components/ui/button-spinner";

type PaymentMethodFormProps = {
  clientSecret: string;
  onSuccess: () => void;
  onCancel: () => void;
};

export function PaymentMethodForm({
  clientSecret,
  onSuccess,
  onCancel,
}: PaymentMethodFormProps) {
  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: stripeAppearance,
      }}
    >
      <PaymentMethodFormContent onSuccess={onSuccess} onCancel={onCancel} />
    </Elements>
  );
}

function PaymentMethodFormContent({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!stripe || !elements || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const { error: submitError } = await elements.submit();

      if (submitError) {
        throw new Error(
          submitError.message || "Please check your payment details.",
        );
      }

      const returnPath = "/billing?payment_method=processing";
      const returnUrl = `${window.location.origin}${returnPath}`;

      const { error } = await stripe.confirmSetup({
        elements,
        confirmParams: {
          return_url: returnUrl,
        },
        redirect: "if_required",
      });

      if (error) {
        throw new Error(
          error.message ||
            "Unable to save your payment method. Please try again.",
        );
      }

      onSuccess();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PaymentElement />

      {errorMessage && (
        <div
          role="alert"
          className="border-danger/20 bg-danger/5 text-danger rounded-xl border px-4 py-3 text-sm leading-6"
        >
          {errorMessage}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer rounded-lg border px-5 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          Back
        </button>

        <button
          type="submit"
          disabled={!stripe || !elements || isSubmitting}
          className="bg-primary text-primary-foreground hover:bg-primary-hover cursor-pointer rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? (
            <ButtonSpinner label="Saving payment method..." />
          ) : (
            "Save payment method"
          )}
        </button>
      </div>

      <p className="text-muted-foreground text-xs leading-5">
        Your new payment method will be used for future Bookwise subscription
        payments after Stripe confirms setup.
      </p>
    </form>
  );
}
