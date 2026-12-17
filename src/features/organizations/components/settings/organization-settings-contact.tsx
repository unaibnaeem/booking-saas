type OrganizationSettingsContactProps = {
  contactEmail: string;
  contactPhone: string;
  websiteUrl: string;
  onContactEmailChange: (value: string) => void;
  onContactPhoneChange: (value: string) => void;
  onWebsiteUrlChange: (value: string) => void;
  isSaving: boolean;
};

export function OrganizationSettingsContact({
  contactEmail,
  contactPhone,
  websiteUrl,
  onContactEmailChange,
  onContactPhoneChange,
  onWebsiteUrlChange,
  isSaving,
}: OrganizationSettingsContactProps) {
  return (
    <section className="border-border bg-surface rounded-2xl border p-5 sm:p-6">
      <div>
        <h2 className="text-foreground text-base font-semibold">
          Contact information
        </h2>

        <p className="text-muted-foreground mt-1 text-sm">
          Maintain the contact details associated with your organization.
        </p>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <label
            htmlFor="organization-contact-email"
            className="text-foreground block text-sm font-medium"
          >
            Contact email
          </label>

          <input
            id="organization-contact-email"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={contactEmail}
            onChange={(event) => onContactEmailChange(event.target.value)}
            disabled={isSaving}
            placeholder="contact@example.com"
            className="border-border bg-background focus-visible:outline-primary mt-2 h-11 w-full rounded-lg border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          />
        </div>

        <div>
          <label
            htmlFor="organization-contact-phone"
            className="text-foreground block text-sm font-medium"
          >
            Contact phone
          </label>

          <input
            id="organization-contact-phone"
            type="tel"
            autoComplete="tel"
            maxLength={32}
            value={contactPhone}
            onChange={(event) => onContactPhoneChange(event.target.value)}
            disabled={isSaving}
            placeholder="+923001234567"
            className="border-border bg-background focus-visible:outline-primary mt-2 h-11 w-full rounded-lg border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="organization-website"
            className="text-foreground block text-sm font-medium"
          >
            Website URL
          </label>

          <input
            id="organization-website"
            type="url"
            maxLength={2048}
            value={websiteUrl}
            onChange={(event) => onWebsiteUrlChange(event.target.value)}
            disabled={isSaving}
            placeholder="https://example.com"
            className="border-border bg-background focus-visible:outline-primary mt-2 h-11 w-full rounded-lg border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          />
        </div>
      </div>
    </section>
  );
}
