# Video Conversion Scripts

This directory contains scripts for converting video files to web-compatible formats.

## Requirements

- **ffmpeg** must be installed on your system

### Install ffmpeg

```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt-get install ffmpeg

# CentOS/RHEL
sudo yum install ffmpeg

# Windows (using Chocolatey)
choco install ffmpeg
```

## Scripts

### 1. convert-video.sh

Converts a single video file to MP4 or HLS format.

**Usage:**
```bash
./scripts/convert-video.sh <input_file> [output_format]
```

**Parameters:**
- `input_file`: Path to the video file (e.g., `./infrastructure/storage/videos/movie.mkv`)
- `output_format`: Either `mp4` (default) or `hls`

**Examples:**

```bash
# Convert to MP4 (default)
./scripts/convert-video.sh ./infrastructure/storage/videos/raat-akeli-hai-2025.mkv

# Convert to MP4 (explicit)
./scripts/convert-video.sh ./infrastructure/storage/videos/raat-akeli-hai-2025.mkv mp4

# Convert to HLS for adaptive streaming
./scripts/convert-video.sh ./infrastructure/storage/videos/raat-akeli-hai-2025.mkv hls
```

**Output:**
- **MP4**: Creates an optimized MP4 file in `infrastructure/storage/videos/`
  - Web-optimized with H.264 video codec
  - AAC audio codec
  - Fast-start enabled for progressive streaming

- **HLS**: Creates HLS playlist and segments in `infrastructure/storage/processed/hls/<video-name>/`
  - Generates `.m3u8` playlist file
  - Creates `.ts` segment files
  - 10-second segments for smooth playback

### 2. convert-all-videos.sh

Batch converts all MKV files in the videos directory.

**Usage:**
```bash
./scripts/convert-all-videos.sh [format]
```

**Parameters:**
- `format`: Either `mp4` (default) or `hls`

**Examples:**

```bash
# Convert all MKV files to MP4
./scripts/convert-all-videos.sh

# Convert all MKV files to HLS
./scripts/convert-all-videos.sh hls
```

## After Conversion

### For MP4 Videos

Update your stream record in the database:
```sql
UPDATE streams
SET video_url = 'http://localhost:8080/videos/<filename>.mp4'
WHERE id = '<stream-id>';
```

Or use the API:
```bash
curl -X PATCH http://localhost:3011/api/streams/<stream-id> \
  -H "Content-Type: application/json" \
  -d '{"videoUrl": "http://localhost:8080/videos/<filename>.mp4"}'
```

### For HLS Videos

Update your stream record:
```sql
UPDATE streams
SET hls_url = 'http://localhost:8080/hls/<filename>/playlist.m3u8'
WHERE id = '<stream-id>';
```

Or use the API:
```bash
curl -X PATCH http://localhost:3011/api/streams/<stream-id> \
  -H "Content-Type: application/json" \
  -d '{"hlsUrl": "http://localhost:8080/hls/<filename>/playlist.m3u8"}'
```

## Troubleshooting

### ffmpeg not found
Make sure ffmpeg is installed and in your PATH:
```bash
which ffmpeg
ffmpeg -version
```

### Permission denied
Make the scripts executable:
```bash
chmod +x scripts/convert-video.sh
chmod +x scripts/convert-all-videos.sh
```

### Video not playing after conversion
- Check that the nginx-rtmp container is running
- Verify the file exists in the correct directory
- Check browser console for errors
- Ensure the video URL is correct in your database

## Video Format Comparison

| Format | Pros | Cons | Best For |
|--------|------|------|----------|
| **MP4** | ✅ Universal browser support<br>✅ Simple to use<br>✅ Lower server load | ❌ No adaptive quality<br>❌ Larger initial load | Small files, simple playback |
| **HLS** | ✅ Adaptive bitrate streaming<br>✅ Better for slow connections<br>✅ Industry standard | ❌ More complex<br>❌ More files to manage | Live streams, large files, varying network conditions |

## Configuration

The scripts use these default paths (configurable via environment variables):

- `STORAGE_DIR`: `./infrastructure/storage`
- `VIDEOS_DIR`: `${STORAGE_DIR}/videos`
- `PROCESSED_DIR`: `${STORAGE_DIR}/processed`
- `HLS_DIR`: `${PROCESSED_DIR}/hls`

To change paths:
```bash
STORAGE_DIR=/custom/path ./scripts/convert-video.sh input.mkv
```
