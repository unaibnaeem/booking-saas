import "server-only";

import { z } from "zod";

// Booking statuses and filters

const bookingStatuses = [
  "PENDING",
  "CONFIRMED",
  "CANCELLED",
  "COMPLETED",
  "NO_SHOW",
] as const;

const bookingScopes = ["upcoming", "past", "cancelled", "all"] as const;

const bookingPeriods = ["today", "tomorrow", "this-week"] as const;

// Create booking

export const createBookingSchema = z
  .object({
    customerId: z.string().trim().min(1).max(255),
    serviceId: z.string().trim().min(1).max(255),
    startsAt: z.iso.datetime({
      offset: true,
    }),
  })
  .strict();

export type CreateBookingRequest = z.infer<typeof createBookingSchema>;

// List bookings

export const listBookingsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),

    scope: z.enum(bookingScopes).default("all"),

    period: z.enum(bookingPeriods).optional(),

    status: z.enum(bookingStatuses).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .superRefine((value, context) => {
    if (
      value.from &&
      value.to &&
      new Date(value.from).getTime() >= new Date(value.to).getTime()
    ) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "'to' must be later than 'from'.",
      });
    }
  });

// Update booking

export const updateBookingSchema = z
  .object({
    customerId: z.string().trim().min(1).max(255).optional(),
    startsAt: z.iso.datetime({ offset: true }).optional(),
    status: z.enum(bookingStatuses).optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided.",
  );

export type ListBookingsRequest = z.infer<typeof listBookingsSchema>;

export type UpdateBookingRequest = z.infer<typeof updateBookingSchema>;
