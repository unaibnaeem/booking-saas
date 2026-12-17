import "server-only";

import { withOrganizationTransaction } from "@/lib/api/organization";

import { invalidateOrganizationSettingsCache } from "@/lib/organization-settings-cache";

import type { OrganizationSettingsPatchInput } from "@/features/organizations/server/schemas";

export async function updateOrganizationSettings(
  organizationId: string,
  input: OrganizationSettingsPatchInput,
) {
  const updates: {
    timeZone?: string;
    currencyCode?: string;
    contactEmail?: string | null;
    contactPhone?: string | null;
    websiteUrl?: string | null;
  } = {};

  if (input.timeZone !== undefined) {
    updates.timeZone = input.timeZone;
  }

  if (input.currencyCode !== undefined) {
    updates.currencyCode = input.currencyCode;
  }

  if (input.contactEmail !== undefined) {
    updates.contactEmail = input.contactEmail || null;
  }

  if (input.contactPhone !== undefined) {
    updates.contactPhone = input.contactPhone || null;
  }

  if (input.websiteUrl !== undefined) {
    updates.websiteUrl = input.websiteUrl || null;
  }

  const persistedSettings = await withOrganizationTransaction(
    organizationId,
    async (tx) => {
      return tx.organizationSettings.upsert({
        where: {
          organizationId,
        },

        create: {
          organizationId,
          timeZone: updates.timeZone ?? "UTC",
          currencyCode: updates.currencyCode ?? "PKR",
          contactEmail: updates.contactEmail ?? null,
          contactPhone: updates.contactPhone ?? null,
          websiteUrl: updates.websiteUrl ?? null,
        },

        update: updates,

        select: {
          timeZone: true,
          currencyCode: true,
          contactEmail: true,
          contactPhone: true,
          websiteUrl: true,
          updatedAt: true,
        },
      });
    },
  );

  const cacheInvalidated =
    await invalidateOrganizationSettingsCache(organizationId);

  return {
    settings: {
      organizationId,
      ...persistedSettings,
      updatedAt: persistedSettings.updatedAt.toISOString(),
    },
    cacheStatus: cacheInvalidated ? "redis" : "database-fallback",
    cacheInvalidated,
  };
}
