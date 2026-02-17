#!/bin/sh
set -e

echo "=== Redis Cluster Initialization Script ==="
echo "Waiting for Redis nodes to be ready..."

# Wait for all nodes to be available
wait_for_redis() {
  local host=$1
  local port=$2
  local max_attempts=30
  local attempt=1

  while [ $attempt -le $max_attempts ]; do
    if redis-cli -h "$host" -p "$port" ping > /dev/null 2>&1; then
      echo "✓ $host:$port is ready"
      return 0
    fi
    echo "Waiting for $host:$port (attempt $attempt/$max_attempts)..."
    sleep 2
    attempt=$((attempt + 1))
  done

  echo "✗ Failed to connect to $host:$port after $max_attempts attempts"
  return 1
}

# Check if cluster is already initialized
check_cluster_status() {
  local host=$1
  local port=$2

  local cluster_state=$(redis-cli -h "$host" -p "$port" cluster info 2>/dev/null | grep cluster_state | cut -d: -f2 | tr -d '\r\n ')

  if [ "$cluster_state" = "ok" ]; then
    echo "✓ Cluster is already initialized and healthy"
    return 0
  fi
  return 1
}

# Wait for all nodes
echo ""
echo "Step 1: Checking Redis node availability..."
wait_for_redis redis-node1 6379
wait_for_redis redis-node2 6380
wait_for_redis redis-node3 6381

echo ""
echo "Step 2: Checking cluster status..."

# Check if cluster is already configured
if check_cluster_status redis-node1 6379; then
  echo ""
  echo "=== Cluster Information ==="
  redis-cli -h redis-node1 -p 6379 cluster info
  echo ""
  echo "=== Cluster Nodes ==="
  redis-cli -h redis-node1 -p 6379 cluster nodes
  exit 0
fi

echo ""
echo "Step 3: Creating Redis cluster..."
echo "Creating cluster with 3 master nodes (no replicas for development)..."

# Create the cluster
redis-cli --cluster create \
  redis-node1:6379 \
  redis-node2:6380 \
  redis-node3:6381 \
  --cluster-replicas 0 \
  --cluster-yes

# Wait a moment for the cluster to stabilize
sleep 5

echo ""
echo "Step 4: Verifying cluster setup..."

# Verify cluster status
if check_cluster_status redis-node1 6379; then
  echo ""
  echo "=== Cluster Successfully Initialized ==="
  echo ""
  echo "Cluster Information:"
  redis-cli -h redis-node1 -p 6379 cluster info | head -10
  echo ""
  echo "Cluster Nodes:"
  redis-cli -h redis-node1 -p 6379 cluster nodes
  echo ""
  echo "Slot Distribution:"
  redis-cli -h redis-node1 -p 6379 cluster slots
  echo ""
  echo "✓ Redis cluster is ready!"
  exit 0
else
  echo "✗ Cluster initialization failed!"
  echo "Debug info:"
  redis-cli -h redis-node1 -p 6379 cluster info
  exit 1
fi
