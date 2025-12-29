# Video Streaming and Tracing Setup Guide

## Summary

This guide covers the setup for:
1. **Video conversion** - Converting MKV files to browser-compatible formats
2. **Browser tracing** - OpenTelemetry instrumentation for the web app

## Problem Analysis

### 1. Video Playback Issue

**Error:** `VIDEOJS: ERROR: (CODE:4 MEDIA_ERR_SRC_NOT_SUPPORTED) No compatible source was found for this media`

**Root Cause:**
- The video file is in MKV format (`raat-akeli-hai-2025.mkv`)
- Browsers don't support MKV playback natively
- Video.js cannot play MKV files without proper codecs

**Solution:** Convert MKV to MP4 or HLS format

### 2. Missing Web App Traces in Jaeger

**Issue:** No traces from the web app visible in Jaeger

**Root Cause:**
- The existing OpenTelemetry setup (`instrumentation.ts`) only works for Next.js server-side (Node.js)
- Browser/client-side code (where VideoPlayer runs) wasn't instrumented

**Solution:** Added browser-side OpenTelemetry instrumentation

---

## What Was Added

### 1. Video Conversion Scripts

Created two scripts in the `scripts/` directory:

#### `convert-video.sh`
Converts a single video file to MP4 or HLS format.

**Features:**
- ✅ Converts to MP4 (H.264 video, AAC audio)
- ✅ Web-optimized with fast-start enabled
- ✅ Converts to HLS with adaptive streaming
- ✅ Automatic directory management
- ✅ Progress indicators and file size reporting

#### `convert-all-videos.sh`
Batch converts all MKV files in the videos directory.

**Location:** `scripts/`

See `scripts/README.md` for detailed usage instructions.

### 2. Browser-Side Tracing

Added OpenTelemetry browser instrumentation:

#### New Files Created:
1. **`web/streaming-app/lib/tracing-browser.ts`**
   - Browser tracing configuration
   - Auto-instrumentation for fetch, XHR, clicks, and page loads
   - Sends traces via HTTP to OTEL collector

2. **`web/streaming-app/components/BrowserTracingProvider.tsx`**
   - React component that initializes tracing
   - Runs once on app mount

#### Modified Files:
1. **`web/streaming-app/app/layout.tsx`**
   - Added `<BrowserTracingProvider />` component

2. **`web/streaming-app/package.json`**
   - Added browser tracing dependencies:
     - `@opentelemetry/sdk-trace-web`
     - `@opentelemetry/exporter-trace-otlp-http`
     - `@opentelemetry/auto-instrumentations-web`
     - `@opentelemetry/context-zone`

3. **`infrastructure/docker-compose.yml`**
   - Added `NEXT_PUBLIC_OTEL_EXPORTER_URL: http://localhost:4318/v1/traces`

4. **`web/streaming-app/.env.local.example`**
   - Environment variable documentation

---

## Setup Instructions

### Step 1: Install ffmpeg

Video conversion requires ffmpeg. Install it for your platform:

```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt-get install ffmpeg

# CentOS/RHEL
sudo yum install ffmpeg
```

Verify installation:
```bash
ffmpeg -version
```

### Step 2: Convert the Video

Convert the MKV file to MP4:

```bash
./scripts/convert-video.sh ./infrastructure/storage/videos/raat-akeli-hai-2025.mkv mp4
```

This will create: `./infrastructure/storage/videos/raat-akeli-hai-2025.mp4`

**Alternative:** Convert to HLS for adaptive streaming:
```bash
./scripts/convert-video.sh ./infrastructure/storage/videos/raat-akeli-hai-2025.mkv hls
```

### Step 3: Update Database

Update the stream record to use the new MP4 file.

**Option A: Via SQL**
```sql
UPDATE streams
SET video_url = 'http://localhost:8080/videos/raat-akeli-hai-2025.mp4'
WHERE id = 'vod-raat-akeli-hai-2025';
```

**Option B: Via API**
```bash
curl -X PATCH http://localhost:3011/api/streams/vod-raat-akeli-hai-2025 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "videoUrl": "http://localhost:8080/videos/raat-akeli-hai-2025.mp4"
  }'
```

### Step 4: Rebuild Web App

Rebuild the web app with the new tracing dependencies:

```bash
cd infrastructure
podman-compose build web-app
podman-compose up -d web-app
```

Or if you're running locally:
```bash
cd web/streaming-app
pnpm install
pnpm run dev
```

### Step 5: Test Video Playback

1. Open browser to: `http://localhost:3000`
2. Navigate to the stream: `http://localhost:3000/watch/vod-raat-akeli-hai-2025`
3. Video should now play without errors

### Step 6: Verify Browser Traces

1. Open Jaeger UI: `http://localhost:16686`
2. Select service: `web-app-browser`
3. Click "Find Traces"
4. You should see traces for:
   - Page loads
   - API calls (fetch requests)
   - User interactions (clicks)

---

## Architecture

### Video Serving Flow

```
Browser
  ↓ (requests video)
nginx-rtmp:8080
  ↓ (serves from)
/infrastructure/storage/videos/
  ↓ (contains)
raat-akeli-hai-2025.mp4 ← Converted from MKV
```

