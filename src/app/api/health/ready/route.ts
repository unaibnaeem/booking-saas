import { NextResponse } from "next/server";

import { env } from "@/env";
import { prisma } from "@/lib/prisma";
import { getRedisClient } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [databaseResult, redisResult] = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    env.REDIS_URL ? getRedisClient() : Promise.resolve(null),
  ]);

  const databaseAvailable = databaseResult.status === "fulfilled";

  const redisStatus = !env.REDIS_URL
    ? "not_configured"
    : redisResult.status === "fulfilled" && redisResult.value?.isReady
      ? "available"
      : "unavailable";

  return NextResponse.json(
    {
      status: databaseAvailable ? "ok" : "unavailable",

      checks: {
        database: databaseAvailable ? "available" : "unavailable",
        redis: redisStatus,
      },
    },
    {
      status: databaseAvailable ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
