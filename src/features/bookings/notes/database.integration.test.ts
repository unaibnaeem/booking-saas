import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { withOrganizationTransaction } from "@/lib/api/organization";

import { getBookingNote, saveBookingNote } from "./database";

const applicationUrl = process.env.DATABASE_URL;
const migratorUrl = process.env.INTEGRATION_TEST_MIGRATOR_DATABASE_URL;

if (!applicationUrl || !migratorUrl) {
  throw new Error("Both integration-test database URLs are required.");
}

function assertConnection(value: string, expectedRole: string): void {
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

assertConnection(applicationUrl, "bookwise_app");
assertConnection(migratorUrl, "bookwise_migrator");

// Use the restricted application client for operations under test.
// Use the migrator client only to create and remove isolated fixtures.
const migratorPrisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: migratorUrl,
  }),
});

type TestUser = {
  id: string;
  name: string;
};

type BookingNoteFixture = {
  organizationId: string;
  otherOrganizationId: string;
  bookingId: string;
  owner: TestUser;
  member: TestUser;
};

async function withBookingNoteFixture<T>(
  callback: (fixture: BookingNoteFixture) => Promise<T>,
): Promise<T> {
  const suffix = randomUUID();

  const organizationId = `booking-notes-test-${suffix}`;
  const otherOrganizationId = `booking-notes-other-${suffix}`;

  const owner: TestUser = {
    id: `booking-notes-owner-${suffix}`,
    name: "Integration Test Owner",
  };

  const member: TestUser = {
    id: `booking-notes-member-${suffix}`,
    name: "Integration Test Member",
  };

  const bookingId = `booking-notes-booking-${suffix}`;
  const customerId = `booking-notes-customer-${suffix}`;
  const serviceId = `booking-notes-service-${suffix}`;

  try {
    await migratorPrisma.organization.create({
      data: {
        id: organizationId,
        name: "Booking Notes Integration Test",
        slug: `booking-notes-test-${suffix}`,
        createdAt: new Date(),
      },
    });

    await migratorPrisma.organization.create({
      data: {
        id: otherOrganizationId,
        name: "Other Booking Notes Integration Test",
        slug: `booking-notes-other-${suffix}`,
        createdAt: new Date(),
      },
    });

    await migratorPrisma.user.create({
      data: {
        id: owner.id,
        name: owner.name,
        email: `owner-${suffix}@booking-notes.test`,
      },
    });

    await migratorPrisma.user.create({
      data: {
        id: member.id,
        name: member.name,
        email: `member-${suffix}@booking-notes.test`,
      },
    });

    await migratorPrisma.member.createMany({
      data: [
        {
          id: `booking-notes-owner-membership-${suffix}`,
          organizationId,
          userId: owner.id,
          role: "owner",
          createdAt: new Date(),
        },
        {
          id: `booking-notes-member-membership-${suffix}`,
          organizationId,
          userId: member.id,
          role: "member",
          createdAt: new Date(),
        },
      ],
    });

    await migratorPrisma.service.create({
      data: {
        id: serviceId,
        organizationId,
        name: "Integration Test Service",
        slug: `integration-test-service-${suffix}`,
        durationMinutes: 30,
        priceAmount: 50,
        currencyCode: "USD",
      },
    });

    await migratorPrisma.customer.create({
      data: {
        id: customerId,
        organizationId,
        name: "Integration Test Customer",
      },
    });

    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);

    await migratorPrisma.booking.create({
      data: {
        id: bookingId,
        organizationId,
        customerId,
        serviceId,
        startsAt,
        endsAt,
        serviceName: "Integration Test Service",
        serviceDurationMinutes: 30,
        priceAmount: 50,
        currencyCode: "USD",
      },
    });

    return await callback({
      organizationId,
      otherOrganizationId,
      bookingId,
      owner,
      member,
    });
  } finally {
    // Delete dependent records before their referenced records.
    // The migrator role is used only for fixture cleanup.
    await migratorPrisma.$transaction(async (tx) => {
      await tx.bookingNote.deleteMany({
        where: { organizationId },
      });

      await tx.booking.deleteMany({
        where: { organizationId },
      });

      await tx.customer.deleteMany({
        where: { organizationId },
      });

      await tx.service.deleteMany({
        where: { organizationId },
      });

      await tx.member.deleteMany({
        where: { organizationId },
      });

      await tx.organization.deleteMany({
        where: {
          id: {
            in: [organizationId, otherOrganizationId],
          },
        },
      });

      await tx.user.deleteMany({
        where: {
          id: {
            in: [owner.id, member.id],
          },
        },
      });
    });
  }
}

async function saveNote(
  organizationId: string,
  bookingId: string,
  userId: string,
  content: string,
  expectedVersion: number,
) {
  return withOrganizationTransaction(organizationId, (tx) =>
    saveBookingNote({
      tx,
      organizationId,
      bookingId,
      userId,
      content,
      expectedVersion,
    }),
  );
}

