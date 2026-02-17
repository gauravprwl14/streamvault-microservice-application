#!/bin/bash

# StreamVault Load Testing Suite Runner
# Runs all load tests sequentially with proper spacing

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}StreamVault Load Testing Suite${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Check if k6 is installed
if ! command -v k6 &> /dev/null; then
    echo -e "${RED}Error: k6 is not installed${NC}"
    echo -e "${YELLOW}Please install k6: brew install k6${NC}"
    exit 1
fi

# Check if services are running
echo -e "${YELLOW}Checking if services are running...${NC}"
if ! curl -s http://localhost:3010/api/health > /dev/null; then
    echo -e "${RED}Error: User Service is not running${NC}"
    echo -e "${YELLOW}Please start services: cd infrastructure && podman-compose up -d${NC}"
    exit 1
fi

if ! curl -s http://localhost:3011/api/health > /dev/null; then
    echo -e "${RED}Error: Stream Service is not running${NC}"
    echo -e "${YELLOW}Please start services: cd infrastructure && podman-compose up -d${NC}"
    exit 1
fi

if ! curl -s http://localhost:3012/api/health > /dev/null; then
    echo -e "${RED}Error: Chat Service is not running${NC}"
    echo -e "${YELLOW}Please start services: cd infrastructure && podman-compose up -d${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Services are running${NC}"
echo ""

# Function to run a test
run_test() {
    local test_name=$1
    local test_file=$2
    local wait_time=$3

    echo -e "${BLUE}========================================${NC}"
    echo -e "${GREEN}Running: ${test_name}${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""

    k6 run "$test_file"

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ ${test_name} completed successfully${NC}"
    else
        echo -e "${RED}✗ ${test_name} failed${NC}"
    fi

    if [ "$wait_time" -gt 0 ]; then
        echo -e "${YELLOW}Waiting ${wait_time} seconds before next test...${NC}"
        sleep "$wait_time"
    fi

    echo ""
}

# Run tests sequentially
run_test "1. Authentication Load Test" "auth-load-test.js" 30
run_test "2. Read-Heavy Load Test (Database Replicas)" "stream-read-test.js" 60
run_test "3. Write-Heavy Load Test (Database Master)" "stream-write-test.js" 60
run_test "4. Mixed Workload Test (Production Simulation)" "mixed-workload-test.js" 60
run_test "5. Chat WebSocket Load Test" "chat-websocket-test.js" 60
run_test "6. Chat HTTP API Load Test" "chat-http-test.js" 0

echo -e "${BLUE}========================================${NC}"
echo -e "${GREEN}All load tests completed!${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo -e "1. Review Grafana dashboards: ${BLUE}http://localhost:3001${NC}"
echo -e "2. Check Jaeger traces: ${BLUE}http://localhost:16686${NC}"
echo -e "3. Analyze Prometheus metrics: ${BLUE}http://localhost:9090${NC}"
echo ""
echo -e "${GREEN}Happy testing! 🚀${NC}"
