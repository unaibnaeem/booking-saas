import "server-only";

import { createClient } from "redis";

import { env } from "../env";

type RedisClient = ReturnType<typeof createRedisClient>;

type RedisGlobal = typeof globalThis & {
  bookwiseRedisClient?: RedisClient;
  bookwiseRedisConnection?: Promise<RedisClient | null>;
};

const globalForRedis = globalThis as RedisGlobal;

function createRedisClient() {
  const client = createClient({
    url: env.REDIS_URL,
    socket: {
      connectTimeout: 1000,
      reconnectStrategy: false,
    },
  });

  client.on("error", (error) => {
    console.error("Redis client error:", error);
  });

  client.on("terminated", (error) => {
    console.warn(
      "Redis connection terminated. Database fallback will be used.",
      error,
    );

    if (globalForRedis.bookwiseRedisClient === client) {
      globalForRedis.bookwiseRedisClient = undefined;
    }

    queueMicrotask(() => {
      client.destroy();
    });
  });

  return client;
}

export async function getRedisClient(): Promise<RedisClient | null> {
  if (!env.REDIS_URL) {
    return null;
  }

  const existingClient = globalForRedis.bookwiseRedisClient;

  if (existingClient?.isReady) {
    return existingClient;
  }

  if (globalForRedis.bookwiseRedisConnection) {
    return globalForRedis.bookwiseRedisConnection;
  }

  const client =
    existingClient && existingClient.isOpen
      ? existingClient
      : createRedisClient();

  if (client.isOpen) {
    return null;
  }

  globalForRedis.bookwiseRedisClient = client;

  const connection = client
    .connect()
    .then(() => {
      return client.isReady ? client : null;
    })
    .catch((error: unknown) => {
      console.warn(
        "Unable to connect to Redis. Database fallback will be used.",
        error,
      );

      if (globalForRedis.bookwiseRedisClient === client) {
        globalForRedis.bookwiseRedisClient = undefined;
      }

      client.destroy();

      return null;
    })
    .finally(() => {
      if (globalForRedis.bookwiseRedisConnection === connection) {
        globalForRedis.bookwiseRedisConnection = undefined;
      }
    });

  globalForRedis.bookwiseRedisConnection = connection;

  return connection;
}
