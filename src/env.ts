import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid connection URL."),

  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must contain at least 32 characters."),

  BETTER_AUTH_URL: z.string().url("BETTER_AUTH_URL must be a valid URL."),

  STRIPE_SECRET_KEY: z
    .string()
    .regex(
      /^sk_(test|live)_/,
      "STRIPE_SECRET_KEY must be a valid Stripe secret key.",
    )
    .optional(),

  STRIPE_WEBHOOK_SECRET: z
    .string()
    .regex(
      /^whsec_/,
      "STRIPE_WEBHOOK_SECRET must be a valid Stripe webhook secret.",
    )
    .optional(),

  STRIPE_PRICE_BASIC: z
    .string()
    .regex(/^price_[A-Za-z0-9]+$/, "Invalid Stripe Basic Price ID.")
    .optional(),

  STRIPE_PRICE_PRO: z
    .string()
    .regex(/^price_[A-Za-z0-9]+$/, "Invalid Stripe Pro Price ID.")
    .optional(),

  STRIPE_PRICE_BUSINESS: z
    .string()
    .regex(/^price_[A-Za-z0-9]+$/, "Invalid Stripe Business Price ID.")
    .optional(),

  PUSHER_APP_ID: z.string().min(1, "PUSHER_APP_ID is required."),

  PUSHER_SECRET: z.string().min(1, "PUSHER_SECRET is required."),

  REDIS_URL: z
    .string()
    .url("REDIS_URL must be a valid URL.")
    .refine(
      (value) => value.startsWith("redis://") || value.startsWith("rediss://"),
      "REDIS_URL must start with redis:// or rediss://.",
    )
    .optional(),
});

export const env = serverEnvSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,

  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,

  STRIPE_PRICE_BASIC: process.env.STRIPE_PRICE_BASIC,
  STRIPE_PRICE_PRO: process.env.STRIPE_PRICE_PRO,
  STRIPE_PRICE_BUSINESS: process.env.STRIPE_PRICE_BUSINESS,

  PUSHER_APP_ID: process.env.PUSHER_APP_ID,
  PUSHER_SECRET: process.env.PUSHER_SECRET,

  REDIS_URL: process.env.REDIS_URL,
});
