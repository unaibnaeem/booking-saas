import "server-only";

import { withOrganizationTransaction } from "@/lib/api/organization";
import { pusherServer } from "@/lib/pusher/server";

type AuthorizeBookingNotesPresenceInput = {
  organizationId: string;
  userId: string;
  socketId: string;
  channelName: string;
};

export async function authorizeBookingNotesPresenceChannel({
  organizationId,
  userId,
  socketId,
  channelName,
}: AuthorizeBookingNotesPresenceInput) {
  const channelPrefix = `presence-org-${organizationId}-booking-`;

  if (!channelName.startsWith(channelPrefix)) {
    return { authorized: false as const };
  }

  const bookingId = channelName.slice(channelPrefix.length);

  if (!bookingId) {
    return { authorized: false as const };
  }

  const result = await withOrganizationTransaction(
    organizationId,
    async (tx) => {
      const booking = await tx.booking.findFirst({
        where: {
          id: bookingId,
          organizationId,
        },
        select: {
          id: true,
        },
      });

      if (!booking) {
        return null;
      }

      const user = await tx.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
          name: true,
        },
      });

      if (!user) {
        return null;
      }

      return { user };
    },
  );

  if (!result) {
    return { authorized: false as const };
  }

  const authResponse = pusherServer.authorizeChannel(socketId, channelName, {
    user_id: result.user.id,
    user_info: {
      name: result.user.name || "Team member",
    },
  });

  return {
    authorized: true as const,
    authResponse,
  };
}
