import "server-only";

import { z } from "zod";

function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: value,
    }).format(new Date());

    return true;
  } catch {
    return false;
  }
}

function isValidWebsiteUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export const organizationSettingsPatchSchema = z
  .object({
    timeZone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine(isValidTimeZone, "Enter a valid timezone.")
      .optional(),

    currencyCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/, "Currency must be a three-letter code.")
      .transform((value) => value.toUpperCase())
      .optional(),

    contactEmail: z
      .string()
      .trim()
      .max(254)
      .refine(
        (value) => value === "" || z.string().email().safeParse(value).success,
        "Enter a valid email address.",
      )
      .nullable()
      .optional(),

    contactPhone: z.string().trim().max(32).nullable().optional(),

    websiteUrl: z
      .string()
      .trim()
      .max(2048)
      .refine(
        (value) => value === "" || isValidWebsiteUrl(value),
        "Enter a valid HTTP or HTTPS website URL.",
      )
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (settings) => Object.values(settings).some((value) => value !== undefined),
    {
      message: "Provide at least one setting to update.",
    },
  );

export type OrganizationSettingsPatchInput = z.infer<
  typeof organizationSettingsPatchSchema
>;
