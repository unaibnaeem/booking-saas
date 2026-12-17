import "server-only";

type BookingDateFields = {
  startsAt: Date;
  endsAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

type BookingWithPrice = BookingDateFields & {
  priceAmount: {
    toString(): string;
  };
};

export function serializeBookingDates<T extends BookingDateFields>(booking: T) {
  return {
    ...booking,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  };
}

export function serializeBooking<T extends BookingWithPrice>(booking: T) {
  return {
    ...serializeBookingDates(booking),
    priceAmount: booking.priceAmount.toString(),
  };
}
