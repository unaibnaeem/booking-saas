import "server-only";

import { z } from "zod";

import {
  authorizeActiveSubscription,
  withOrganizationTransaction,
} from "@/lib/api/organization";

import {
  jsonApiData,
  jsonApiError,
  jsonValidationError,
} from "@/lib/api/response";

import { pusherServer } from "@/lib/pusher/server";

import {
  getBookingNotesChannelName,
  publishBookingNoteUpdated,
} from "@/features/bookings/notes/collaboration";
import {
  getBookingNote,
  saveBookingNote,
} from "@/features/bookings/notes/database";

export const runtime = "nodejs";

type NotesRouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const saveBookingNoteSchema = z
  .object({
    content: z.string().max(20_000),
    expectedVersion: z.number().int().min(0).max(2_147_483_646),
  })
  .strict();

function isPrismaUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// GET /api/bookings/[id]/notes
// RETRIEVE SHARED BOOKING NOTES

export async function GET(
  request: Request,
  { params }: NotesRouteContext,
): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId } = authorization;
  const { id } = await params;

  try {
    const result = await withOrganizationTransaction(organizationId, (tx) =>
      getBookingNote(tx, organizationId, id),
    );

    if (result.result === "NOT_FOUND") {
      return jsonApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Booking not found.",
      });
    }

    return jsonApiData({
      bookingId: id,
      channelName: getBookingNotesChannelName(organizationId, id),
      note: {
        content: result.note?.content ?? "",
        version: result.note?.version ?? 0,
        updatedAt: result.note?.updatedAt.toISOString() ?? null,
        updatedBy: result.note?.updatedBy ?? null,
      },
    });
  } catch (error) {
    console.error("Failed to retrieve booking notes:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to retrieve booking notes.",
    });
  }
}

// PUT /api/bookings/[id]/notes
// CREATE OR UPDATE SHARED BOOKING NOTES

export async function PUT(
  request: Request,
  { params }: NotesRouteContext,
): Promise<Response> {
  const authorization = await authorizeActiveSubscription(request.headers);

  if (!authorization.authorized) {
    return authorization.response;
  }

  const { organizationId, userId } = authorization;
  const { id } = await params;

  let rawBody: unknown;

  try {
    rawBody = await request.json();
  } catch {
    return jsonApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Request body must contain valid JSON.",
    });
  }

  const validationResult = saveBookingNoteSchema.safeParse(rawBody);

  if (!validationResult.success) {
    return jsonValidationError(validationResult.error);
  }

  const { content, expectedVersion } = validationResult.data;

  try {
    const result = await withOrganizationTransaction(organizationId, (tx) =>
      saveBookingNote({
        tx,
        organizationId,
        bookingId: id,
        userId,
        content,
        expectedVersion,
      }),
    );

    if (result.result === "NOT_FOUND") {
      return jsonApiError({
        status: 404,
        code: "NOT_FOUND",
        message: "Booking not found.",
      });
    }

    if (result.result === "CONFLICT") {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "These notes have been updated by another team member. Reload the latest version before saving again.",
      });
    }

    const { note } = result;

    await publishBookingNoteUpdated(
      (channelName, eventName, data) =>
        pusherServer.trigger(channelName, eventName, data),
      organizationId,
      {
        bookingId: id,
        version: note.version,
        updatedAt: note.updatedAt.toISOString(),
        updatedBy: note.updatedBy,
      },
      (error) => {
        console.error("Failed to publish booking note update:", error);
      },
    );

    return jsonApiData({
      bookingId: id,
      note: {
        content: note.content,
        version: note.version,
        updatedAt: note.updatedAt.toISOString(),
        updatedBy: note.updatedBy,
      },
    });
  } catch (error) {
    if (isPrismaUniqueConstraintError(error)) {
      return jsonApiError({
        status: 409,
        code: "CONFLICT",
        message:
          "These notes have already been created by another team member. Reload the latest version before saving again.",
      });
    }

    console.error("Failed to save booking notes:", error);

    return jsonApiError({
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Unable to save booking notes.",
    });
  }
}

//
//
//

// import "server-only";

// import { z } from "zod";

// import {
//   authorizeActiveSubscription,
//   withOrganizationTransaction,
// } from "@/lib/api/organization";

// import {
//   jsonApiData,
//   jsonApiError,
//   jsonValidationError,
// } from "@/lib/api/response";

// import { pusherServer } from "@/lib/pusher/server";

// export const runtime = "nodejs";

// type NotesRouteContext = {
//   params: Promise<{
//     id: string;
//   }>;
// };

// const saveBookingNoteSchema = z
//   .object({
//     content: z.string().max(20_000),
//     expectedVersion: z.number().int().min(0).max(2_147_483_646),
//   })
//   .strict();

