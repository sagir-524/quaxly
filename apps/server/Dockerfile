# syntax=docker/dockerfile:1
# Build from the repo root:  docker build -f apps/server/Dockerfile -t quaxly-server .

ARG NODE_VERSION=24-alpine

# ---- deps: full install (needed for the Nx build and drizzle-kit) ----
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ---- build: compile the server and prune its package.json/lockfile ----
FROM deps AS build
ENV NX_DAEMON=false \
    NX_NO_CLOUD=true
COPY . .
RUN npx nx run server:prune

# ---- runtime: production deps + compiled bundle only ----
FROM node:${NODE_VERSION} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/dist/apps/server ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "main.js"]
