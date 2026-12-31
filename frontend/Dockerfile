FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# 정적 파일을 담은 Caddy. 설정(infra/Caddyfile)은 compose.yaml 이 붙인다
FROM caddy:2.11-alpine
COPY --from=build /app/out /srv