// const bookingNoteEditorSelect = {
//   id: true,
//   name: true,
// } as const;

// function getBookingNotesChannelName(
//   organizationId: string,
//   bookingId: string,
// ): string {
//   return `presence-org-${organizationId}-booking-${bookingId}`;
// }

// function isPrismaUniqueConstraintError(error: unknown): boolean {
//   return (
//     typeof error === "object" &&
//     error !== null &&
//     "code" in error &&
//     error.code === "P2002"
//   );
// }

// // GET /api/bookings/[id]/notes
// // RETRIEVE SHARED BOOKING NOTES

// export async function GET(
//   request: Request,
//   { params }: NotesRouteContext,
// ): Promise<Response> {
//   const authorization = await authorizeActiveSubscription(request.headers);

//   if (!authorization.authorized) {
//     return authorization.response;
//   }

//   const { organizationId } = authorization;
//   const { id } = await params;

//   try {
//     const result = await withOrganizationTransaction(
//       organizationId,
//       async (tx) => {
//         const booking = await tx.booking.findFirst({
//           where: {
//             id,
//             organizationId,
//           },
//           select: {
//             id: true,
//           },
//         });

//         if (!booking) {
//           return null;
//         }

//         const note = await tx.bookingNote.findUnique({
//           where: {
//             organizationId_bookingId: {
//               organizationId,
//               bookingId: id,
//             },
//           },
//           select: {
//             content: true,
//             version: true,
//             updatedAt: true,
//             updatedBy: {
//               select: bookingNoteEditorSelect,
//             },
//           },
//         });

//         return { note };
//       },
//     );

//     if (!result) {
//       return jsonApiError({
//         status: 404,
//         code: "NOT_FOUND",
//         message: "Booking not found.",
//       });
//     }

//     return jsonApiData({
//       bookingId: id,
//       channelName: getBookingNotesChannelName(organizationId, id),
//       note: {
//         content: result.note?.content ?? "",
//         version: result.note?.version ?? 0,
//         updatedAt: result.note?.updatedAt.toISOString() ?? null,
//         updatedBy: result.note?.updatedBy ?? null,
//       },
//     });
//   } catch (error) {
//     console.error("Failed to retrieve booking notes:", error);

//     return jsonApiError({
//       status: 500,
//       code: "INTERNAL_ERROR",
//       message: "Unable to retrieve booking notes.",
//     });
//   }
// }

// // PUT /api/bookings/[id]/notes
// // CREATE OR UPDATE SHARED BOOKING NOTES

// export async function PUT(
//   request: Request,
//   { params }: NotesRouteContext,
// ): Promise<Response> {
//   const authorization = await authorizeActiveSubscription(request.headers);

//   if (!authorization.authorized) {
//     return authorization.response;
//   }

//   const { organizationId, userId } = authorization;
//   const { id } = await params;

//   let rawBody: unknown;

//   try {
//     rawBody = await request.json();
//   } catch {
//     return jsonApiError({
//       status: 400,
//       code: "VALIDATION_ERROR",
//       message: "Request body must contain valid JSON.",
//     });
//   }

//   const validationResult = saveBookingNoteSchema.safeParse(rawBody);

//   if (!validationResult.success) {
//     return jsonValidationError(validationResult.error);
//   }

//   const { content, expectedVersion } = validationResult.data;

//   try {
//     const result = await withOrganizationTransaction(
//       organizationId,
//       async (tx) => {
//         const booking = await tx.booking.findFirst({
//           where: {
//             id,
//             organizationId,
//           },
//           select: {
//             id: true,
//           },
//         });

//         if (!booking) {
//           return { result: "NOT_FOUND" as const };
//         }

//         if (expectedVersion === 0) {
//           const note = await tx.bookingNote.create({
//             data: {
//               organizationId,
//               bookingId: id,
//               content,
//               version: 1,
//               updatedById: userId,
//             },
//             select: {
//               content: true,
//               version: true,
//               updatedAt: true,
//               updatedBy: {
//                 select: bookingNoteEditorSelect,
//               },
//             },
//           });

//           return {
//             result: "SAVED" as const,
//             note,
//           };
//         }

//         const updateResult = await tx.bookingNote.updateMany({
//           where: {
//             organizationId,
//             bookingId: id,
//             version: expectedVersion,
//           },
//           data: {
//             content,
//             version: {
//               increment: 1,
//             },
//             updatedById: userId,
//             updatedAt: new Date(),
//           },
//         });

//         if (updateResult.count !== 1) {
//           return { result: "CONFLICT" as const };
//         }

