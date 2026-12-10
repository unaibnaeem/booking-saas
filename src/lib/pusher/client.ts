"use client";

import Pusher from "pusher-js";
import { z } from "zod";

const pusherClientEnvSchema = z.object({
  NEXT_PUBLIC_PUSHER_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_PUSHER_KEY is required."),

  NEXT_PUBLIC_PUSHER_CLUSTER: z
    .string()
    .min(1, "NEXT_PUBLIC_PUSHER_CLUSTER is required."),
});

const pusherClientEnv = pusherClientEnvSchema.parse({
  NEXT_PUBLIC_PUSHER_KEY: process.env.NEXT_PUBLIC_PUSHER_KEY,
  NEXT_PUBLIC_PUSHER_CLUSTER: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
});

let pusherClient: Pusher | null = null;

export function getPusherClient(): Pusher {
  if (!pusherClient) {
    pusherClient = new Pusher(pusherClientEnv.NEXT_PUBLIC_PUSHER_KEY, {
      cluster: pusherClientEnv.NEXT_PUBLIC_PUSHER_CLUSTER,
      forceTLS: true,
      channelAuthorization: {
        endpoint: "/api/pusher/auth",
        transport: "ajax",
      },
    });
  }

  return pusherClient;
}

// "use client";

// import Pusher from "pusher-js";
// import { z } from "zod";

// const pusherClientEnvSchema = z.object({
//   NEXT_PUBLIC_PUSHER_KEY: z
//     .string()
//     .min(1, "NEXT_PUBLIC_PUSHER_KEY is required."),

//   NEXT_PUBLIC_PUSHER_CLUSTER: z
//     .string()
//     .min(1, "NEXT_PUBLIC_PUSHER_CLUSTER is required."),
// });

// const pusherClientEnv = pusherClientEnvSchema.parse({
//   NEXT_PUBLIC_PUSHER_KEY: process.env.NEXT_PUBLIC_PUSHER_KEY,
//   NEXT_PUBLIC_PUSHER_CLUSTER: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
// });

// let pusherClient: Pusher | null = null;

// export function getPusherClient(): Pusher {
//   if (!pusherClient) {
//     pusherClient = new Pusher(pusherClientEnv.NEXT_PUBLIC_PUSHER_KEY, {
//       cluster: pusherClientEnv.NEXT_PUBLIC_PUSHER_CLUSTER,
//       forceTLS: true,
//     });
//   }

//   return pusherClient;
// }
