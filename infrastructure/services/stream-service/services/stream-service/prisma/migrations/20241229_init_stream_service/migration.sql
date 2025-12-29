-- CreateEnum
CREATE TYPE "StreamStatus" AS ENUM ('IDLE', 'LIVE', 'ENDED', 'CANCELLED', 'FAILED');

-- CreateEnum
CREATE TYPE "QualityPreset" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'ULTRA');

-- CreateTable
CREATE TABLE "streams" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "thumbnail" TEXT,
    "streamKey" VARCHAR(64) NOT NULL,
    "rtmpUrl" TEXT,
    "hlsUrl" TEXT,
    "quality" "QualityPreset" NOT NULL DEFAULT 'HIGH',
    "userId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "status" "StreamStatus" NOT NULL DEFAULT 'IDLE',
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "viewerCount" INTEGER NOT NULL DEFAULT 0,
    "peakViewers" INTEGER NOT NULL DEFAULT 0,
    "totalViews" INTEGER NOT NULL DEFAULT 0,
    "duration" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "streams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stream_viewers" (
    "id" TEXT NOT NULL,
    "streamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "duration" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "stream_viewers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stream_analytics" (
    "id" TEXT NOT NULL,
    "streamId" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "viewerCount" INTEGER NOT NULL DEFAULT 0,
    "bitrate" INTEGER,
    "framerate" INTEGER,
    "resolution" TEXT,

    CONSTRAINT "stream_analytics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "streams_streamKey_key" ON "streams"("streamKey");

-- CreateIndex
CREATE INDEX "streams_userId_idx" ON "streams"("userId");

-- CreateIndex
CREATE INDEX "streams_tenantId_idx" ON "streams"("tenantId");

-- CreateIndex
CREATE INDEX "streams_status_idx" ON "streams"("status");

-- CreateIndex
CREATE INDEX "streams_streamKey_idx" ON "streams"("streamKey");

-- CreateIndex
CREATE INDEX "streams_createdAt_idx" ON "streams"("createdAt");

-- CreateIndex
CREATE INDEX "stream_viewers_streamId_idx" ON "stream_viewers"("streamId");

-- CreateIndex
CREATE INDEX "stream_viewers_userId_idx" ON "stream_viewers"("userId");

-- CreateIndex
CREATE INDEX "stream_viewers_tenantId_idx" ON "stream_viewers"("tenantId");

-- CreateIndex
CREATE INDEX "stream_analytics_streamId_idx" ON "stream_analytics"("streamId");

-- CreateIndex
CREATE INDEX "stream_analytics_timestamp_idx" ON "stream_analytics"("timestamp");

-- AddForeignKey
ALTER TABLE "stream_viewers" ADD CONSTRAINT "stream_viewers_streamId_fkey" FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stream_analytics" ADD CONSTRAINT "stream_analytics_streamId_fkey" FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
