import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { getRedisClient } from "@/lib/redis";
import { withOrganizationTransaction } from "@/lib/api/organization";

import {
  invalidateOrganizationSettingsCache,
  ORGANIZATION_SETTINGS_CACHE_WRITE_SCRIPT,
  readOrganizationSettings,
} from "./organization-settings-cache";

const applicationUrl = process.env.DATABASE_URL;
const migratorUrl = process.env.INTEGRATION_TEST_MIGRATOR_DATABASE_URL;
const redisUrl = process.env.REDIS_URL;

if (!applicationUrl || !migratorUrl || !redisUrl) {
  throw new Error("Integration-test database URLs and REDIS_URL are required.");
}

function assertDatabaseConnection(value: string, expectedRole: string): void {
  const url = new URL(value);

  if (
    url.protocol !== "postgresql:" ||
    url.hostname !== "127.0.0.1" ||
    url.port !== "5433" ||
    url.pathname !== "/bookwise_integration_test" ||
    decodeURIComponent(url.username) !== expectedRole
  ) {
    throw new Error(
      `Integration tests require bookwise_integration_test on localhost as ${expectedRole}.`,
    );
  }
}

function assertRedisConnection(value: string): void {
  const url = new URL(value);

  if (
    url.protocol !== "redis:" ||
    url.hostname !== "127.0.0.1" ||
    url.port !== "6379"
  ) {
    throw new Error(
      "Organization settings integration tests require local Redis on 127.0.0.1:6379.",
    );
  }
}

assertDatabaseConnection(applicationUrl, "bookwise_app");
assertDatabaseConnection(migratorUrl, "bookwise_migrator");
assertRedisConnection(redisUrl);

const migratorPrisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: migratorUrl,
  }),
});

type SettingsFixture = {
  organizationId: string;
  otherOrganizationId: string;
};

type TestRedisClient = NonNullable<Awaited<ReturnType<typeof getRedisClient>>>;

function getSettingsCacheKey(organizationId: string): string {
  const environment = process.env.NODE_ENV ?? "development";

  return `bookwise:${environment}:org:${organizationId}:settings:v1`;
}

function getSettingsGenerationKey(organizationId: string): string {
  return `${getSettingsCacheKey(organizationId)}:generation`;
}

async function createOrganizationSettingsFixture(
  organizationId: string,
  name: string,
): Promise<void> {
  await migratorPrisma.organization.create({
    data: {
      id: organizationId,
      name,
      slug: organizationId,
      createdAt: new Date(),
    },
  });

  await migratorPrisma.organizationSettings.create({
    data: {
      organizationId,
      timeZone: "Asia/Karachi",
      currencyCode: "PKR",
      contactEmail: `${organizationId}@settings-test.test`,
      contactPhone: "+923001234567",
      websiteUrl: `https://${organizationId}.example.test`,
    },
  });
}

async function withSettingsFixture<T>(
  callback: (fixture: SettingsFixture) => Promise<T>,
): Promise<T> {
  const suffix = randomUUID();

  const organizationId = `settings-test-${suffix}`;
  const otherOrganizationId = `settings-other-${suffix}`;

  const organizationIds = [organizationId, otherOrganizationId];

  try {
    await createOrganizationSettingsFixture(
      organizationId,
      "Organization Settings Integration Test",
    );

    await createOrganizationSettingsFixture(
      otherOrganizationId,
      "Other Organization Settings Integration Test",
    );

    return await callback({
      organizationId,
      otherOrganizationId,
    });
  } finally {
    try {
      const redis = await getRedisClient();

      if (redis) {
        const cacheKeys = organizationIds.flatMap((id) => [
          getSettingsCacheKey(id),
          getSettingsGenerationKey(id),
        ]);

        await redis.del(cacheKeys);
      }
    } catch (error) {
      console.warn("Failed to clean organization settings test cache:", error);
    }

    await migratorPrisma.$transaction(async (tx) => {
      await tx.organizationSettings.deleteMany({
        where: {
          organizationId: {
            in: organizationIds,
          },
        },
      });

      await tx.organization.deleteMany({
        where: {
          id: {
            in: organizationIds,
          },
        },
      });
    });
  }
}

