# syntax=docker/dockerfile:1

# --------------------------------------------------
# Base image
# --------------------------------------------------

FROM node:22-bookworm-slim AS base

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

ENV NEXT_TELEMETRY_DISABLED=1


# --------------------------------------------------
# Install dependencies
# --------------------------------------------------

FROM base AS deps

COPY package.json package-lock.json ./

RUN npm ci


# --------------------------------------------------
# Build application
# --------------------------------------------------

FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules

COPY . .

# Public variables are embedded into the browser bundle.
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_PUSHER_KEY
ARG NEXT_PUBLIC_PUSHER_CLUSTER

ENV NODE_ENV=production

# Build-time placeholders are scoped to this RUN instruction.
# Real server credentials are supplied at runtime through Compose.
RUN export DATABASE_URL="postgresql://bookwise_app:build-only-password@postgres:5432/bookwise" \
    && export MIGRATION_DATABASE_URL="postgresql://bookwise_migrator:build-only-password@postgres:5432/bookwise" \
    && export SHADOW_DATABASE_URL="postgresql://bookwise_migrator:build-only-password@postgres:5432/bookwise_shadow" \
    && export BETTER_AUTH_SECRET="bookwise-docker-build-only-secret-not-for-runtime" \
    && export BETTER_AUTH_URL="http://localhost:3000" \
    && export PUSHER_APP_ID="build-placeholder" \
    && export PUSHER_SECRET="build-placeholder" \
    && export NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY}" \
    && export NEXT_PUBLIC_PUSHER_KEY="${NEXT_PUBLIC_PUSHER_KEY}" \
    && export NEXT_PUBLIC_PUSHER_CLUSTER="${NEXT_PUBLIC_PUSHER_CLUSTER}" \
    && npx prisma generate \
    && npm run build \
    && rm -f .next/standalone/.env .next/standalone/.env.*


# --------------------------------------------------
# Production application image
# --------------------------------------------------

FROM base AS runner

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Create an unprivileged application user.
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

# Copy standalone production server.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./

# Copy static assets.
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]


# --------------------------------------------------
# Database migration runner
# --------------------------------------------------

FROM deps AS migrate

COPY prisma ./prisma
COPY prisma7.config.ts ./

ENV NODE_ENV=production

CMD ["npx", "prisma", "migrate", "deploy"]
