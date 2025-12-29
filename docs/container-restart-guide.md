# Container Restart Guide

## Do I Need to Restart Containers?

This guide explains when you need to restart containers after making changes to your application.

---

## 📋 Quick Reference

| Change Type | Restart Required? | Command |
|-------------|------------------|---------|
| Code changes (with hot reload) | ❌ No | - |
| Code changes (production) | ✅ Yes | `podman-compose restart <service>` |
| package.json dependencies | ✅ Yes + Rebuild | `podman-compose build <service> && podman-compose up -d <service>` |
| Dockerfile changes | ✅ Yes + Rebuild | `podman-compose build <service> && podman-compose up -d <service>` |
| docker-compose.yml env vars | ✅ Yes | `podman-compose up -d <service>` |
| docker-compose.yml config | ✅ Yes | `podman-compose up -d` |
| .env file changes | ✅ Yes | `podman-compose up -d <service>` |
| Database schema (Prisma) | ❌ No* | Run migration: `pnpm prisma migrate deploy` |
| Static files (public/) | ⚠️ Depends | Dev: No, Prod: Yes |
| nginx.conf | ✅ Yes | `podman-compose restart nginx-rtmp` |

\* Database changes don't require container restart, just run migrations

---

## 🔄 For the Recent Changes (Video & Tracing)

### What Changed?

1. **Browser tracing code** (`lib/tracing-browser.ts`, `components/BrowserTracingProvider.tsx`)
2. **package.json** (added 6 new OpenTelemetry packages)
3. **docker-compose.yml** (added `NEXT_PUBLIC_OTEL_EXPORTER_URL`)

### Do You Need to Restart?

**Yes, you need to rebuild and restart the web-app container.**

**Why?**
- New dependencies were added to package.json
- Environment variable was added to docker-compose.yml
- Production build needs to include new code and packages

**How?**

```bash
# Option 1: Rebuild and restart (recommended)
cd infrastructure
podman-compose build web-app
podman-compose up -d web-app

# Option 2: Full rebuild of all services (slower)
podman-compose down
podman-compose up -d
```

**For Development** (running locally with `pnpm run dev`):

```bash
# No container restart needed!
# Just install new packages
cd web/streaming-app
pnpm install

# Restart the dev server
# Press Ctrl+C to stop
pnpm run dev
```

---

## 📖 Detailed Scenarios

### 1. Code Changes Only

**Scenario**: You modify TypeScript/JavaScript files

**Development Mode** (`pnpm run dev`):
- ❌ **No restart needed** - Hot reload handles it automatically
- Changes appear within seconds

**Production Mode** (Docker container):
- ✅ **Restart required** - No hot reload in production
- Need to rebuild the application

```bash
cd infrastructure
podman-compose build web-app
podman-compose up -d web-app
```

---

### 2. Dependencies Added/Updated

**Scenario**: You modify `package.json`, `pnpm-lock.yaml`, or `package-lock.json`

**Always requires rebuild + restart:**

```bash
# Step 1: Install dependencies locally (optional, for development)
cd web/streaming-app
pnpm install

# Step 2: Rebuild container (required for production)
cd ../../infrastructure
podman-compose build web-app
podman-compose up -d web-app
```

**Why rebuild?**
- New packages need to be installed in the container
- `node_modules` needs to be updated
- Build process may change with new dependencies

---

### 3. Environment Variables

**Scenario**: You modify `.env`, `docker-compose.yml` environment section

**Restart required (no rebuild needed):**

```bash
cd infrastructure
podman-compose up -d web-app
```

**For `NEXT_PUBLIC_*` variables:**
- These are embedded at build time
- Requires rebuild to take effect:

```bash
podman-compose build web-app
podman-compose up -d web-app
```

**Environment Variable Types in Next.js:**

| Variable Type | When Available | Restart Type |
|--------------|----------------|--------------|
| `NEXT_PUBLIC_*` | Browser & Server | Rebuild required |
| Regular env vars | Server only | Restart only |

---

### 4. Configuration Files

**Scenario**: You modify `next.config.js`, `tsconfig.json`, `tailwind.config.ts`

**Rebuild required:**

```bash
cd infrastructure
podman-compose build web-app
podman-compose up -d web-app
```

---

### 5. Database Schema Changes

**Scenario**: You modify Prisma schema

**No container restart needed:**

```bash
# Create migration
cd services/user-service  # or stream-service
pnpm prisma migrate dev --name your_migration_name

# Or apply existing migrations
pnpm prisma migrate deploy

# Regenerate Prisma Client
pnpm prisma generate
```

**If running in container:**

```bash
# Run migration inside container
podman exec -it streamvault-user-service pnpm prisma migrate deploy
```

---

### 6. Docker Compose Configuration

**Scenario**: You modify `docker-compose.yml` (services, networks, volumes)

**Restart required:**

```bash
cd infrastructure

# If you changed service configuration
podman-compose up -d <service-name>

# If you changed network/volume configuration
podman-compose down
podman-compose up -d
```

---

### 7. Dockerfile Changes

**Scenario**: You modify any `Dockerfile`

**Rebuild + restart required:**

```bash
cd infrastructure
podman-compose build <service-name>
podman-compose up -d <service-name>
```

