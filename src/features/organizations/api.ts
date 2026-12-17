import type {
  SettingsApiResponse,
  SettingsFormValues,
} from "@/features/organizations/types";

async function parseSettingsResponse(
  response: Response,
  fallbackMessage: string,
): Promise<SettingsApiResponse> {
  const payload = (await response.json()) as SettingsApiResponse;

  if (!response.ok) {
    throw new Error(payload.error?.message || fallbackMessage);
  }

  return payload;
}

export async function getOrganizationSettings(
  signal: AbortSignal,
): Promise<SettingsApiResponse> {
  const response = await fetch("/api/organization/settings", {
    method: "GET",
    cache: "no-store",
    signal,
  });

  return parseSettingsResponse(
    response,
    "Unable to retrieve organization settings.",
  );
}

export async function saveOrganizationSettings(
  settings: SettingsFormValues,
): Promise<SettingsApiResponse> {
  const response = await fetch("/api/organization/settings", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(settings),
  });

  return parseSettingsResponse(
    response,
    "Unable to save organization settings.",
  );
}