### Tracing Flow

```
┌─────────────────────────────────────────────┐
│  Browser (web-app-browser)                  │
│  - Fetch requests                           │
│  - Page loads                               │
│  - User clicks                              │
└─────────────┬───────────────────────────────┘
              │ HTTP (4318)
              ↓
┌─────────────────────────────────────────────┐
│  OTEL Collector (otel-collector:4318)       │
│  - Receives browser traces via HTTP         │
│  - Receives server traces via gRPC (4317)   │
└─────────────┬───────────────────────────────┘
              │
              ↓
┌─────────────────────────────────────────────┐
│  Jaeger (jaeger:16686)                      │
│  - Stores and displays all traces           │
│  Services:                                  │
│    - web-app-browser (NEW)                  │
│    - user-service                           │
│    - stream-service                         │
└─────────────────────────────────────────────┘
```

### Server vs Browser Tracing

| Aspect | Server-Side | Browser-Side |
|--------|-------------|--------------|
| **File** | `instrumentation.ts` | `lib/tracing-browser.ts` |
| **Protocol** | gRPC (port 4317) | HTTP (port 4318) |
| **Service Name** | `web-app` | `web-app-browser` |
| **Tracks** | Next.js API routes, server components | Fetch, XHR, page loads, clicks |
| **Environment** | Node.js runtime | Browser |

---

## Troubleshooting

### Video Still Not Playing

1. **Check file exists:**
   ```bash
   ls -lh infrastructure/storage/videos/raat-akeli-hai-2025.mp4
   ```

2. **Check nginx is serving it:**
   ```bash
   curl -I http://localhost:8080/videos/raat-akeli-hai-2025.mp4
   ```
   Should return `HTTP/1.1 200 OK`

3. **Check browser console** for errors

4. **Verify database record:**
   ```bash
   curl http://localhost:3011/api/streams/vod-raat-akeli-hai-2025 | python3 -m json.tool
   ```

### No Browser Traces in Jaeger

1. **Check web app is running:**
   ```bash
   podman logs streamvault-web-app
   ```
   Should show: `Browser OpenTelemetry tracing initialized`

2. **Check OTEL collector:**
   ```bash
   curl http://localhost:4318/v1/traces
   ```

3. **Check browser console** for tracing errors

4. **Verify CORS:** Browser may block requests if CORS isn't configured

### ffmpeg Errors

1. **Check ffmpeg installation:**
   ```bash
   which ffmpeg
   ffmpeg -version
   ```

2. **For "codec not found" errors:** Install full ffmpeg build
   ```bash
   # macOS
   brew reinstall ffmpeg --with-all-codecs
   ```

---

## Next Steps

### Optimize Video Delivery

Consider adding:
1. **Multiple quality levels** (HLS with adaptive bitrate)
2. **Thumbnails** for video previews
3. **CDN** for video distribution
4. **Video transcoding service** for automatic conversion on upload

### Enhanced Tracing

Consider adding:
1. **Custom spans** for specific operations
2. **Performance metrics** (Core Web Vitals)
3. **Error tracking** with detailed stack traces
4. **User session tracking**

### Database Updates

Create a migration or script to:
1. Automatically update video URLs after conversion
2. Store both MKV and MP4/HLS URLs
3. Track video metadata (duration, size, format)

---

## Files Modified/Created

### Created:
- ✅ `scripts/convert-video.sh`
- ✅ `scripts/convert-all-videos.sh`
- ✅ `scripts/README.md`
- ✅ `web/streaming-app/lib/tracing-browser.ts`
- ✅ `web/streaming-app/components/BrowserTracingProvider.tsx`
- ✅ `web/streaming-app/.env.local.example`
- ✅ `TRACING_AND_VIDEO_SETUP.md` (this file)

### Modified:
- ✅ `web/streaming-app/package.json` (added browser tracing deps)
- ✅ `web/streaming-app/app/layout.tsx` (added BrowserTracingProvider)
- ✅ `infrastructure/docker-compose.yml` (added NEXT_PUBLIC_OTEL_EXPORTER_URL)

---

## Quick Reference

### Convert Video
```bash
./scripts/convert-video.sh ./infrastructure/storage/videos/raat-akeli-hai-2025.mkv mp4
```

### Update Database
```bash
# Get auth token first
TOKEN=$(curl -s -X POST http://localhost:3010/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"newuser@example.com","password":"password123","tenantId":"tenant-001"}' \
  | python3 -c "import sys, json; print(json.load(sys.stdin)['data']['accessToken'])")

# Update stream
curl -X PATCH http://localhost:3011/api/streams/vod-raat-akeli-hai-2025 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"videoUrl": "http://localhost:8080/videos/raat-akeli-hai-2025.mp4"}'
```

### Rebuild Web App
```bash
cd infrastructure
podman-compose build web-app
podman-compose up -d web-app
```

### Check Services
- **Web App:** http://localhost:3000
- **Jaeger UI:** http://localhost:16686
- **Stream API:** http://localhost:3011/api/docs
- **Video File:** http://localhost:8080/videos/raat-akeli-hai-2025.mp4
