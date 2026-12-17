import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import { withOrganizationTransaction } from "@/lib/api/organization";
import { getRedisClient } from "@/lib/redis";

type RedisClientProvider = typeof getRedisClient;

const ORGANIZATION_SETTINGS_CACHE_TTL_SECONDS = 300;

const organizationSettingsCacheSchema = z.object({
  organizationId: z.string().min(1),
  timeZone: z.string().min(1),
  currencyCode: z.string().length(3).nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  websiteUrl: z.string().nullable(),
  updatedAt: z.string().datetime().nullable(),
});

export type OrganizationSettingsCacheValue = z.infer<
  typeof organizationSettingsCacheSchema
>;

export type OrganizationSettingsCacheStatus = "redis" | "database-fallback";

function getOrganizationSettingsCacheKey(organizationId: string): string {
  const environment = process.env.NODE_ENV ?? "development";

  return `bookwise:${environment}:org:${organizationId}:settings:v1`;
}

function getOrganizationSettingsGenerationKey(organizationId: string): string {
  return `${getOrganizationSettingsCacheKey(organizationId)}:generation`;
}

export const ORGANIZATION_SETTINGS_CACHE_WRITE_SCRIPT = `
  local currentGeneration = redis.call("GET", KEYS[1]) or ""

  if currentGeneration == ARGV[1] then
    redis.call("SET", KEYS[2], ARGV[2], "EX", ARGV[3])
    return 1
  end

  return 0
`;

export async function readOrganizationSettings(
  organizationId: string,
  redisClientProvider: RedisClientProvider = getRedisClient,
): Promise<{
  settings: OrganizationSettingsCacheValue;
  cacheStatus: OrganizationSettingsCacheStatus;
}> {
  const cacheKey = getOrganizationSettingsCacheKey(organizationId);
  const generationKey = getOrganizationSettingsGenerationKey(organizationId);

  const redis = await redisClientProvider();

  let canUseRedis = redis !== null;
  let cacheGeneration = "";

  if (redis) {
    try {
      const cachedValue = await redis.get(cacheKey);

      if (cachedValue !== null) {
        let parsedValue: unknown;

        try {
          parsedValue = JSON.parse(cachedValue);
        } catch {
          parsedValue = null;
        }

        const validation =
          organizationSettingsCacheSchema.safeParse(parsedValue);

        if (
          validation.success &&
          validation.data.organizationId === organizationId
        ) {
          return {
            settings: validation.data,
            cacheStatus: "redis",
          };
        }

        console.warn(
          "Invalid organization settings cache entry. Reloading from PostgreSQL.",
        );
      }

      cacheGeneration = (await redis.get(generationKey)) ?? "";
    } catch (error) {
      console.warn(
        "Failed to read organization settings from Redis. Using PostgreSQL.",
        error,
      );

      canUseRedis = false;
    }
  }

  const databaseSettings = await withOrganizationTransaction(
    organizationId,
    async (tx) => {
      return tx.organizationSettings.findUnique({
        where: {
          organizationId,
        },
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

  const settings: OrganizationSettingsCacheValue = {
    organizationId,
    timeZone: databaseSettings?.timeZone ?? "UTC",
    currencyCode: databaseSettings?.currencyCode ?? null,
    contactEmail: databaseSettings?.contactEmail ?? null,
    contactPhone: databaseSettings?.contactPhone ?? null,
    websiteUrl: databaseSettings?.websiteUrl ?? null,
    updatedAt: databaseSettings?.updatedAt.toISOString() ?? null,
  };

  if (redis && canUseRedis) {
    try {
      const cacheWriteResult = await redis.eval(
        ORGANIZATION_SETTINGS_CACHE_WRITE_SCRIPT,
        {
          keys: [generationKey, cacheKey],
          arguments: [
            cacheGeneration,
            JSON.stringify(settings),
            String(ORGANIZATION_SETTINGS_CACHE_TTL_SECONDS),
          ],
        },
      );

      if (Number(cacheWriteResult) === 1) {
        return {
          settings,
          cacheStatus: "redis",
        };
      }
    } catch (error) {
      console.warn(
        "Failed to cache organization settings. Using PostgreSQL.",
        error,
      );
    }
  }

  return {
    settings,
    cacheStatus: "database-fallback",
  };
}

export async function invalidateOrganizationSettingsCache(
  organizationId: string,
  redisClientProvider: RedisClientProvider = getRedisClient,
): Promise<boolean> {
  const redis = await redisClientProvider();

  if (!redis) {
    return false;
  }

  const cacheKey = getOrganizationSettingsCacheKey(organizationId);
  const generationKey = getOrganizationSettingsGenerationKey(organizationId);

  try {
    await redis.multi().set(generationKey, randomUUID()).del(cacheKey).exec();

    return true;
  } catch (error) {
    console.warn("Failed to invalidate organization settings cache:", error);

    return false;
  }
}
