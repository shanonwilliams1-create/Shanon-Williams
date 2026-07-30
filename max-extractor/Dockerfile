# ---- build stage ----
FROM golang:1.26 AS build
WORKDIR /src

# Cache deps first
COPY go.mod go.sum ./
RUN go mod download

# Build. modernc.org/sqlite is pure Go, so we can build a static binary (CGO off).
# static/ is embedded into the binary via //go:embed, so no assets are needed at runtime.
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -o /out/max-extractor .

# ---- run stage ----
FROM alpine:3.20
# ca-certificates lets the binary make HTTPS calls to api.anthropic.com
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=build /out/max-extractor /app/max-extractor

# The app reads PORT at runtime (defaults to 8082); Railway injects its own PORT.
ENV PORT=8082
# Keep the SQLite DB in the writable working dir (/app). Uploads go to /app/uploads
# (created by the app on start). Both are ephemeral on Railway unless a volume is mounted.
ENV INTAKE_DB_PATH=/app/intake.db

EXPOSE 8082
CMD ["/app/max-extractor"]
