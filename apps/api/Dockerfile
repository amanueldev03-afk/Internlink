# Multi-stage production Dockerfile for apps/api (build context: repository root)
# Build: docker build -f apps/api/Dockerfile -t internlink-api .

FROM node:22-slim AS builder
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/package.json

RUN pnpm install --frozen-lockfile --filter @internlink/api...

COPY apps/api ./apps/api
RUN pnpm --filter @internlink/api build

# Prune devDependencies for a smaller runtime image
RUN pnpm install --frozen-lockfile --prod --filter @internlink/api...

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

RUN groupadd --system --gid 1001 internlink && \
    useradd --system --uid 1001 --gid internlink internlink

COPY --from=builder --chown=internlink:internlink /app/node_modules ./node_modules
COPY --from=builder --chown=internlink:internlink /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=internlink:internlink /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=internlink:internlink /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=internlink:internlink /app/apps/api/drizzle ./apps/api/drizzle

WORKDIR /app/apps/api
USER internlink
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]

