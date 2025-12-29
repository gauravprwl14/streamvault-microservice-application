#!/bin/bash
set -e

echo "Waiting for master database to be ready..."
until pg_isready -h postgres-master -p 5432 -U streamvault; do
  sleep 2
done

echo "Creating base backup from master..."
PGPASSWORD=replicator123 pg_basebackup \
  -h postgres-master \
  -D /var/lib/postgresql/data \
  -U replicator \
  -v \
  -P \
  -X stream \
  -c fast \
  -R

echo "Replica initialized successfully"
