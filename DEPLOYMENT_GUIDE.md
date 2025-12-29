# StreamVault - Complete Deployment Guide

This guide will help you deploy and test the complete StreamVault platform.

## 🚀 Quick Start

### 1. Start Infrastructure Services

```bash
cd infrastructure
podman-compose up -d
```

This starts:
- PostgreSQL (Master + 2 Replicas)
- PgBouncer (Connection Pooling)
- Redis (3 nodes)
- RabbitMQ
- Nginx-RTMP (RTMP Server + HLS)
- OpenTelemetry Collector
- Jaeger, Prometheus, Grafana, Loki

### 2. Verify Services are Running

```bash
podman-compose ps
```

All services should show as "Up" and "healthy" (except OTEL collector which is optional).

### 3. Check Service Health

```bash
# User Service
curl http://localhost:3010/api/health

# Stream Service
curl http://localhost:3011/api/health
```

Both should return `{"status": "ok", ...}`

### 4. Start Frontend Web App

```bash
cd ../web/streaming-app
pnpm install
pnpm dev
```

Frontend will be available at: http://localhost:3000

## 📊 Service URLs

| Service | URL | Credentials |
|---------|-----|-------------|
| **Frontend App** | http://localhost:3000 | - |
| **User Service API** | http://localhost:3010/api | - |
| **User Service Docs** | http://localhost:3010/api/docs | - |
| **Stream Service API** | http://localhost:3011/api | - |
| **Stream Service Docs** | http://localhost:3011/api/docs | - |
| **Grafana** | http://localhost:3001 | admin / admin123 |
| **Jaeger UI** | http://localhost:16686 | - |
| **Prometheus** | http://localhost:9090 | - |
| **RabbitMQ UI** | http://localhost:15672 | admin / admin123 |
| **PostgreSQL** | localhost:5432 | streamvault / streamvault123 |
| **HLS Streams** | http://localhost:8080/hls | - |

## 🎯 Complete End-to-End Test

### Step 1: Register a New User

1. Open browser: http://localhost:3000
2. Click "Login" in top-right
3. Click "Don't have an account? Register"
4. Fill in:
   - Username: `teststreamer`
   - Email: `test@example.com`
   - Password: `SecurePass123@`
5. Click "Register"

You should be logged in and redirected to the home page.

### Step 2: Create a Stream

1. Click "Create Stream" button
2. Fill in:
   - Title: `My First Live Stream`
   - Description: `Testing the platform!`
   - Quality: `High (720p)`
3. Click "Create Stream"

You'll be redirected to the watch page with your stream details.

### Step 3: Start Streaming with OBS

1. Download OBS Studio: https://obsproject.com/download
2. Open OBS Studio
3. Go to **Settings** → **Stream**
4. Set:
   - Service: **Custom**
   - Server: `rtmp://localhost:1935/live`
   - Stream Key: (copy from the watch page)
5. Click **OK**
6. Click **Start Streaming**

### Step 4: Watch the Stream

1. The watch page should now show "LIVE"
2. Video player will start playing automatically
3. Open another browser tab/window
4. Go to http://localhost:3000
5. You should see your stream in the "Live Now" section
6. Viewer count should update

### Step 5: Test Viewer Tracking

1. Open multiple browser tabs to the watch page
2. Viewer count should increase
3. Close tabs - viewer count should decrease

## 🔍 Testing API Endpoints

### Test User Service

```bash
# Register a user
curl -X POST http://localhost:3010/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "api-test@example.com",
    "username": "apitest",
    "password": "SecurePass123@",
    "tenantId": "tenant-001"
  }'

# Save the accessToken from response

# Login
curl -X POST http://localhost:3010/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "api-test@example.com",
    "password": "SecurePass123@",
    "tenantId": "tenant-001"
  }'
```

### Test Stream Service

```bash
# Set your access token
TOKEN="your-access-token-here"

# Create a stream
curl -X POST http://localhost:3011/api/streams \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "title": "API Test Stream",
    "description": "Created via API",
    "userId": "your-user-id",
    "tenantId": "tenant-001"
  }'

# List all streams
curl http://localhost:3011/api/streams

# Get live streams only
curl "http://localhost:3011/api/streams?status=LIVE"
```

## 🛠️ Troubleshooting

### Issue: Stream Service Won't Start

**Solution:**
```bash
cd infrastructure
podman-compose logs stream-service
```

Check for database connection errors. Ensure PostgreSQL is running:
```bash
podman ps | grep postgres
```

### Issue: Video Player Shows "Stream is IDLE"

**Possible Causes:**
1. OBS not streaming yet - Click "Start Streaming" in OBS
2. Wrong stream key - Verify stream key matches
3. RTMP server not running - Check nginx-rtmp container

**Debug:**
```bash
# Check if RTMP is receiving the stream
curl http://localhost:8080/stat
```

### Issue: Authentication Failed

**Solution:**
1. Check User Service is running: `curl http://localhost:3010/api/health`
2. Clear browser cache and cookies
3. Try registering a new account

### Issue: HLS Stream Not Playing

**Debug:**
```bash
# Check if HLS files are being generated
ls -la /tmp/hls/  # Inside nginx-rtmp container

# Check nginx-rtmp logs
podman logs streamvault-nginx-rtmp
```

### Issue: Database Connection Failed

**Solution:**
```bash
# Restart PostgreSQL
podman-compose restart postgres-master

# Check PostgreSQL logs
podman logs streamvault-postgres-master

# Test connection manually
PGPASSWORD=streamvault123 psql -h localhost -p 5432 -U streamvault -d streamvault
```

## 📈 Monitoring & Observability

### View Traces in Jaeger

1. Open http://localhost:16686
2. Select service: `stream-service` or `user-service`
3. Click "Find Traces"
4. View request traces and performance

### View Metrics in Prometheus

1. Open http://localhost:9090
2. Try these queries:
   - `http_requests_total`
   - `stream_viewer_count`
   - `db_query_duration`

### View Dashboards in Grafana

1. Open http://localhost:3001
2. Login: admin / admin123
3. Create dashboards for your metrics

## 🧹 Cleanup

### Stop All Services

```bash
cd infrastructure
podman-compose down
```

### Remove All Data (Including Database)

```bash
podman-compose down -v
```

### Stop Frontend

Press `Ctrl+C` in the terminal running `pnpm dev`

## 🎉 Success Criteria

You've successfully deployed StreamVault if:

- ✅ All infrastructure services are running and healthy
- ✅ User Service responds to API calls
- ✅ Stream Service responds to API calls
- ✅ Frontend loads at http://localhost:3000
- ✅ You can register and login
- ✅ You can create a stream
- ✅ OBS connects and starts streaming
- ✅ Video plays in the web player
- ✅ Viewer count updates correctly

## 📝 Next Steps

1. **Add More Features**:
   - Chat system with WebSocket
   - Stream recording
   - Analytics dashboard
   - User profiles with avatars

2. **Improve Performance**:
   - Add Redis caching
   - Implement CDN for HLS
   - Optimize database queries

3. **Production Deployment**:
   - Set up SSL/TLS
   - Configure domain names
   - Set up CI/CD pipeline
   - Add monitoring alerts

## 🆘 Need Help?

- Check service logs: `podman-compose logs [service-name]`
- Review CHANGELOG.md for known issues
- Check API documentation at /api/docs endpoints
- Verify all prerequisites are installed

Happy Streaming! 🎬