describe("booking notes database integration", () => {
  it("allows only one user to create the initial note concurrently", async () => {
    await withBookingNoteFixture(async (fixture) => {
      const { organizationId, bookingId, owner, member } = fixture;

      const attempts = await Promise.allSettled([
        saveNote(
          organizationId,
          bookingId,
          owner.id,
          "Created by the owner.",
          0,
        ),
        saveNote(
          organizationId,
          bookingId,
          member.id,
          "Created by the member.",
          0,
        ),
      ]);

      const successful = attempts.filter(
        (attempt) => attempt.status === "fulfilled",
      );

      const rejected = attempts.filter(
        (attempt): attempt is PromiseRejectedResult =>
          attempt.status === "rejected",
      );

      assert.equal(successful.length, 1);
      assert.equal(rejected.length, 1);

      assert.equal((rejected[0].reason as { code?: string }).code, "P2002");

      const latest = await withOrganizationTransaction(organizationId, (tx) =>
        getBookingNote(tx, organizationId, bookingId),
      );

      assert.equal(latest.result, "FOUND");

      if (latest.result !== "FOUND") {
        return;
      }

      assert.equal(latest.note?.version, 1);
      assert.ok(
        ["Created by the owner.", "Created by the member."].includes(
          latest.note?.content ?? "",
        ),
      );
    });
  });

  it("allows only one of two competing updates to save the same version", async () => {
    await withBookingNoteFixture(async (fixture) => {
      const { organizationId, bookingId, owner, member } = fixture;

      const initial = await saveNote(
        organizationId,
        bookingId,
        owner.id,
        "Initial notes.",
        0,
      );

      assert.equal(initial.result, "SAVED");

      const attempts = await Promise.all([
        saveNote(
          organizationId,
          bookingId,
          owner.id,
          "Owner's updated notes.",
          1,
        ),
        saveNote(
          organizationId,
          bookingId,
          member.id,
          "Member's updated notes.",
          1,
        ),
      ]);

      assert.equal(
        attempts.filter((attempt) => attempt.result === "SAVED").length,
        1,
      );

      assert.equal(
        attempts.filter((attempt) => attempt.result === "CONFLICT").length,
        1,
      );

      const latest = await withOrganizationTransaction(organizationId, (tx) =>
        getBookingNote(tx, organizationId, bookingId),
      );

      assert.equal(latest.result, "FOUND");

      if (latest.result !== "FOUND") {
        return;
      }

      assert.equal(latest.note?.version, 2);

      assert.ok(
        ["Owner's updated notes.", "Member's updated notes."].includes(
          latest.note?.content ?? "",
        ),
      );
    });
  });

  it("rejects a stale update without changing the latest saved content", async () => {
    await withBookingNoteFixture(async (fixture) => {
      const { organizationId, bookingId, owner, member } = fixture;

      const initial = await saveNote(
        organizationId,
        bookingId,
        owner.id,
        "Initial notes.",
        0,
      );

      assert.equal(initial.result, "SAVED");

      const firstUpdate = await saveNote(
        organizationId,
        bookingId,
        member.id,
        "Latest saved notes.",
        1,
      );

      assert.equal(firstUpdate.result, "SAVED");

      const staleUpdate = await saveNote(
        organizationId,
        bookingId,
        owner.id,
        "This stale content must not be saved.",
        1,
      );

      assert.deepEqual(staleUpdate, {
        result: "CONFLICT",
      });

      const latest = await withOrganizationTransaction(organizationId, (tx) =>
        getBookingNote(tx, organizationId, bookingId),
      );

      assert.equal(latest.result, "FOUND");

      if (latest.result !== "FOUND") {
        return;
      }

      assert.equal(latest.note?.version, 2);
      assert.equal(latest.note?.content, "Latest saved notes.");
      assert.equal(latest.note?.updatedBy?.id, member.id);
      assert.equal(latest.note?.updatedBy?.name, member.name);
    });
  });

  it("does not expose one organization's notes to another organization", async () => {
    await withBookingNoteFixture(async (fixture) => {
      const { organizationId, otherOrganizationId, bookingId, owner } = fixture;

      const saved = await saveNote(
        organizationId,
        bookingId,
        owner.id,
        "Private organization notes.",
        0,
      );

      assert.equal(saved.result, "SAVED");

      const otherOrganizationResult = await withOrganizationTransaction(
        otherOrganizationId,
        async (tx) => {
          const lookup = await getBookingNote(
            tx,
            otherOrganizationId,
            bookingId,
          );

          // Also query by booking ID alone to exercise the database's
          // row-level security policy independently of the organization filter.
          const visibleNotes = await tx.bookingNote.findMany({
            where: {
              bookingId,
            },
            select: {
              bookingId: true,
              content: true,
            },
          });

          return {
            lookup,
            visibleNotes,
          };
        },
      );

      assert.deepEqual(otherOrganizationResult.lookup, {
        result: "NOT_FOUND",
      });

      assert.deepEqual(otherOrganizationResult.visibleNotes, []);
    });
  });

  it("records the user who successfully saved the latest version", async () => {
    await withBookingNoteFixture(async (fixture) => {
      const { organizationId, bookingId, owner, member } = fixture;

      const initial = await saveNote(
        organizationId,
        bookingId,
        owner.id,
        "Owner's initial notes.",
        0,
      );

      assert.equal(initial.result, "SAVED");

      const updated = await saveNote(
        organizationId,
        bookingId,
        member.id,
        "Member's saved notes.",
        1,
      );

      assert.equal(updated.result, "SAVED");

      if (updated.result !== "SAVED") {
        return;
      }

      assert.equal(updated.note.updatedBy?.id, member.id);
      assert.equal(updated.note.updatedBy?.name, member.name);
      assert.equal(updated.note.version, 2);
      assert.equal(updated.note.content, "Member's saved notes.");
    });
  });
});

after(async () => {
  await Promise.all([prisma.$disconnect(), migratorPrisma.$disconnect()]);
});