//         const note = await tx.bookingNote.findUnique({
//           where: {
//             organizationId_bookingId: {
//               organizationId,
//               bookingId: id,
//             },
//           },
//           select: {
//             content: true,
//             version: true,
//             updatedAt: true,
//             updatedBy: {
//               select: bookingNoteEditorSelect,
//             },
//           },
//         });

//         if (!note) {
//           return { result: "CONFLICT" as const };
//         }

//         return {
//           result: "SAVED" as const,
//           note,
//         };
//       },
//     );

//     if (result.result === "NOT_FOUND") {
//       return jsonApiError({
//         status: 404,
//         code: "NOT_FOUND",
//         message: "Booking not found.",
//       });
//     }

//     if (result.result === "CONFLICT") {
//       return jsonApiError({
//         status: 409,
//         code: "CONFLICT",
//         message:
//           "These notes have been updated by another team member. Reload the latest version before saving again.",
//       });
//     }

//     const { note } = result;

//     // Notify other members after the database transaction succeeds.
//     // A Pusher failure must not turn a successful database save into
//     // a failed API response.
//     try {
//       await pusherServer.trigger(
//         getBookingNotesChannelName(organizationId, id),
//         "booking-note-updated",
//         {
//           bookingId: id,
//           version: note.version,
//           updatedAt: note.updatedAt.toISOString(),
//           updatedBy: note.updatedBy,
//         },
//       );
//     } catch (error) {
//       console.error("Failed to publish booking note update:", error);
//     }

//     return jsonApiData({
//       bookingId: id,
//       note: {
//         content: note.content,
//         version: note.version,
//         updatedAt: note.updatedAt.toISOString(),
//         updatedBy: note.updatedBy,
//       },
//     });
//   } catch (error) {
//     if (isPrismaUniqueConstraintError(error)) {
//       return jsonApiError({
//         status: 409,
//         code: "CONFLICT",
//         message:
//           "These notes have already been created by another team member. Reload the latest version before saving again.",
//       });
//     }

//     console.error("Failed to save booking notes:", error);

//     return jsonApiError({
//       status: 500,
//       code: "INTERNAL_ERROR",
//       message: "Unable to save booking notes.",
//     });
//   }
// }

//
//
//
//

// import "server-only";

// import { z } from "zod";

// import {
//   authorizeActiveSubscription,
//   withOrganizationTransaction,
// } from "@/lib/api/organization";

// import {
//   jsonApiData,
//   jsonApiError,
//   jsonValidationError,
// } from "@/lib/api/response";

// import { pusherServer } from "@/lib/pusher/server";

// export const runtime = "nodejs";

// type NotesRouteContext = {
//   params: Promise<{
//     id: string;
//   }>;
// };

// const saveBookingNoteSchema = z
//   .object({
//     content: z.string().max(20_000),
//     expectedVersion: z.number().int().min(0).max(2_147_483_646),
//   })
//   .strict();

// const bookingNoteEditorSelect = {
//   id: true,
//   name: true,
// } as const;

// function isPrismaUniqueConstraintError(error: unknown): boolean {
//   return (
//     typeof error === "object" &&
//     error !== null &&
//     "code" in error &&
//     error.code === "P2002"
//   );
// }

// // GET /api/bookings/[id]/notes
// // RETRIEVE SHARED BOOKING NOTES

// export async function GET(
//   request: Request,
//   { params }: NotesRouteContext,
// ): Promise<Response> {
//   const authorization = await authorizeActiveSubscription(request.headers);

//   if (!authorization.authorized) {
//     return authorization.response;
//   }

//   const { organizationId } = authorization;
//   const { id } = await params;

//   try {
//     const result = await withOrganizationTransaction(
//       organizationId,
//       async (tx) => {
//         const booking = await tx.booking.findFirst({
//           where: {
//             id,
//             organizationId,
//           },
//           select: {
//             id: true,
//           },
//         });

//         if (!booking) {
//           return null;
//         }

//         const note = await tx.bookingNote.findUnique({
//           where: {
//             organizationId_bookingId: {
//               organizationId,
//               bookingId: id,
//             },
//           },
//           select: {
//             content: true,
//             version: true,
//             updatedAt: true,
//             updatedBy: {
//               select: bookingNoteEditorSelect,
//             },
//           },
//         });

//         return { note };
//       },
//     );

//     if (!result) {
//       return jsonApiError({
//         status: 404,
//         code: "NOT_FOUND",
//         message: "Booking not found.",
//       });
//     }

//     return jsonApiData({
//       bookingId: id,
//       channelName: `private-org-${organizationId}-booking-${id}`,
//       note: {
//         content: result.note?.content ?? "",
//         version: result.note?.version ?? 0,
//         updatedAt: result.note?.updatedAt.toISOString() ?? null,
//         updatedBy: result.note?.updatedBy ?? null,
//       },
//     });
//   } catch (error) {
//     console.error("Failed to retrieve booking notes:", error);

