# NutriFlow web app: build the React PWA, then serve it with Caddy (HTTPS + API proxy).
# Built and run by deploy/docker-compose.yml; the Caddyfile is mounted from deploy/.

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Public API address baked into the bundle at build time, e.g. https://api.example.com
ARG VITE_API_BASE_URL
RUN test -n "$VITE_API_BASE_URL" || (echo "VITE_API_BASE_URL build arg is required" && exit 1)
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
