"use client";

import { useOrganizationSettings } from "@/features/organizations/hooks/use-organization-settings";
import { OrganizationSettingsRegional } from "./organization-settings-regional";
import { OrganizationSettingsContact } from "./organization-settings-contact";
import { OrganizationSettingsSaveBar } from "./organization-settings-save-bar";
import { OrganizationSettingsLoadState } from "./organization-settings-load-state";

export function OrganizationSettingsForm() {
  const {
    settings,
    cacheStatus,

    isLoading,
    isSaving,

    loadError,
    saveError,
    saveStatus,
    cacheWarning,

    hasChanges,

    currencyOptions,
    availableTimeZones,

    updateField,
    handleSubmit,
    handleRetryLoad,
  } = useOrganizationSettings();

  if (!settings) {
    return (
      <OrganizationSettingsLoadState
        isLoading={isLoading}
        error={loadError}
        onRetry={handleRetryLoad}
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="border-border bg-surface rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-foreground text-base font-semibold">
              Organization details
            </h2>

            <p className="text-muted-foreground mt-1 text-sm">
              Configure your organization&apos;s regional preferences and
              contact information.
            </p>
          </div>

          <div className="text-sm">
            <p className="text-muted-foreground">Cache status</p>

            <p className="text-foreground mt-1 font-medium">
              {cacheStatus === "redis"
                ? "Redis cache active"
                : cacheStatus === "database-fallback"
                  ? "Database fallback"
                  : "Unavailable"}
            </p>
          </div>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-6">
        <OrganizationSettingsRegional
          timeZone={settings.timeZone}
          currencyCode={settings.currencyCode}
          availableTimeZones={availableTimeZones}
          currencyOptions={currencyOptions}
          onTimeZoneChange={(value) => updateField("timeZone", value)}
          onCurrencyChange={(value) => updateField("currencyCode", value)}
          isSaving={isSaving}
        />

        <OrganizationSettingsContact
          contactEmail={settings.contactEmail}
          contactPhone={settings.contactPhone}
          websiteUrl={settings.websiteUrl}
          onContactEmailChange={(value) => updateField("contactEmail", value)}
          onContactPhoneChange={(value) => updateField("contactPhone", value)}
          onWebsiteUrlChange={(value) => updateField("websiteUrl", value)}
          isSaving={isSaving}
        />

        <OrganizationSettingsSaveBar
          isSaving={isSaving}
          hasChanges={hasChanges}
          saveStatus={saveStatus}
          saveError={saveError}
          cacheWarning={cacheWarning}
          cacheStatus={cacheStatus}
        />
      </form>
    </div>
  );
}