//     return jsonApiError({
//       status: 500,
//       code: "INTERNAL_ERROR",
//       message: "Unable to retrieve booking notes.",
//     });
//   }
// }

// // PUT /api/bookings/[id]/notes
// // CREATE OR UPDATE SHARED BOOKING NOTES

// export async function PUT(
//   request: Request,
//   { params }: NotesRouteContext,
// ): Promise<Response> {
//   const authorization = await authorizeActiveSubscription(request.headers);

//   if (!authorization.authorized) {
//     return authorization.response;
//   }

//   const { organizationId, userId } = authorization;
//   const { id } = await params;

//   let rawBody: unknown;

//   try {
//     rawBody = await request.json();
//   } catch {
//     return jsonApiError({
//       status: 400,
//       code: "VALIDATION_ERROR",
//       message: "Request body must contain valid JSON.",
//     });
//   }

//   const validationResult = saveBookingNoteSchema.safeParse(rawBody);

//   if (!validationResult.success) {
//     return jsonValidationError(validationResult.error);
//   }

//   const { content, expectedVersion } = validationResult.data;

//   try {
//     const result = await withOrganizationTransaction(
//       organizationId,
//       async (tx) => {
//         const booking = await tx.booking.findFirst({
//           where: {
//             id,
//             organizationId,
//           },
//           select: {
//             id: true,
//           },
//         });

//         if (!booking) {
//           return { result: "NOT_FOUND" as const };
//         }

//         if (expectedVersion === 0) {
//           const note = await tx.bookingNote.create({
//             data: {
//               organizationId,
//               bookingId: id,
//               content,
//               version: 1,
//               updatedById: userId,
//             },
//             select: {
//               content: true,
//               version: true,
//               updatedAt: true,
//               updatedBy: {
//                 select: bookingNoteEditorSelect,
//               },
//             },
//           });

//           return {
//             result: "SAVED" as const,
//             note,
//           };
//         }

//         const updateResult = await tx.bookingNote.updateMany({
//           where: {
//             organizationId,
//             bookingId: id,
//             version: expectedVersion,
//           },
//           data: {
//             content,
//             version: {
//               increment: 1,
//             },
//             updatedById: userId,
//             updatedAt: new Date(),
//           },
//         });

//         if (updateResult.count !== 1) {
//           return { result: "CONFLICT" as const };
//         }

//         const note = await tx.bookingNote.findUnique({
//           where: {
//             organizationId_bookingId: {
//               organizationId,
//               bookingId: id,
//             },
//           },
//           select: {
//             content: true,
//             version: true,
//             updatedAt: true,
//             updatedBy: {
//               select: bookingNoteEditorSelect,
//             },
//           },
//         });

//         if (!note) {
//           return { result: "CONFLICT" as const };
//         }

//         return {
//           result: "SAVED" as const,
//           note,
//         };
//       },
//     );

//     if (result.result === "NOT_FOUND") {
//       return jsonApiError({
//         status: 404,
//         code: "NOT_FOUND",
//         message: "Booking not found.",
//       });
//     }

//     if (result.result === "CONFLICT") {
//       return jsonApiError({
//         status: 409,
//         code: "CONFLICT",
//         message:
//           "These notes have been updated by another team member. Reload the latest version before saving again.",
//       });
//     }

//     const { note } = result;

//     // Notify other members after the database transaction succeeds.
//     // A Pusher failure must not turn a successful database save into
//     // a failed API response.
//     try {
//       await pusherServer.trigger(
//         `private-org-${organizationId}-booking-${id}`,
//         "booking-note-updated",
//         {
//           bookingId: id,
//           version: note.version,
//           updatedAt: note.updatedAt.toISOString(),
//           updatedBy: note.updatedBy,
//         },
//       );
//     } catch (error) {
//       console.error("Failed to publish booking note update:", error);
//     }

//     return jsonApiData({
//       bookingId: id,
//       note: {
//         content: note.content,
//         version: note.version,
//         updatedAt: note.updatedAt.toISOString(),
//         updatedBy: note.updatedBy,
//       },
//     });
//   } catch (error) {
//     if (isPrismaUniqueConstraintError(error)) {
//       return jsonApiError({
//         status: 409,
//         code: "CONFLICT",
//         message:
//           "These notes have already been created by another team member. Reload the latest version before saving again.",
//       });
//     }

//     console.error("Failed to save booking notes:", error);

//     return jsonApiError({
//       status: 500,
//       code: "INTERNAL_ERROR",
//       message: "Unable to save booking notes.",
//     });
//   }
// }
