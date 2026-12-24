import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

// ============================================================
// CONFIGURATION
// ============================================================

const EXPECTED_DATABASE = "bookwise_migration_test";
const EXPECTED_HOST = "127.0.0.1";
const EXPECTED_PORT = "5433";
const EXPECTED_USER = "bookwise_migrator";

const CUSTOMERS_PER_ORGANIZATION = 500;
const BOOKINGS_PER_ORGANIZATION = 50_000;
const BATCH_SIZE = 1_000;

const DAY_MS = 24 * 60 * 60 * 1_000;

// Fixed anchor keeps generated records deterministic.
const ANCHOR_DATE = new Date("2026-12-19T00:00:00.000Z");

type BookingStatus =
  "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

type ServiceDefinition = {
  name: string;
  durationMinutes: number;
  priceAmount: string;
};

type TenantConfig = {
  id: string;
  name: string;
  key: string;
  services: ServiceDefinition[];
};

const tenants: TenantConfig[] = [
  {
    id: "seed-harbor-dental",
    name: "Harbor Dental Studio",
    key: "harbor",
    services: [
      {
        name: "Performance Dental Consultation",
        durationMinutes: 30,
        priceAmount: "2500.00",
      },
      {
        name: "Performance Dental Cleaning",
        durationMinutes: 45,
        priceAmount: "5500.00",
      },
      {
        name: "Performance Dental Whitening",
        durationMinutes: 60,
        priceAmount: "9000.00",
      },
      {
        name: "Performance Emergency Assessment",
        durationMinutes: 30,
        priceAmount: "3500.00",
      },
    ],
  },
  {
    id: "seed-northstar-wellness",
    name: "Northstar Wellness Center",
    key: "northstar",
    services: [
      {
        name: "Performance Massage Therapy",
        durationMinutes: 60,
        priceAmount: "7500.00",
      },
      {
        name: "Performance Physiotherapy",
        durationMinutes: 45,
        priceAmount: "6000.00",
      },
      {
        name: "Performance Recovery Session",
        durationMinutes: 90,
        priceAmount: "10000.00",
      },
      {
        name: "Performance Wellness Consultation",
        durationMinutes: 30,
        priceAmount: "3000.00",
      },
    ],
  },
];

// ============================================================
// DATABASE SAFETY
// ============================================================

function getSafeDatabaseUrl(): string {
  const connectionString = process.env.SEED_DATABASE_URL;

  if (!connectionString) {
    throw new Error("SEED_DATABASE_URL is required.");
  }

  const url = new URL(connectionString);

  if (
    url.protocol !== "postgresql:" ||
    url.hostname !== EXPECTED_HOST ||
    url.port !== EXPECTED_PORT ||
    url.pathname !== `/${EXPECTED_DATABASE}` ||
    decodeURIComponent(url.username) !== EXPECTED_USER
  ) {
    throw new Error(
      `Unsafe database connection. Expected ${EXPECTED_USER}@${EXPECTED_HOST}:${EXPECTED_PORT}/${EXPECTED_DATABASE}.`,
    );
  }

  return connectionString;
}

const databaseUrl = getSafeDatabaseUrl();

const adapter = new PrismaPg({
  connectionString: databaseUrl,
});

const prisma = new PrismaClient({
  adapter,
});

// ============================================================
// DETERMINISTIC DATA GENERATION
// ============================================================

