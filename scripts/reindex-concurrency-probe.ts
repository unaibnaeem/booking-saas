import "dotenv/config";

import { Pool } from "pg";

const connectionString = process.env.SEED_DATABASE_URL;

if (!connectionString) {
  throw new Error("SEED_DATABASE_URL is required.");
}

const databaseUrl = new URL(connectionString);

if (
  databaseUrl.protocol !== "postgresql:" ||
  databaseUrl.hostname !== "127.0.0.1" ||
  databaseUrl.port !== "5433" ||
  databaseUrl.pathname !== "/bookwise_migration_test" ||
  decodeURIComponent(databaseUrl.username) !== "bookwise_migrator"
) {
  throw new Error(
    "Unsafe database target. Only bookwise_migration_test is allowed.",
  );
}

const pool = new Pool({
  connectionString,
  max: 1,
  connectionTimeoutMillis: 5000,
  statement_timeout: 10000,
  application_name: "bookwise-reindex-concurrency-probe",
});

const durationMs = 90_000;

const organizationId = "seed-harbor-dental";
const bookingId = "perf-harbor-booking-000001";

async function main() {
  const startedAt = Date.now();
  const endAt = startedAt + durationMs;

  let readCount = 0;
  let writeCount = 0;
  let errorCount = 0;

  console.log("Starting concurrent database workload.");
  console.log("Database: bookwise_migration_test");
  console.log("Organization: Harbor Dental Studio");
  console.log("Duration: 90 seconds.");
  console.log("Write operations are rolled back to preserve test data.");

  while (Date.now() < endAt) {
    const client = await pool.connect();
    let transactionOpen = false;

    try {
      await client.query("BEGIN");
      transactionOpen = true;

      // Exercise the existing tenant/date booking index.
      await client.query(
        `
        SELECT id
        FROM public.booking
        WHERE organization_id = $1
          AND starts_at >= NOW() - INTERVAL '30 days'
        ORDER BY starts_at DESC
        LIMIT 25
        `,
        [organizationId],
      );

      readCount++;

      // Execute a real UPDATE, then roll it back.
      // This verifies write availability without changing
      // the persistent performance dataset.
      const result = await client.query(
        `
        UPDATE public.booking
        SET updated_at = updated_at + INTERVAL '1 microsecond'
        WHERE organization_id = $1
          AND id = $2
        `,
        [organizationId, bookingId],
      );

      if (result.rowCount !== 1) {
        throw new Error("Expected performance-test booking was not found.");
      }

      writeCount++;

      await client.query("ROLLBACK");
      transactionOpen = false;
    } catch (error) {
      errorCount++;

      if (transactionOpen) {
        await client.query("ROLLBACK").catch(() => undefined);
        transactionOpen = false;
      }

      console.error("Database operation failed:", error);
    } finally {
      client.release();
    }

    if ((readCount + writeCount) % 200 === 0) {
      console.log(
        `Reads: ${readCount}, writes: ${writeCount}, errors: ${errorCount}`,
      );
    }
  }

  console.log("\nConcurrency test completed.");
  console.log(`Successful reads: ${readCount}`);
  console.log(`Successful writes: ${writeCount}`);
  console.log(`Errors: ${errorCount}`);
  console.log(
    `Elapsed: ${((Date.now() - startedAt) / 1000).toFixed(2)} seconds`,
  );

  if (errorCount > 0 || readCount === 0 || writeCount === 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    console.error("Concurrency probe failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
