# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS frontend-build
WORKDIR /build/frontend
COPY HomeBox-frontend/package.json HomeBox-frontend/package-lock.json ./
RUN npm ci --no-fund
COPY HomeBox-frontend/ ./
RUN npm run build

FROM node:24-bookworm-slim AS backend-build
WORKDIR /build/backend
COPY HomeBox-backend/package.json HomeBox-backend/package-lock.json ./
RUN npm ci --no-fund
COPY HomeBox-backend/ ./
RUN npm run build && npm prune --omit=dev --no-fund

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 \
    DATA_DIR=/app/data STATIC_DIR=/app/public
WORKDIR /app
COPY --from=backend-build --chown=node:node /build/backend/package.json ./
COPY --from=backend-build --chown=node:node /build/backend/node_modules ./node_modules
COPY --from=backend-build --chown=node:node /build/backend/dist ./dist
COPY --from=backend-build --chown=node:node /build/backend/sql ./sql
COPY --from=backend-build --chown=node:node /build/backend/openapi.json ./openapi.json
COPY --from=frontend-build --chown=node:node /build/frontend/dist ./public
COPY --chown=node:node docker/ ./docker
RUN mkdir -p /app/data && chown node:node /app/data
USER node
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "docker/entrypoint.mjs"]