describe("organization settings cache integration", () => {
  it("populates the cache on a miss and serves cached values on a hit", async () => {
    await withSettingsFixture(async ({ organizationId }) => {
      const redis = await getRedisClient();

      assert.ok(redis, "Redis must be available for integration tests.");

      const cacheKey = getSettingsCacheKey(organizationId);

      const firstRead = await readOrganizationSettings(organizationId);

      assert.equal(firstRead.cacheStatus, "redis");

      assert.equal(
        firstRead.settings.websiteUrl,
        `https://${organizationId}.example.test`,
      );

      const cachedValue = await redis.get(cacheKey);

      assert.ok(cachedValue);

      const parsedCache: unknown = JSON.parse(cachedValue);

      assert.equal(
        (parsedCache as { organizationId: string }).organizationId,
        organizationId,
      );

      await migratorPrisma.organizationSettings.update({
        where: {
          organizationId,
        },
        data: {
          websiteUrl: "https://database-updated.example.test",
        },
      });

      const secondRead = await readOrganizationSettings(organizationId);

      assert.equal(secondRead.cacheStatus, "redis");

      assert.equal(
        secondRead.settings.websiteUrl,
        `https://${organizationId}.example.test`,
      );

      const ttl = await redis.ttl(cacheKey);

      assert.ok(ttl > 0 && ttl <= 300);
    });
  });

  it("invalidates the cache and returns the latest database settings", async () => {
    await withSettingsFixture(async ({ organizationId }) => {
      const redis = await getRedisClient();

      assert.ok(redis, "Redis must be available for integration tests.");

      const cacheKey = getSettingsCacheKey(organizationId);

      await readOrganizationSettings(organizationId);

      assert.ok(await redis.get(cacheKey));

      await migratorPrisma.organizationSettings.update({
        where: {
          organizationId,
        },
        data: {
          websiteUrl: "https://latest.example.test",
        },
      });

      const invalidated =
        await invalidateOrganizationSettingsCache(organizationId);

      assert.equal(invalidated, true);
      assert.equal(await redis.get(cacheKey), null);

      const refreshed = await readOrganizationSettings(organizationId);

      assert.equal(refreshed.cacheStatus, "redis");

      assert.equal(
        refreshed.settings.websiteUrl,
        "https://latest.example.test",
      );

      assert.ok(await redis.get(cacheKey));
    });
  });

  it("keeps settings caches isolated between organizations", async () => {
    await withSettingsFixture(
      async ({ organizationId, otherOrganizationId }) => {
        const redis = await getRedisClient();

        assert.ok(redis, "Redis must be available for integration tests.");

        const first = await readOrganizationSettings(organizationId);
        const second = await readOrganizationSettings(otherOrganizationId);

        assert.equal(first.settings.organizationId, organizationId);
        assert.equal(second.settings.organizationId, otherOrganizationId);

        assert.equal(
          first.settings.websiteUrl,
          `https://${organizationId}.example.test`,
        );

        assert.equal(
          second.settings.websiteUrl,
          `https://${otherOrganizationId}.example.test`,
        );

        const firstCached = await redis.get(
          getSettingsCacheKey(organizationId),
        );

        const secondCached = await redis.get(
          getSettingsCacheKey(otherOrganizationId),
        );

        assert.ok(firstCached);
        assert.ok(secondCached);

        assert.equal(JSON.parse(firstCached).organizationId, organizationId);

        assert.equal(
          JSON.parse(secondCached).organizationId,
          otherOrganizationId,
        );
      },
    );
  });

  it("rejects an outdated cache write after a newer generation is created", async () => {
    await withSettingsFixture(async ({ organizationId }) => {
      const redis = await getRedisClient();

      assert.ok(redis, "Redis must be available for integration tests.");

      const cacheKey = getSettingsCacheKey(organizationId);
      const generationKey = getSettingsGenerationKey(organizationId);

      await redis.set(generationKey, "new-generation");
      await redis.del(cacheKey);

      const staleSettings = {
        organizationId,
        timeZone: "UTC",
        currencyCode: "USD",
        contactEmail: null,
        contactPhone: null,
        websiteUrl: "https://stale.example.test",
        updatedAt: new Date().toISOString(),
      };

      const result = await redis.eval(
        ORGANIZATION_SETTINGS_CACHE_WRITE_SCRIPT,
        {
          keys: [generationKey, cacheKey],
          arguments: ["old-generation", JSON.stringify(staleSettings), "300"],
        },
      );

      assert.equal(Number(result), 0);
      assert.equal(await redis.get(cacheKey), null);
    });
  });

  it("falls back to PostgreSQL when no Redis client is available", async () => {
    await withSettingsFixture(async ({ organizationId }) => {
      const result = await readOrganizationSettings(
        organizationId,
        async () => null,
      );

      assert.equal(result.cacheStatus, "database-fallback");

      assert.equal(
        result.settings.websiteUrl,
        `https://${organizationId}.example.test`,
      );

      const invalidated = await invalidateOrganizationSettingsCache(
        organizationId,
        async () => null,
      );

      assert.equal(invalidated, false);
    });
  });

  it("falls back to PostgreSQL when Redis GET fails", async () => {
    await withSettingsFixture(async ({ organizationId }) => {
      const failingRedis = {
        get: async () => {
          throw new Error("Simulated Redis GET failure.");
        },
      } as unknown as TestRedisClient;

      const result = await readOrganizationSettings(
        organizationId,
        async () => failingRedis,
      );

      assert.equal(result.cacheStatus, "database-fallback");

      assert.equal(
        result.settings.websiteUrl,
        `https://${organizationId}.example.test`,
      );
    });
  });

  it("falls back to PostgreSQL when Redis cache writes fail", async () => {
    await withSettingsFixture(async ({ organizationId }) => {
      const failingRedis = {
        get: async () => null,
        eval: async () => {
          throw new Error("Simulated Redis cache write failure.");
        },
      } as unknown as TestRedisClient;

      const result = await readOrganizationSettings(
        organizationId,
        async () => failingRedis,
      );

      assert.equal(result.cacheStatus, "database-fallback");

      assert.equal(result.settings.organizationId, organizationId);
    });
  });

  it("reports failed invalidation without affecting database availability", async () => {
    await withSettingsFixture(async ({ organizationId }) => {
      const failingRedis = {
        multi: () => {
          throw new Error("Simulated Redis invalidation failure.");
        },
      } as unknown as TestRedisClient;

      const invalidated = await invalidateOrganizationSettingsCache(
        organizationId,
        async () => failingRedis,
      );

      assert.equal(invalidated, false);

      const result = await withOrganizationTransaction(organizationId, (tx) =>
        tx.organizationSettings.findUnique({
          where: {
            organizationId,
          },
          select: {
            websiteUrl: true,
          },
        }),
      );

      assert.equal(
        result?.websiteUrl,
        `https://${organizationId}.example.test`,
      );
    });
  });
});

after(async () => {
  const redis = await getRedisClient();

  await Promise.all([
    prisma.$disconnect(),
    migratorPrisma.$disconnect(),
    redis ? redis.quit() : Promise.resolve(),
  ]);
});
