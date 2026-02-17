# Build stage
FROM node:20-slim AS builder

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy root package files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Copy shared packages
COPY shared ./shared

# Copy service package files
COPY services/stream-service/package.json ./services/stream-service/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy service source
COPY services/stream-service ./services/stream-service

# Generate Prisma Client
WORKDIR /app/services/stream-service
RUN pnpm exec prisma generate

# Build the application
RUN pnpm run build

# Production stage
FROM node:20-slim AS production

WORKDIR /app

# Install OpenSSL and pnpm
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/* && npm install -g pnpm

# Copy package files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Copy shared packages
COPY shared ./shared

# Copy service package.json
COPY services/stream-service/package.json ./services/stream-service/

# Install all dependencies (prisma is in devDependencies)
RUN pnpm install --frozen-lockfile

# Copy built shared packages from builder to overwrite the rebuilt ones
COPY --from=builder /app/shared/telemetry/dist ./shared/telemetry/dist
COPY --from=builder /app/shared/common/dist ./shared/common/dist

# Copy built application from builder
COPY --from=builder /app/services/stream-service/dist ./services/stream-service/dist
COPY --from=builder /app/services/stream-service/prisma ./services/stream-service/prisma

# Generate Prisma Client in production
WORKDIR /app/services/stream-service
RUN pnpm exec prisma generate

# Create non-root user (Debian syntax)
RUN groupadd -g 1001 nodejs && \
    useradd -r -u 1001 -g nodejs nestjs

# Change ownership
RUN chown -R nestjs:nodejs /app

# Switch to non-root user
USER nestjs

# Expose port
EXPOSE 3011

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3011/api/health/live', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start application
CMD ["node", "dist/services/stream-service/src/main.js"]
