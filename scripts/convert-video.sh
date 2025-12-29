#!/bin/bash

# Video Conversion Script for StreamVault
# Converts MKV (or other formats) to MP4 or HLS for web streaming
# Usage: ./convert-video.sh <input_file> [output_format]
# output_format: mp4 (default) or hls

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default paths
STORAGE_DIR="${STORAGE_DIR:-./infrastructure/storage}"
VIDEOS_DIR="${STORAGE_DIR}/videos"
PROCESSED_DIR="${STORAGE_DIR}/processed"
HLS_DIR="${PROCESSED_DIR}/hls"

# Check if ffmpeg is installed
if ! command -v ffmpeg &> /dev/null; then
    echo -e "${RED}Error: ffmpeg is not installed${NC}"
    echo "Install it with:"
    echo "  macOS: brew install ffmpeg"
    echo "  Ubuntu: sudo apt-get install ffmpeg"
    echo "  CentOS: sudo yum install ffmpeg"
    exit 1
fi

# Check arguments
if [ -z "$1" ]; then
    echo -e "${RED}Error: No input file specified${NC}"
    echo "Usage: $0 <input_file> [output_format]"
    echo "  output_format: mp4 (default) or hls"
    echo ""
    echo "Examples:"
    echo "  $0 ./infrastructure/storage/videos/movie.mkv"
    echo "  $0 ./infrastructure/storage/videos/movie.mkv mp4"
    echo "  $0 ./infrastructure/storage/videos/movie.mkv hls"
    exit 1
fi

INPUT_FILE="$1"
OUTPUT_FORMAT="${2:-mp4}"

# Check if input file exists
if [ ! -f "$INPUT_FILE" ]; then
    echo -e "${RED}Error: Input file not found: $INPUT_FILE${NC}"
    exit 1
fi

# Get file info
FILENAME=$(basename "$INPUT_FILE")
BASENAME="${FILENAME%.*}"

# Create output directories
mkdir -p "$PROCESSED_DIR"

echo -e "${GREEN}Starting video conversion...${NC}"
echo "Input: $INPUT_FILE"
echo "Format: $OUTPUT_FORMAT"
echo ""

# Convert based on format
if [ "$OUTPUT_FORMAT" = "mp4" ]; then
    OUTPUT_FILE="${VIDEOS_DIR}/${BASENAME}.mp4"

    echo -e "${YELLOW}Converting to MP4...${NC}"
    echo "Output: $OUTPUT_FILE"

    # Convert to MP4 with web-optimized settings
    ffmpeg -i "$INPUT_FILE" \
        -c:v libx264 \
        -preset medium \
        -crf 23 \
        -c:a aac \
        -b:a 128k \
        -movflags +faststart \
        -y \
        "$OUTPUT_FILE"

    echo -e "${GREEN}✓ Conversion complete!${NC}"
    echo "Output file: $OUTPUT_FILE"

    # Get file size
    SIZE=$(du -h "$OUTPUT_FILE" | cut -f1)
    echo "File size: $SIZE"

    # Update database record (optional - you can uncomment this if you want)
    # echo ""
    # echo -e "${YELLOW}Note: Remember to update the database record to point to the new file:${NC}"
    # echo "  videoUrl: http://localhost:8080/videos/${BASENAME}.mp4"

elif [ "$OUTPUT_FORMAT" = "hls" ]; then
    mkdir -p "$HLS_DIR"
    OUTPUT_DIR="${HLS_DIR}/${BASENAME}"
    mkdir -p "$OUTPUT_DIR"
    OUTPUT_FILE="${OUTPUT_DIR}/playlist.m3u8"

    echo -e "${YELLOW}Converting to HLS...${NC}"
    echo "Output: $OUTPUT_DIR"

    # Convert to HLS with multiple quality levels
    ffmpeg -i "$INPUT_FILE" \
        -c:v libx264 \
        -preset medium \
        -crf 23 \
        -c:a aac \
        -b:a 128k \
        -f hls \
        -hls_time 10 \
        -hls_list_size 0 \
        -hls_segment_filename "${OUTPUT_DIR}/segment_%03d.ts" \
        -y \
        "$OUTPUT_FILE"

    echo -e "${GREEN}✓ Conversion complete!${NC}"
    echo "Output directory: $OUTPUT_DIR"
    echo "Playlist file: $OUTPUT_FILE"

    # Count segments
    SEGMENTS=$(ls -1 "${OUTPUT_DIR}"/segment_*.ts 2>/dev/null | wc -l)
    echo "HLS segments: $SEGMENTS"

    # Get total size
    SIZE=$(du -sh "$OUTPUT_DIR" | cut -f1)
    echo "Total size: $SIZE"

    echo ""
    echo -e "${YELLOW}Note: Remember to update the database record:${NC}"
    echo "  hlsUrl: http://localhost:8080/hls/${BASENAME}/playlist.m3u8"

else
    echo -e "${RED}Error: Invalid output format: $OUTPUT_FORMAT${NC}"
    echo "Supported formats: mp4, hls"
    exit 1
fi

echo ""
echo -e "${GREEN}All done!${NC}"
