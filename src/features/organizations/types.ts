export type OrganizationOption = {
  id: string;
  name: string;
  slug: string;
};

export type OrganizationSettings = {
  organizationId: string;
  timeZone: string;
  currencyCode: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  websiteUrl: string | null;
  updatedAt: string | null;
};

export type SettingsFormValues = {
  timeZone: string;
  currencyCode: string;
  contactEmail: string;
  contactPhone: string;
  websiteUrl: string;
};

export type CacheStatus = "redis" | "database-fallback";

export type SettingsApiResponse = {
  data?: {
    settings?: OrganizationSettings;
    cacheStatus?: CacheStatus;
    cacheInvalidated?: boolean;
  };
  error?: {
    message?: string;
  };
};
