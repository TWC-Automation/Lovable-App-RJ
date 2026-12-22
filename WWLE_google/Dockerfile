# Cloud Run container for WWLE Initiatives (TanStack Start SSR app, Node server).
# Build context is the app folder (WWLE_google/):
#   docker build -t wwle-initiatives .

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The vite config defaults to a Cloudflare build; this app runs as a plain Node server.
ENV NITRO_PRESET=node-server
RUN npm run build

FROM node:24-slim
ENV NODE_ENV=production PORT=8080
WORKDIR /app
# Nitro output is self-contained (server bundle + traced node_modules).
COPY --from=build /app/.output ./.output
USER node
EXPOSE 8080
CMD ["node", ".output/server/index.mjs"]
