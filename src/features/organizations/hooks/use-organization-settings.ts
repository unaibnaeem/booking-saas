"use client";

import { useEffect, useMemo, useState, type SubmitEvent } from "react";

import { toast } from "sonner";

import {
  getOrganizationSettings,
  saveOrganizationSettings,
} from "@/features/organizations/api";

import { CURRENCY_OPTIONS } from "@/features/organizations/constants";

import {
  getTimeZoneOptions,
  toFormValues,
} from "@/features/organizations/utils/settings";

import type {
  CacheStatus,
  SettingsFormValues,
} from "@/features/organizations/types";

export function useOrganizationSettings() {
  const [settings, setSettings] = useState<SettingsFormValues | null>(null);

  const [savedSettings, setSavedSettings] = useState<SettingsFormValues | null>(
    null,
  );

  const [cacheStatus, setCacheStatus] = useState<CacheStatus | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">(
    "idle",
  );

  const [cacheWarning, setCacheWarning] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const timeZoneOptions = useMemo(() => getTimeZoneOptions(), []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSettings() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const payload = await getOrganizationSettings(controller.signal);

        if (!payload.data?.settings) {
          throw new Error("The server returned invalid organization settings.");
        }

        const loadedSettings = toFormValues(payload.data.settings);

        if (!controller.signal.aborted) {
          setSettings(loadedSettings);
          setSavedSettings(loadedSettings);
          setCacheStatus(payload.data.cacheStatus ?? null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Something went wrong while loading settings.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      controller.abort();
    };
  }, [retryKey]);

  const hasChanges =
    settings !== null &&
    savedSettings !== null &&
    (settings.timeZone !== savedSettings.timeZone ||
      settings.currencyCode !== savedSettings.currencyCode ||
      settings.contactEmail !== savedSettings.contactEmail ||
      settings.contactPhone !== savedSettings.contactPhone ||
      settings.websiteUrl !== savedSettings.websiteUrl);

  function updateField(field: keyof SettingsFormValues, value: string) {
    setSettings((current) =>
      current
        ? {
            ...current,
            [field]: value,
          }
        : current,
    );

    setSaveStatus("idle");
    setSaveError(null);
    setCacheWarning(false);
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!settings || !hasChanges || isSaving) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveStatus("idle");
    setCacheWarning(false);

    try {
      const payload = await saveOrganizationSettings(settings);

      if (!payload.data?.settings) {
        throw new Error("The server returned invalid saved settings.");
      }

      const updatedSettings = toFormValues(payload.data.settings);

      setSettings(updatedSettings);
      setSavedSettings(updatedSettings);
      setCacheStatus(payload.data.cacheStatus ?? null);
      setCacheWarning(payload.data.cacheInvalidated === false);
      setSaveStatus("saved");

      toast.success("Organization settings saved successfully.", {
        description: "Your organization preferences have been updated.",
      });
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "Something went wrong while saving settings.",
      );

      setSaveStatus("error");
    } finally {
      setIsSaving(false);
    }
  }

  function handleRetryLoad() {
    setRetryKey((current) => current + 1);
  }

  const currencyOptions = useMemo(() => {
    const options = [...CURRENCY_OPTIONS];

    if (
      settings &&
      !options.some((option) => option.code === settings.currencyCode)
    ) {
      options.push({
        code: settings.currencyCode,
        label: `Other currency (${settings.currencyCode})`,
      });
    }

    return options;
  }, [settings]);

  const availableTimeZones = useMemo(() => {
    return settings && !timeZoneOptions.includes(settings.timeZone)
      ? [settings.timeZone, ...timeZoneOptions]
      : timeZoneOptions;
  }, [settings, timeZoneOptions]);

  return {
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
  };
}
