import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { withOrganizationTransaction } from "@/lib/api/organization";

import { createRequestHash } from "@/lib/api/idempotency";

import {
  completeIdempotencyRecord,
  reserveIdempotencyKey,
} from "@/lib/api/idempotency-db";

import type { CreateBookingRequest } from "@/features/bookings/server/schemas";
import type { UpdateBookingRequest } from "@/features/bookings/server/schemas";

type BookingMutationResponse = {
  status: number;
  body: unknown;
};

function createErrorBody(
  code: "NOT_FOUND" | "CONFLICT" | "IDEMPOTENCY_KEY_REUSED",
  message: string,
): Prisma.InputJsonObject {
  return {
    error: {
      code,
      message,
    },
  };
}

async function saveIdempotentResponse({
  tx,
  organizationId,
  key,
  requestHash,
  status,
  body,
}: {
  tx: Prisma.TransactionClient;
  organizationId: string;
  key: string;
  requestHash: string;
  status: number;
  body: Prisma.InputJsonObject;
}): Promise<BookingMutationResponse> {
  await completeIdempotencyRecord({
    tx,
    organizationId,
    key,
    requestHash,
    responseStatus: status,
    responseBody: body,
  });

  return { status, body };
}

export async function createBooking({
  organizationId,
  idempotencyKey,
  input,
}: {
  organizationId: string;
  idempotencyKey: string;
  input: CreateBookingRequest;
}): Promise<BookingMutationResponse> {
  const requestHash = createRequestHash({
    method: "POST",
    path: "/api/bookings",
    body: input,
  });

  return withOrganizationTransaction(
    organizationId,
    async (tx): Promise<BookingMutationResponse> => {
      const reservation = await reserveIdempotencyKey({
        tx,
        organizationId,
        key: idempotencyKey,
        requestHash,
      });

      if (!reservation.reserved) {
        if (reservation.requestHash !== requestHash) {
          return {
            status: 409,
            body: createErrorBody(
              "IDEMPOTENCY_KEY_REUSED",
              "This Idempotency-Key has already been used with a different request.",
            ),
          };
        }

        if (
          reservation.responseStatus === null ||
          reservation.responseBody === null
        ) {
          return {
            status: 409,
            body: createErrorBody(
              "CONFLICT",
              "An incomplete request exists for this idempotency key. Use a new key.",
            ),
          };
        }

        return {
          status: reservation.responseStatus,
          body: reservation.responseBody,
        };
      }

      const [customer, service] = await Promise.all([
        tx.customer.findFirst({
          where: {
            organizationId,
            id: input.customerId,
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        }),

        tx.service.findFirst({
          where: {
            organizationId,
            id: input.serviceId,
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            durationMinutes: true,
            priceAmount: true,
            currencyCode: true,
          },
        }),
      ]);

      if (!customer || !service) {
        return saveIdempotentResponse({
          tx,
          organizationId,
          key: idempotencyKey,
          requestHash,
          status: 404,
          body: createErrorBody(
            "NOT_FOUND",
            "The requested customer or service was not found.",
          ),
        });
      }

      if (
        !Number.isSafeInteger(service.durationMinutes) ||
        service.durationMinutes <= 0
      ) {
        throw new Error("The service has an invalid duration.");
      }

      const startsAt = new Date(input.startsAt);

      const endsAt = new Date(
        startsAt.getTime() + service.durationMinutes * 60_000,
      );

      const booking = await tx.booking.create({
        data: {
          organizationId,
          customerId: customer.id,
          serviceId: service.id,
          status: "PENDING",
          startsAt,
          endsAt,
          serviceName: service.name,
          serviceDurationMinutes: service.durationMinutes,
          priceAmount: service.priceAmount,
          currencyCode: service.currencyCode,
        },
        select: {
          id: true,
          status: true,
          startsAt: true,
          endsAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      const responseBody: Prisma.InputJsonObject = {
        data: {
          booking: {
            id: booking.id,
            status: booking.status,
            startsAt: booking.startsAt.toISOString(),
            endsAt: booking.endsAt.toISOString(),
            createdAt: booking.createdAt.toISOString(),
            updatedAt: booking.updatedAt.toISOString(),
            customer: {
              id: customer.id,
              name: customer.name,
              email: customer.email,
              phone: customer.phone,
            },
            service: {
              id: service.id,
              name: service.name,
              durationMinutes: service.durationMinutes,
              priceAmount: service.priceAmount.toString(),
              currencyCode: service.currencyCode,
            },
          },
        },
      };

      return saveIdempotentResponse({
        tx,
        organizationId,
        key: idempotencyKey,
        requestHash,
        status: 201,
        body: responseBody,
      });
    },
  );
}

export async function updateBooking(
  organizationId: string,
  bookingId: string,
  input: UpdateBookingRequest,
) {
  return withOrganizationTransaction(organizationId, async (tx) => {
    const existingBooking = await tx.booking.findFirst({
      where: {
        id: bookingId,
        organizationId,
      },
      select: {
        id: true,
        serviceDurationMinutes: true,
      },
    });

    if (!existingBooking) {
      return null;
    }

    if (input.customerId !== undefined) {
      const customer = await tx.customer.findFirst({
        where: {
          id: input.customerId,
          organizationId,
          isActive: true,
        },
        select: {
          id: true,
        },
      });

      if (!customer) {
        return null;
      }
    }

    const startsAt =
      input.startsAt !== undefined ? new Date(input.startsAt) : undefined;

    const endsAt =
      startsAt !== undefined
        ? new Date(
            startsAt.getTime() +
              existingBooking.serviceDurationMinutes * 60_000,
          )
        : undefined;

    const updateResult = await tx.booking.updateMany({
      where: {
        id: bookingId,
        organizationId,
      },
      data: {
        ...(input.customerId !== undefined && {
          customerId: input.customerId,
        }),
        ...(startsAt !== undefined && {
          startsAt,
          endsAt,
        }),
        ...(input.status !== undefined && {
          status: input.status,
        }),
      },
    });

    if (updateResult.count !== 1) {
      return null;
    }

    return tx.booking.findFirst({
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
    });
  });
}

export async function cancelBooking(organizationId: string, bookingId: string) {
  return withOrganizationTransaction(organizationId, async (tx) => {
    const existingBooking = await tx.booking.findFirst({
      where: {
        id: bookingId,
        organizationId,
      },
      select: {
        status: true,
      },
    });

    if (!existingBooking) {
      return { result: "NOT_FOUND" as const };
    }

    if (existingBooking.status === "CANCELLED") {
      return { result: "CANCELLED" as const };
    }

    if (
      existingBooking.status === "COMPLETED" ||
      existingBooking.status === "NO_SHOW"
    ) {
      return { result: "CONFLICT" as const };
    }

    const updateResult = await tx.booking.updateMany({
      where: {
        id: bookingId,
        organizationId,
        status: {
          in: ["PENDING", "CONFIRMED"],
        },
      },
      data: {
        status: "CANCELLED",
      },
    });

    if (updateResult.count === 1) {
      return { result: "CANCELLED" as const };
    }

    const latestBooking = await tx.booking.findFirst({
      where: {
        id: bookingId,
        organizationId,
      },
      select: {
        status: true,
      },
    });

    if (!latestBooking) {
      return { result: "NOT_FOUND" as const };
    }

    if (latestBooking.status === "CANCELLED") {
      return { result: "CANCELLED" as const };
    }

    return { result: "CONFLICT" as const };
  });
}
