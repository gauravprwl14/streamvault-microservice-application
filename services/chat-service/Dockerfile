# Build stage
FROM node:20-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace files
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./

# Copy shared packages
COPY shared/ ./shared/

# Copy chat-service
COPY services/chat-service/ ./services/chat-service/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build shared packages
RUN pnpm --filter @streamvault/config build
RUN pnpm --filter @streamvault/common build
RUN pnpm --filter @streamvault/telemetry build

# Generate Prisma client
RUN cd services/chat-service && pnpm prisma generate

# Build chat service
RUN pnpm --filter @streamvault/chat-service build

# Production stage
FROM node:20-alpine AS production

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy workspace files
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./

# Copy shared packages (built)
COPY --from=builder /app/shared/ ./shared/

# Copy chat-service (built)
COPY --from=builder /app/services/chat-service/ ./services/chat-service/

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod

# Set environment
ENV NODE_ENV=production

# Expose port
EXPOSE 3012

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3012/api/health/live', (res) => { process.exit(res.statusCode === 200 ? 0 : 1); }).on('error', () => process.exit(1));"

# Start the service
WORKDIR /app/services/chat-service
CMD ["node", "dist/main.js"]
