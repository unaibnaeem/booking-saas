import { SelectChevron } from "@/components/ui/select-chevron";

type OrganizationSettingsRegionalProps = {
  timeZone: string;
  currencyCode: string;
  availableTimeZones: string[];
  currencyOptions: {
    code: string;
    label: string;
  }[];
  onTimeZoneChange: (value: string) => void;
  onCurrencyChange: (value: string) => void;
  isSaving: boolean;
};

export function OrganizationSettingsRegional({
  timeZone,
  currencyCode,
  availableTimeZones,
  currencyOptions,
  onTimeZoneChange,
  onCurrencyChange,
  isSaving,
}: OrganizationSettingsRegionalProps) {
  return (
    <section className="border-border bg-surface rounded-2xl border p-5 sm:p-6">
      <div>
        <h2 className="text-foreground text-base font-semibold">
          Regional preferences
        </h2>

        <p className="text-muted-foreground mt-1 text-sm">
          These preferences are used when displaying organization information
          and booking dates.
        </p>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <label
            htmlFor="organization-time-zone"
            className="text-foreground block text-sm font-medium"
          >
            Time zone
          </label>

          <div className="relative mt-2">
            <select
              id="organization-time-zone"
              value={timeZone}
              onChange={(event) => onTimeZoneChange(event.target.value)}
              disabled={isSaving}
              required
              className="border-border bg-background text-foreground focus:border-primary focus:ring-primary/10 h-11 w-full appearance-none rounded-lg border py-2 pr-10 pl-3 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {availableTimeZones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>

            <SelectChevron className="text-muted-foreground absolute top-1/2 right-3 size-4 -translate-y-1/2" />
          </div>

          <p className="text-muted-foreground mt-2 text-xs">
            Used for booking calendar dates and times.
          </p>
        </div>

        <div>
          <label
            htmlFor="organization-currency"
            className="text-foreground block text-sm font-medium"
          >
            Currency
          </label>

          <div className="relative mt-2">
            <select
              id="organization-currency"
              value={currencyCode}
              onChange={(event) => onCurrencyChange(event.target.value)}
              disabled={isSaving}
              required
              className="border-border bg-background text-foreground focus:border-primary focus:ring-primary/10 h-11 w-full appearance-none rounded-lg border py-2 pr-10 pl-3 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {currencyOptions.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.label}
                </option>
              ))}
            </select>

            <SelectChevron className="text-muted-foreground absolute top-1/2 right-3 size-4 -translate-y-1/2" />
          </div>

          <p className="text-muted-foreground mt-2 text-xs">
            Three-letter currency code used by your organization.
          </p>
        </div>
      </div>
    </section>
  );
}