---

### 8. Static Assets

**Scenario**: You add/modify files in `public/` directory

**Development Mode**:
- ❌ **No restart** - Next.js serves them directly

**Production Mode**:
- ✅ **Rebuild required** - Assets are bundled

```bash
cd infrastructure
podman-compose build web-app
podman-compose up -d web-app
```

---

### 9. Nginx Configuration

**Scenario**: You modify `infrastructure/docker/nginx/nginx.conf`

**Restart required:**

```bash
cd infrastructure
podman-compose restart nginx-rtmp

# Or rebuild if you changed Dockerfile
podman-compose build nginx-rtmp
podman-compose up -d nginx-rtmp
```

---

## 🚀 Best Practices

### Development Workflow

1. **Use hot reload** - Run `pnpm run dev` locally
2. **Install deps locally** - Run `pnpm install` in service directory
3. **Test in container** - Rebuild container before production deployment

```bash
# Development
cd web/streaming-app
pnpm install
pnpm run dev  # Hot reload enabled

# Before deployment - test in container
cd ../../infrastructure
podman-compose build web-app
podman-compose up -d web-app
```

---

### Production Deployment

1. **Always rebuild** after code changes
2. **Test locally** in container mode before deploying
3. **Use health checks** to verify service is ready

```bash
cd infrastructure

# Rebuild
podman-compose build web-app

# Start with health check
podman-compose up -d web-app

# Verify healthy
podman-compose ps | grep web-app
# Should show (healthy)

# Check logs
podman logs streamvault-web-app
```

---

## 🔍 Troubleshooting

### Changes Not Reflecting

**Problem**: Made code changes but don't see them

**Solutions**:

1. **Check if you rebuilt**:
   ```bash
   podman-compose build web-app
   podman-compose up -d web-app
   ```

2. **Check browser cache**:
   - Hard refresh: Cmd+Shift+R (Mac) or Ctrl+Shift+R (Windows)
   - Clear cache in DevTools

3. **Check container is running new build**:
   ```bash
   podman logs streamvault-web-app
   # Should show recent build timestamp
   ```

4. **Verify environment variables**:
   ```bash
   podman exec -it streamvault-web-app env | grep NEXT_PUBLIC
   ```

---

### Container Won't Start

**Problem**: Container fails to start after rebuild

**Solutions**:

1. **Check logs**:
   ```bash
   podman logs streamvault-web-app
   ```

2. **Check syntax errors**:
   - TypeScript errors
   - Configuration errors
   - Missing dependencies

3. **Try clean rebuild**:
   ```bash
   podman-compose down web-app
   podman-compose build --no-cache web-app
   podman-compose up -d web-app
   ```

4. **Check dependencies**:
   ```bash
   cd web/streaming-app
   rm -rf node_modules
   pnpm install
   cd ../../infrastructure
   podman-compose build web-app
   ```

---

### Performance Issues

**Problem**: Rebuilds are slow

**Solutions**:

1. **Use layer caching** - Don't use `--no-cache` unless needed

2. **Optimize Dockerfile**:
   - Put dependencies before code
   - Use multi-stage builds
   - Minimize layer size

3. **Build only what changed**:
   ```bash
   # Only rebuild one service
   podman-compose build web-app

   # Not all services
   # podman-compose build  # slower
   ```

---

## 📊 For the Current Situation

### What You Just Changed

✅ Added browser tracing code
✅ Updated package.json (6 new packages)
✅ Updated docker-compose.yml (new env var)
✅ Updated layout.tsx

### What You Need to Do

**If running in Docker (production mode):**

```bash
# 1. Rebuild the container (includes new packages & env vars)
cd infrastructure
podman-compose build web-app

# 2. Restart with new config
podman-compose up -d web-app

# 3. Verify it's healthy
podman-compose ps | grep web-app

# 4. Check logs for tracing initialization
podman logs streamvault-web-app | grep "OpenTelemetry"
# Should see: "Browser OpenTelemetry tracing initialized"
```

**If running locally (development mode):**

```bash
# 1. Install new packages
cd web/streaming-app
pnpm install

# 2. Restart dev server
# Press Ctrl+C to stop current server
pnpm run dev

# 3. Open browser and check console
# Should see: "Browser OpenTelemetry tracing initialized"
```

---

## 🎯 Summary

### Always Rebuild + Restart:
- ✅ package.json changes
- ✅ Dockerfile changes
- ✅ NEXT_PUBLIC_* env var changes
- ✅ Configuration file changes (next.config.js, etc.)

### Restart Only (No Rebuild):
- ✅ Regular env var changes (non-NEXT_PUBLIC)
- ✅ docker-compose.yml changes (ports, volumes, etc.)

### No Restart Needed:
- ❌ Code changes (in dev mode with hot reload)
- ❌ Database migrations
- ❌ Documentation updates

---

**Quick Command Reference:**

```bash
# Full rebuild (when in doubt)
cd infrastructure
podman-compose build web-app && podman-compose up -d web-app

# Just restart (env vars only)
podman-compose up -d web-app

# Check if healthy
podman-compose ps | grep web-app

# View logs
podman logs -f streamvault-web-app
```

---

**Last Updated**: 2024-12-29
