#!/bin/bash
set -e

echo "Starting PostgreSQL replica setup..."

# Wait for master database to be ready
echo "Waiting for master database to be ready..."
until pg_isready -h postgres-master -p 5432 -U streamvault; do
  echo "Master is not ready yet, waiting..."
  sleep 2
done
echo "Master database is ready!"

# Clear data directory if it has any initialization files from the image
if [ -d "/var/lib/postgresql/data" ] && [ "$(ls -A /var/lib/postgresql/data)" ]; then
  echo "Clearing existing data directory..."
  rm -rf /var/lib/postgresql/data/*
fi

# Create base backup from master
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

echo "Base backup completed successfully!"

# Copy replica configuration
echo "Copying replica configuration..."
cp /postgresql-replica.conf /var/lib/postgresql/data/postgresql.conf

# Set proper permissions
chown -R postgres:postgres /var/lib/postgresql/data
chmod 700 /var/lib/postgresql/data

echo "Starting PostgreSQL replica server..."
exec su-exec postgres postgres
