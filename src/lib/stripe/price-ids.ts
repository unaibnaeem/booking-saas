import "server-only";

import type Stripe from "stripe";

import { env } from "@/env";
import { getStripeClient } from "@/lib/stripe/client";
import { getPlan, type PlanCode } from "@/features/billing/plans";

const stripePriceIds: Record<PlanCode, string | undefined> = {
  basic: env.STRIPE_PRICE_BASIC,
  pro: env.STRIPE_PRICE_PRO,
  business: env.STRIPE_PRICE_BUSINESS,
};

export function getStripePriceId(planCode: PlanCode): string {
  const priceId = stripePriceIds[planCode];

  if (!priceId) {
    throw new Error(
      `Stripe Price ID for the "${planCode}" plan is not configured.`,
    );
  }

  return priceId;
}

export function getPlanCodeFromStripePriceId(priceId: string): PlanCode | null {
  return (
    (Object.keys(stripePriceIds) as PlanCode[]).find(
      (planCode) => stripePriceIds[planCode] === priceId,
    ) ?? null
  );
}

export async function getValidatedStripePrice(
  planCode: PlanCode,
): Promise<Stripe.Price> {
  const stripe = getStripeClient();
  const priceId = getStripePriceId(planCode);
  const plan = getPlan(planCode);

  const price = await stripe.prices.retrieve(priceId);

  if (!price.active) {
    throw new Error(`The Stripe price for "${planCode}" is inactive.`);
  }

  if (
    price.type !== "recurring" ||
    !price.recurring ||
    price.recurring.interval !== plan.interval ||
    price.recurring.interval_count !== 1
  ) {
    throw new Error(
      `The Stripe price for "${planCode}" has an incorrect billing interval.`,
    );
  }

  if (price.currency !== plan.currency.toLowerCase()) {
    throw new Error(
      `The Stripe price for "${planCode}" has an incorrect currency.`,
    );
  }

  if (price.unit_amount !== plan.amountCents) {
    throw new Error(
      `The Stripe price for "${planCode}" has an incorrect amount.`,
    );
  }

  return price;
}
