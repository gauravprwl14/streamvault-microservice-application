#!/bin/bash

# Update video URL in database
# Usage: ./update-video-url.sh <stream-id> <new-video-url>

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

STREAM_ID="${1}"
NEW_VIDEO_URL="${2}"
STREAM_SERVICE_URL="${STREAM_SERVICE_URL:-http://localhost:3011/api}"

if [ -z "$STREAM_ID" ] || [ -z "$NEW_VIDEO_URL" ]; then
    echo -e "${RED}Error: Missing arguments${NC}"
    echo "Usage: $0 <stream-id> <new-video-url>"
    echo ""
    echo "Example:"
    echo "  $0 vod-raat-akeli-hai-2025 'http://localhost:8080/videos/raat-akeli-hai-2025.mp4'"
    exit 1
fi

echo -e "${YELLOW}Updating stream video URL...${NC}"
echo "Stream ID: $STREAM_ID"
echo "New URL: $NEW_VIDEO_URL"
echo ""

# Get auth token (you'll need to login first)
echo -e "${YELLOW}Note: This requires authentication.${NC}"
echo "Please provide your access token:"
read -s TOKEN

if [ -z "$TOKEN" ]; then
    echo -e "${RED}Error: No token provided${NC}"
    exit 1
fi

# Update the stream
RESPONSE=$(curl -s -w "\n%{http_code}" -X PATCH "${STREAM_SERVICE_URL}/streams/${STREAM_ID}" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d "{\"videoUrl\": \"${NEW_VIDEO_URL}\"}")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✓ Video URL updated successfully!${NC}"
    echo ""
    echo "Response:"
    echo "$BODY" | python3 -m json.tool || echo "$BODY"
else
    echo -e "${RED}✗ Failed to update video URL${NC}"
    echo "HTTP Code: $HTTP_CODE"
    echo "Response: $BODY"
    exit 1
fi
