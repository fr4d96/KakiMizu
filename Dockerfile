# ---- build the React PWA ----
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# ---- build the Rust server ----
FROM rust:1-bookworm AS server
WORKDIR /server
COPY server/Cargo.toml server/Cargo.lock* ./
COPY server/src ./src
RUN cargo build --release

# ---- runtime ----
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=server /server/target/release/mizu-server /app/mizu-server
COPY --from=web /web/dist /app/web
ENV STATIC_DIR=/app/web DATA_DIR=/data PORT=8080
VOLUME /data
EXPOSE 8080
CMD ["/app/mizu-server"]
