import "server-only";

import { NextResponse } from "next/server";

import { env } from "@/env";
import { getStripeClient } from "@/lib/stripe/client";
import { handleStripeEvent } from "@/lib/stripe/webhook";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret || !env.STRIPE_SECRET_KEY) {
    console.error("Stripe webhook environment variables are not configured.");

    return NextResponse.json(
      { error: "Webhook endpoint is not configured." },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing Stripe signature." },
      { status: 400 },
    );
  }

  const payload = await request.text();

  let event;

  try {
    const stripe = getStripeClient();

    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (error) {
    console.error("Stripe webhook signature verification failed.", error);

    return NextResponse.json(
      { error: "Invalid Stripe webhook signature." },
      { status: 400 },
    );
  }

  const configuredLiveMode = env.STRIPE_SECRET_KEY.startsWith("sk_live_");

  if (event.livemode !== configuredLiveMode) {
    return NextResponse.json(
      { error: "Stripe event mode does not match server configuration." },
      { status: 400 },
    );
  }

  try {
    const inserted = await handleStripeEvent(event);

    return NextResponse.json({
      received: true,
      duplicate: !inserted,
    });
  } catch (error) {
    console.error("Stripe webhook processing failed.", error);

    return NextResponse.json(
      { error: "Unable to process Stripe webhook." },
      { status: 500 },
    );
  }
}
