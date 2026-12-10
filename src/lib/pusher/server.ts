import "server-only";

import Pusher from "pusher";
import { z } from "zod";

import { env } from "@/env";

const pusherPublicEnvSchema = z.object({
  NEXT_PUBLIC_PUSHER_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_PUSHER_KEY is required."),

  NEXT_PUBLIC_PUSHER_CLUSTER: z
    .string()
    .min(1, "NEXT_PUBLIC_PUSHER_CLUSTER is required."),
});

const pusherPublicEnv = pusherPublicEnvSchema.parse({
  NEXT_PUBLIC_PUSHER_KEY: process.env.NEXT_PUBLIC_PUSHER_KEY,
  NEXT_PUBLIC_PUSHER_CLUSTER: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
});

export const pusherServer = new Pusher({
  appId: env.PUSHER_APP_ID,
  key: pusherPublicEnv.NEXT_PUBLIC_PUSHER_KEY,
  secret: env.PUSHER_SECRET,
  cluster: pusherPublicEnv.NEXT_PUBLIC_PUSHER_CLUSTER,
  useTLS: true,
});
