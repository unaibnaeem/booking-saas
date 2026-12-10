import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

import {
  authorizeActiveSubscription,
  withOrganizationTransaction,
} from "@/lib/api/organization";
import { jsonApiError } from "@/lib/api/response";
import { pusherServer } from "@/lib/pusher/server";

export const runtime = "nodejs";

const pusherAuthRequestSchema = z.object({
  socketId: z.string().trim().min(1).max(128),
  channelName: z.string().trim().min(1).max(164),
});

export async function POST(request: Request): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid Pusher authorization request.",
    });
  }

  const validationResult = pusherAuthRequestSchema.safeParse({
    socketId: formData.get("socket_id"),
    channelName: formData.get("channel_name"),
  });

  if (!validationResult.success) {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid Pusher authorization parameters.",
    });
  }

  const { socketId, channelName } = validationResult.data;
  const { organizationId, userId } = authorization;

  // Only allow presence channels belonging to the active organization.
  const channelPrefix = `presence-org-${organizationId}-booking-`;

  if (!channelName.startsWith(channelPrefix)) {
    return jsonApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "You are not authorized to access this channel.",
    });
  }

  const bookingId = channelName.slice(channelPrefix.length);

  if (!bookingId) {
    return jsonApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "You are not authorized to access this channel.",
    });
  }

  try {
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
      return jsonApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "You are not authorized to access this channel.",
      });
    }

    // Identity and display name come from the authenticated database user.
    // Never accept a user ID or display name supplied by the browser.
    const authResponse = pusherServer.authorizeChannel(socketId, channelName, {
      user_id: result.user.id,
      user_info: {
        name: result.user.name || "Team member",
      },
    });

    return NextResponse.json(authResponse, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Failed to authorize Pusher channel:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to authorize Pusher channel.",
    });
  }
}

// import "server-only";

// import { NextResponse } from "next/server";
// import { z } from "zod";

// import {
//   authorizeActiveSubscription,
//   withOrganizationTransaction,
// } from "@/lib/api/organization";
// import { jsonApiError } from "@/lib/api/response";
// import { pusherServer } from "@/lib/pusher/server";

// export const runtime = "nodejs";

// const pusherAuthRequestSchema = z.object({
//   socketId: z.string().trim().min(1).max(128),
//   channelName: z.string().trim().min(1).max(164),
// });

// export async function POST(request: Request): Promise<Response> {
//   const authorization = await authorizeActiveSubscription(request.headers);

//   if (!authorization.authorized) {
//     return authorization.response;
//   }

//   let formData: FormData;

//   try {
//     formData = await request.formData();
//   } catch {
//     return jsonApiError({
//       status: 400,
//       code: "VALIDATION_ERROR",
//       message: "Invalid Pusher authorization request.",
//     });
//   }

//   const validationResult = pusherAuthRequestSchema.safeParse({
//     socketId: formData.get("socket_id"),
//     channelName: formData.get("channel_name"),
//   });

//   if (!validationResult.success) {
//     return jsonApiError({
//       status: 400,
//       code: "VALIDATION_ERROR",
//       message: "Invalid Pusher authorization parameters.",
//     });
//   }

//   const { socketId, channelName } = validationResult.data;
//   const { organizationId } = authorization;

//   // Only allow channels belonging to the active organization.
//   const channelPrefix = `private-org-${organizationId}-booking-`;

//   if (!channelName.startsWith(channelPrefix)) {
//     return jsonApiError({
//       status: 403,
//       code: "FORBIDDEN",
//       message: "You are not authorized to access this channel.",
//     });
//   }

//   const bookingId = channelName.slice(channelPrefix.length);

//   if (!bookingId) {
//     return jsonApiError({
//       status: 403,
//       code: "FORBIDDEN",
//       message: "You are not authorized to access this channel.",
//     });
//   }

//   try {
//     const booking = await withOrganizationTransaction(organizationId, (tx) =>
//       tx.booking.findFirst({
//         where: {
//           id: bookingId,
//           organizationId,
//         },
//         select: {
//           id: true,
//         },
//       }),
//     );

//     if (!booking) {
//       return jsonApiError({
//         status: 403,
//         code: "FORBIDDEN",
//         message: "You are not authorized to access this channel.",
//       });
//     }

//     const authResponse = pusherServer.authorizeChannel(socketId, channelName);

//     return NextResponse.json(authResponse, {
//       headers: {
//         "Cache-Control": "no-store",
//       },
//     });
//   } catch (error) {
//     console.error("Failed to authorize Pusher channel:", error);

//     return jsonApiError({
//       status: 500,
//       code: "INTERNAL_ERROR",
//       message: "Unable to authorize Pusher channel.",
//     });
//   }
// }
