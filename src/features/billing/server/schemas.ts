import "server-only";

import { z } from "zod";

export const idempotencyKeySchema = z.string().trim().min(1).max(255);

export const cancellationRequestSchema = z
  .object({
    action: z.enum(["cancel", "resume"]),
  })
  .strict();

export const planCodeSchema = z.enum(["basic", "pro", "business"]);

export const changePlanSchema = z
  .object({
    planCode: planCodeSchema,
  })
  .strict();

export const checkoutRequestSchema = z
  .object({
    planCode: planCodeSchema,
  })
  .strict();

export type CancellationRequest = z.infer<typeof cancellationRequestSchema>;

export type ChangePlanRequest = z.infer<typeof changePlanSchema>;

export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;
