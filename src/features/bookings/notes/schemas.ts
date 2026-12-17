import "server-only";

import { z } from "zod";

export const saveBookingNoteSchema = z
  .object({
    content: z.string().max(20_000),
    expectedVersion: z.number().int().min(0).max(2_147_483_646),
  })
  .strict();

export const pusherAuthRequestSchema = z.object({
  socketId: z.string().trim().min(1).max(128),
  channelName: z.string().trim().min(1).max(164),
});
