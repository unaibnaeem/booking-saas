import Link from "next/link";

export default function BillingSuccessPage() {
  return (
    <main className="bg-background flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12">
      <section className="bg-surface border-border w-full max-w-lg rounded-2xl border p-7 text-center shadow-sm sm:p-10">
        <div className="bg-accent-soft text-accent mx-auto flex size-14 items-center justify-center rounded-full text-2xl font-semibold">
          ✓
        </div>

        <p className="text-accent mt-6 text-xs font-semibold tracking-wider uppercase">
          Checkout completed
        </p>

        <h1 className="text-foreground mt-3 text-2xl font-semibold tracking-tight">
          Thank you for choosing Bookwise
        </h1>

        <p className="text-muted-foreground mt-3 text-sm leading-7">
          Your checkout has been submitted successfully. We&apos;re waiting for
          Stripe to confirm your subscription. Your workspace will become
          accessible once the confirmation is received.
        </p>

        <div className="mt-8 space-y-3">
          <Link
            href="/billing"
            className="bg-primary text-primary-foreground hover:bg-primary-hover flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors"
          >
            View billing details
          </Link>

          <Link
            href="/pricing"
            className="text-muted-foreground hover:text-primary inline-flex h-10 items-center justify-center text-sm font-medium transition-colors"
          >
            Back to pricing
          </Link>
        </div>

        <p className="text-muted-foreground mt-6 text-xs leading-5">
          Subscription activation is confirmed securely through Stripe webhooks,
          not the Checkout redirect.
        </p>
      </section>
    </main>
  );
}