function padded(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function customerId(tenant: TenantConfig, index: number): string {
  return `perf-${tenant.key}-customer-${padded(index + 1, 4)}`;
}

function serviceId(tenant: TenantConfig, index: number): string {
  return `perf-${tenant.key}-service-${padded(index + 1, 2)}`;
}

function bookingId(tenant: TenantConfig, index: number): string {
  return `perf-${tenant.key}-booking-${padded(index + 1, 6)}`;
}

function getBookingStatus(daysOffset: number, index: number): BookingStatus {
  const roll = (index * 13) % 100;

  if (daysOffset < 0) {
    if (roll < 50) return "COMPLETED";
    if (roll < 70) return "CANCELLED";
    if (roll < 85) return "NO_SHOW";
    if (roll < 95) return "CONFIRMED";

    return "PENDING";
  }

  if (roll < 5) return "CANCELLED";
  if (roll < 65) return "CONFIRMED";

  return "PENDING";
}

function buildBooking(tenant: TenantConfig, index: number) {
  const customerIndex = (index * 97 + 13) % CUSTOMERS_PER_ORGANIZATION;
  const serviceIndex = (index * 3 + 1) % tenant.services.length;

  const service = tenant.services[serviceIndex];

  if (!service) {
    throw new Error(`Missing service for ${tenant.name}.`);
  }

  // Spread bookings across 365 past days and 180 future days.
  const daysOffset = ((index * 37) % 546) - 365;

  const hour = 8 + ((index * 7) % 10);
  const minute = ((index * 13) % 4) * 15;

  const startsAt = new Date(
    ANCHOR_DATE.getTime() +
      daysOffset * DAY_MS +
      hour * 60 * 60 * 1_000 +
      minute * 60 * 1_000,
  );

  const endsAt = new Date(
    startsAt.getTime() + service.durationMinutes * 60 * 1_000,
  );

  const createdAt = new Date(startsAt.getTime() - (7 + (index % 14)) * DAY_MS);

  const updatedAt = new Date(createdAt.getTime() + (index % 7) * DAY_MS);

  return {
    id: bookingId(tenant, index),
    organizationId: tenant.id,
    customerId: customerId(tenant, customerIndex),
    serviceId: serviceId(tenant, serviceIndex),

    status: getBookingStatus(daysOffset, index),

    startsAt,
    endsAt,

    serviceName: service.name,
    serviceDurationMinutes: service.durationMinutes,
    priceAmount: service.priceAmount,
    currencyCode: "PKR",

    createdAt,
    updatedAt,
  };
}

// ============================================================
// ORGANIZATION VALIDATION
// ============================================================

async function validateOrganizations(): Promise<void> {
  const organizations = await prisma.organization.findMany({
    where: {
      id: {
        in: tenants.map((tenant) => tenant.id),
      },
    },
    select: {
      id: true,
      name: true,
    },
  });

  for (const tenant of tenants) {
    const organization = organizations.find((item) => item.id === tenant.id);

    if (!organization) {
      throw new Error(`Required organization not found: ${tenant.id}`);
    }

    if (organization.name !== tenant.name) {
      throw new Error(`Organization name mismatch for ${tenant.id}.`);
    }
  }

  console.log("Organization validation passed.");
}

// ============================================================
// CUSTOMERS
// ============================================================

async function seedCustomers(tenant: TenantConfig): Promise<void> {
  const createdAt = new Date(ANCHOR_DATE.getTime() - 600 * DAY_MS);

  const customers = Array.from(
    { length: CUSTOMERS_PER_ORGANIZATION },
    (_, index) => ({
      id: customerId(tenant, index),
      organizationId: tenant.id,

      name: `Performance Customer ${padded(index + 1, 4)}`,
      email: `customer-${padded(index + 1, 4)}@${tenant.key}.performance.test`,

      phone: null,
      isActive: true,

      createdAt,
      updatedAt: createdAt,
    }),
  );

  const result = await prisma.customer.createMany({
    data: customers,
    skipDuplicates: true,
  });

  const actualCount = await prisma.customer.count({
    where: {
      organizationId: tenant.id,
      id: {
        in: customers.map((customer) => customer.id),
      },
    },
  });

  if (actualCount !== CUSTOMERS_PER_ORGANIZATION) {
    throw new Error(
      `Customer verification failed for ${tenant.name}: expected ${CUSTOMERS_PER_ORGANIZATION}, found ${actualCount}.`,
    );
  }

  console.log(
    `${tenant.name}: ${actualCount} performance customers verified (${result.count} newly inserted).`,
  );
}

// ============================================================
// SERVICES
// ============================================================

async function seedServices(tenant: TenantConfig): Promise<void> {
  const createdAt = new Date(ANCHOR_DATE.getTime() - 600 * DAY_MS);

  const services = tenant.services.map((service, index) => ({
    id: serviceId(tenant, index),
    organizationId: tenant.id,

    name: service.name,
    slug: `performance-${tenant.key}-service-${padded(index + 1, 2)}`,

    description: "Synthetic service created for Bookwise performance testing.",

    durationMinutes: service.durationMinutes,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,

    priceAmount: service.priceAmount,
    currencyCode: "PKR",

    isActive: true,

    createdAt,
    updatedAt: createdAt,
  }));

  const result = await prisma.service.createMany({
    data: services,
    skipDuplicates: true,
  });

  const actualCount = await prisma.service.count({
    where: {
      organizationId: tenant.id,
      id: {
        in: services.map((service) => service.id),
      },
    },
  });

  if (actualCount !== tenant.services.length) {
    throw new Error(
      `Service verification failed for ${tenant.name}: expected ${tenant.services.length}, found ${actualCount}.`,
    );
  }

  console.log(
    `${tenant.name}: ${actualCount} performance services verified (${result.count} newly inserted).`,
  );
}

// ============================================================
// BOOKINGS
// ============================================================

async function seedBookings(tenant: TenantConfig): Promise<void> {
  const prefix = `perf-${tenant.key}-booking-`;

  const existingCount = await prisma.booking.count({
    where: {
      organizationId: tenant.id,
      id: {
        startsWith: prefix,
      },
    },
  });

  if (existingCount > BOOKINGS_PER_ORGANIZATION) {
    throw new Error(
      `Unexpected number of existing performance bookings for ${tenant.name}: ${existingCount}.`,
    );
  }

  console.log(
    `${tenant.name}: ${existingCount} existing performance bookings. Starting batch insertion...`,
  );

  let insertedCount = 0;
  let batchNumber = 0;

  for (let start = 0; start < BOOKINGS_PER_ORGANIZATION; start += BATCH_SIZE) {
    const end = Math.min(start + BATCH_SIZE, BOOKINGS_PER_ORGANIZATION);

    const batch = Array.from({ length: end - start }, (_, offset) =>
      buildBooking(tenant, start + offset),
    );

    const result = await prisma.booking.createMany({
      data: batch,
      skipDuplicates: true,
    });

    insertedCount += result.count;
    batchNumber++;

    if (batchNumber % 10 === 0 || end === BOOKINGS_PER_ORGANIZATION) {
      console.log(
        `${tenant.name}: processed ${end}/${BOOKINGS_PER_ORGANIZATION} bookings.`,
      );
    }
  }

  const finalCount = await prisma.booking.count({
    where: {
      organizationId: tenant.id,
      id: {
        startsWith: prefix,
      },
    },
  });

  if (finalCount !== BOOKINGS_PER_ORGANIZATION) {
    throw new Error(
      `Booking verification failed for ${tenant.name}: expected ${BOOKINGS_PER_ORGANIZATION}, found ${finalCount}.`,
    );
  }

  console.log(
    `${tenant.name}: ${finalCount} performance bookings verified (${insertedCount} newly inserted).`,
  );
}

// ============================================================
// FINAL VERIFICATION
// ============================================================

async function verifyFinalDataset(): Promise<void> {
  for (const tenant of tenants) {
    const [customers, services, bookings, statuses] = await Promise.all([
      prisma.customer.count({
        where: {
          organizationId: tenant.id,
          id: {
            startsWith: `perf-${tenant.key}-customer-`,
          },
        },
      }),

      prisma.service.count({
        where: {
          organizationId: tenant.id,
          id: {
            startsWith: `perf-${tenant.key}-service-`,
          },
        },
      }),

      prisma.booking.count({
        where: {
          organizationId: tenant.id,
          id: {
            startsWith: `perf-${tenant.key}-booking-`,
          },
        },
      }),

      prisma.booking.groupBy({
        by: ["status"],
        where: {
          organizationId: tenant.id,
          id: {
            startsWith: `perf-${tenant.key}-booking-`,
          },
        },
        _count: {
          id: true,
        },
      }),
    ]);

    if (
      customers !== CUSTOMERS_PER_ORGANIZATION ||
      services !== tenant.services.length ||
      bookings !== BOOKINGS_PER_ORGANIZATION
    ) {
      throw new Error(`Final dataset verification failed for ${tenant.name}.`);
    }

    console.log(`\n${tenant.name} final dataset:`);
    console.log(`Customers: ${customers}`);
    console.log(`Services: ${services}`);
    console.log(`Bookings: ${bookings}`);
    console.log("Booking status distribution:");

    for (const status of statuses) {
      console.log(`  ${status.status}: ${status._count.id}`);
    }
  }

  const totalBookings = await prisma.booking.count();

  console.log("\n========================================");
  console.log("PERFORMANCE DATASET CREATED SUCCESSFULLY");
  console.log("========================================");
  console.log(
    `Performance bookings: ${BOOKINGS_PER_ORGANIZATION * tenants.length}`,
  );
  console.log(`All database bookings: ${totalBookings}`);
}

// ============================================================
// MAIN
// ============================================================

async function main(): Promise<void> {
  console.log("Bookwise 100k performance seeding started.");
  console.log(`Target database: ${EXPECTED_DATABASE}`);
  console.log(`Organizations: ${tenants.length}`);
  console.log(`Bookings per organization: ${BOOKINGS_PER_ORGANIZATION}`);
  console.log(`Batch size: ${BATCH_SIZE}`);
  console.log(`Anchor date: ${ANCHOR_DATE.toISOString()}`);

  await validateOrganizations();

  for (const tenant of tenants) {
    console.log(`\nProcessing ${tenant.name}...`);

    await seedCustomers(tenant);
    await seedServices(tenant);
    await seedBookings(tenant);
  }

  await verifyFinalDataset();
}

main()
  .catch((error: unknown) => {
    console.error("\nPerformance seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
