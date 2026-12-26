# syntax=docker/dockerfile:1
FROM docker.io/library/node:22-bookworm-slim@sha256:3f85f6ebae3420802287ac84c5d8f12390b5b594d1348c23940151ea59a2e3e6 AS base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

FROM base AS web-build
WORKDIR /build/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/index.html web/tsconfig.json web/vite.config.ts web/tailwind.config.js web/postcss.config.js ./
COPY web/src ./src
RUN npm run build

FROM base AS api-build
WORKDIR /build/api
COPY api/package.json api/package-lock.json ./
RUN npm ci
COPY api/prisma ./prisma
RUN npm run prisma:generate
COPY api/tsconfig.json ./
COPY api/src ./src
RUN npm run build && npm prune --omit=dev

FROM base AS production
ENV NODE_ENV=production \
    PORT=4000 \
    DATABASE_URL=file:/data/accounts.db
WORKDIR /app
COPY --from=api-build /build/api/package.json ./package.json
COPY --from=api-build /build/api/dist ./dist
COPY --from=api-build /build/api/node_modules ./node_modules
COPY --from=api-build /build/api/prisma ./prisma
COPY --from=web-build /build/web/dist ./public
RUN install -d -o node -g node -m 0700 /data
USER node
EXPOSE 4000
CMD ["sh", "-ec", "./node_modules/.bin/prisma migrate deploy && exec node dist/server.js"]
