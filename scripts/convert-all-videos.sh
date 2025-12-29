#!/bin/bash

# Batch Video Conversion Script
# Converts all MKV files in the videos directory to MP4
# Usage: ./convert-all-videos.sh [mp4|hls]

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VIDEOS_DIR="${SCRIPT_DIR}/../infrastructure/storage/videos"
FORMAT="${1:-mp4}"

echo -e "${GREEN}Batch Video Conversion${NC}"
echo "Format: $FORMAT"
echo "Directory: $VIDEOS_DIR"
echo ""

# Find all MKV files
MKV_FILES=$(find "$VIDEOS_DIR" -name "*.mkv" -type f)

if [ -z "$MKV_FILES" ]; then
    echo "No MKV files found in $VIDEOS_DIR"
    exit 0
fi

# Count files
COUNT=$(echo "$MKV_FILES" | wc -l | xargs)
echo -e "${YELLOW}Found $COUNT MKV file(s) to convert${NC}"
echo ""

# Convert each file
INDEX=1
echo "$MKV_FILES" | while IFS= read -r file; do
    echo "[$INDEX/$COUNT] Converting: $(basename "$file")"
    "$SCRIPT_DIR/convert-video.sh" "$file" "$FORMAT"
    echo ""
    INDEX=$((INDEX + 1))
done

echo -e "${GREEN}All conversions complete!${NC}"
