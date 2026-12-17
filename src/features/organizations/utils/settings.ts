import { FALLBACK_TIME_ZONES } from "@/features/organizations/constants";

import type {
  OrganizationSettings,
  SettingsFormValues,
} from "@/features/organizations/types";

export function getTimeZoneOptions(): string[] {
  const intlWithTimeZones = Intl as unknown as {
    supportedValuesOf?: (key: "timeZone") => string[];
  };

  const supportedTimeZones =
    intlWithTimeZones.supportedValuesOf?.("timeZone") ?? FALLBACK_TIME_ZONES;

  return Array.from(new Set(["UTC", ...supportedTimeZones])).sort((a, b) =>
    a.localeCompare(b),
  );
}

export function toFormValues(
  settings: OrganizationSettings,
): SettingsFormValues {
  return {
    timeZone: settings.timeZone,
    currencyCode: settings.currencyCode ?? "PKR",
    contactEmail: settings.contactEmail ?? "",
    contactPhone: settings.contactPhone ?? "",
    websiteUrl: settings.websiteUrl ?? "",
  };
}
