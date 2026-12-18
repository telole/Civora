# syntax=docker/dockerfile:1
# No client API keys, demo accounts or build-time secrets.
FROM node:22-bookworm-slim AS web
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.mjs frontend/tsconfig.json ./
COPY frontend/public/ public/
COPY frontend/src/ src/
RUN VITE_CIVORA_MODE=live npm run build:live \
    && test -f dist/civora-live.json && test ! -e dist/assets/app

FROM golang:1.26-bookworm AS api
WORKDIR /build
COPY backend/go.mod backend/go.sum ./
RUN go mod download && go mod verify
COPY backend/ ./
COPY ops/probe.go /tmp/probe.go
ENV CGO_ENABLED=0
RUN mkdir -p /out && \
    go build -trimpath -buildvcs=false -ldflags="-s -w" -o /out/civora ./cmd/civora && \
    go build -trimpath -buildvcs=false -ldflags="-s -w" -o /out/civoractl ./cmd/civoractl && \
    go build -trimpath -buildvcs=false -ldflags="-s -w" -o /out/healthcheck /tmp/probe.go

FROM scratch
COPY --from=api /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=api /usr/share/zoneinfo /usr/share/zoneinfo
COPY --from=api /out/ /usr/local/bin/
COPY --from=web /build/dist/ /srv/civora/
ENV CIVORA_LISTEN=:8080 CIVORA_STATIC_DIR=/srv/civora
USER 65532:65532
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=4 CMD ["/usr/local/bin/healthcheck"]
ENTRYPOINT ["/usr/local/bin/civora"]
