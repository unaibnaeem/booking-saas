import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { withOrganizationTransaction } from "@/lib/api/organization";

import { getBookingPeriodRange } from "@/features/bookings/utils/timezone";

import type { ListBookingsRequest } from "@/features/bookings/server/schemas";

export async function getBookings(
  organizationId: string,
  filters: ListBookingsRequest,
) {
  const { page, limit, scope, period, status, from, to } = filters;

  const now = new Date();

  return withOrganizationTransaction(organizationId, async (tx) => {
    const settings = await tx.organizationSettings.findUnique({
      where: {
        organizationId,
      },
      select: {
        timeZone: true,
      },
    });

    const timeZone = settings?.timeZone ?? "UTC";

    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone,
      }).format(now);
    } catch {
      throw new Error(
        `Invalid timezone configured for organization: ${timeZone}`,
      );
    }

    const lowerBounds: Date[] = [];
    const upperBounds: Date[] = [];

    if (from) {
      lowerBounds.push(new Date(from));
    }

    if (to) {
      upperBounds.push(new Date(to));
    }

    if (period) {
      const range = getBookingPeriodRange(period, timeZone, now);

      lowerBounds.push(range.from);
      upperBounds.push(range.to);
    }

    const conditions: Prisma.BookingWhereInput[] = [];

    if (status) {
      conditions.push({
        status,
      });
    }

    switch (scope) {
      case "upcoming": {
        conditions.push({
          status: {
            not: "CANCELLED",
          },
        });

        lowerBounds.push(now);
        break;
      }

      case "past": {
        conditions.push({
          status: {
            not: "CANCELLED",
          },
        });

        upperBounds.push(now);
        break;
      }

      case "cancelled": {
        conditions.push({
          status: "CANCELLED",
        });
        break;
      }

      case "all": {
        break;
      }
    }

    const latestLowerBound =
      lowerBounds.length > 0
        ? new Date(Math.max(...lowerBounds.map((date) => date.getTime())))
        : undefined;

    const earliestUpperBound =
      upperBounds.length > 0
        ? new Date(Math.min(...upperBounds.map((date) => date.getTime())))
        : undefined;

    const where: Prisma.BookingWhereInput = {
      organizationId,
    };

    if (conditions.length > 0) {
      where.AND = conditions;
    }

    if (latestLowerBound || earliestUpperBound) {
      where.startsAt = {
        ...(latestLowerBound && {
          gte: latestLowerBound,
        }),

        ...(earliestUpperBound && {
          lt: earliestUpperBound,
        }),
      };
    }

    const orderBy: Prisma.BookingOrderByWithRelationInput[] =
      scope === "upcoming"
        ? [{ startsAt: "asc" }, { id: "asc" }]
        : scope === "cancelled"
          ? [{ updatedAt: "desc" }, { id: "desc" }]
          : [{ startsAt: "desc" }, { id: "desc" }];

    const [bookings, total] = await Promise.all([
      tx.booking.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,

        select: {
          id: true,
          status: true,
          startsAt: true,
          endsAt: true,
          serviceName: true,
          serviceDurationMinutes: true,
          priceAmount: true,
          currencyCode: true,
          createdAt: true,
          updatedAt: true,

          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      }),

      tx.booking.count({
        where,
      }),
    ]);

    return {
      bookings,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },

      timeZone,
    };
  });
}

export async function getBooking(organizationId: string, bookingId: string) {
  return withOrganizationTransaction(organizationId, async (tx) => {
    const [booking, settings] = await Promise.all([
      tx.booking.findFirst({
        where: {
          id: bookingId,
          organizationId,
        },
        select: {
          id: true,
          status: true,
          startsAt: true,
          endsAt: true,
          serviceName: true,
          serviceDurationMinutes: true,
          priceAmount: true,
          currencyCode: true,
          createdAt: true,
          updatedAt: true,
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      }),

      tx.organizationSettings.findUnique({
        where: {
          organizationId,
        },
        select: {
          timeZone: true,
        },
      }),
    ]);

    return {
      booking,
      timeZone: settings?.timeZone ?? "UTC",
    };
  });
}
