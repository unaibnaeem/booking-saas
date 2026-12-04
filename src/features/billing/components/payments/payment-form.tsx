"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

type PaymentFormProps = {
  clientSecret: string;
  onCancel: () => void;
  onReady?: () => void;
  returnPath?: string;
};

export function PaymentForm({
  clientSecret,
  onCancel,
  onReady,
  returnPath = "/billing?payment=processing",
}: PaymentFormProps) {
  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: stripeAppearance,
      }}
    >
      <PaymentFormContent
        onCancel={onCancel}
        onReady={onReady}
        returnPath={returnPath}
      />
    </Elements>
  );
}

function PaymentFormContent({
  onCancel,
  onReady,
  returnPath,
}: {
  onCancel: () => void;
  onReady?: () => void;
  returnPath: string;
}) {
  const router = useRouter();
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

      const returnUrl = `${window.location.origin}${returnPath}`;

      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: returnUrl,
        },
        redirect: "if_required",
      });

      if (error) {
        throw new Error(
          error.message || "Unable to confirm your payment. Please try again.",
        );
      }

      router.push(returnPath);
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
      <PaymentElement onReady={() => onReady?.()} />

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
          className="border-border hover:bg-muted cursor-pointer rounded-lg border px-5 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={!stripe || !elements || isSubmitting}
          className="bg-primary text-primary-foreground cursor-pointer rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? <ButtonSpinner label="Processing..." /> : "Subscribe"}
        </button>
      </div>

      <p className="text-muted-foreground text-xs leading-5">
        Your subscription will become active after Stripe confirms your payment.
      </p>
    </form>
  );
}
