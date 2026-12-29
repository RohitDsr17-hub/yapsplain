# Production image for the web app. Build from the repo root: docker build -t yapsplain-web .
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/brand/package.json packages/brand/
COPY packages/db/package.json packages/db/
COPY packages/providers/package.json packages/providers/
COPY packages/scene-schema/package.json packages/scene-schema/
COPY packages/timing/package.json packages/timing/
RUN pnpm install --frozen-lockfile --filter @yap/web...
COPY tsconfig.json ./
COPY packages/brand packages/brand
COPY packages/db packages/db
COPY packages/providers packages/providers
COPY packages/scene-schema packages/scene-schema
COPY packages/timing packages/timing
COPY apps/web apps/web
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @yap/web build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /repo/apps/web/.next/standalone ./
COPY --from=build --chown=app:app /repo/apps/web/.next/static ./apps/web/.next/static
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
