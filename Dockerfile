# syntax=docker/dockerfile:1.10

FROM node:24-slim AS deps
WORKDIR /app
RUN corepack enable
# .npmrc* carries the scope registry of a private package (never a token); the token is a build secret that exists
# only while the install runs, and is optional: without it the install runs with no token (spec 104)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* .npmrc* ./
RUN --mount=type=secret,id=PACKAGES_READ_TOKEN,env=NODE_AUTH_TOKEN pnpm install --frozen-lockfile


FROM node:24-slim AS builder
WORKDIR /app
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build


FROM node:24-slim AS runtime
# Links the GHCR package to this repository, so CI's GITHUB_TOKEN can push to it (no manual "Manage Actions access" step).
LABEL org.opencontainers.image.source="https://github.com/ika100-demo/taskboard36-web" \
      org.opencontainers.image.description="Taskboard web UI"

# Debian security updates published after the base image was built (2026-12-05: libssl3t64 3.5.9 → 3.5.10,
# CVE-2026-107494, CVE-2026-124709): the release image scan blocks fixable HIGH/CRITICAL findings, and distroless has
# no apt to apply them. CI's build cache reuses this layer, so bump SECURITY_REFRESH to force a fresh upgrade.
ARG SECURITY_REFRESH=2026-12-05
RUN echo "security refresh ${SECURITY_REFRESH}" && apt-get update && apt-get upgrade -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*
# The app runs `node server.js` only: drop npm and corepack, whose bundled packages (e.g. tar) the scan flags.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-*

WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Standalone output: server.js + the minimal node_modules it needs.
COPY --from=builder --chown=1000:1000 /app/.next/standalone ./
COPY --from=builder --chown=1000:1000 /app/.next/static ./.next/static
COPY --from=builder --chown=1000:1000 /app/public ./public

# Numeric UID (the image's "node" user): Kubernetes cannot verify runAsNonRoot for a named user.
USER 1000:1000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["node", "-e", "fetch('http://localhost:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
