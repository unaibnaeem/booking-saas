import "client-only";

import { loadStripe } from "@stripe/stripe-js";

import { stripePublishableKey } from "@/env.client";

export const stripePromise = loadStripe(stripePublishableKey);
