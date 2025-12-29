'use client';

import { useEffect, useRef } from 'react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';

interface VideoPlayerProps {
  hlsUrl: string;
  autoplay?: boolean;
}

// Detect video type based on URL
function getVideoType(url: string): string {
  const ext = url.split('.').pop()?.toLowerCase();

  // Check for HLS
  if (url.includes('.m3u8')) {
    return 'application/x-mpegURL';
  }

  // Check for video extensions
  switch (ext) {
    case 'mp4':
      return 'video/mp4';
    case 'mkv':
      return 'video/x-matroska';
    case 'webm':
      return 'video/webm';
    case 'mov':
      return 'video/quicktime';
    case 'avi':
      return 'video/x-msvideo';
    case 'flv':
      return 'video/x-flv';
    default:
      return 'video/mp4'; // Default fallback
  }
}

export default function VideoPlayer({ hlsUrl, autoplay = true }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<any>(null);

  useEffect(() => {
    if (!videoRef.current) return;

    const videoType = getVideoType(hlsUrl);
    const isLive = videoType === 'application/x-mpegURL';

    // Initialize player
    const player = videojs(videoRef.current, {
      controls: true,
      autoplay: autoplay,
      preload: 'auto',
      fluid: true,
      responsive: true,
      liveui: isLive,
      sources: [
        {
          src: hlsUrl,
          type: videoType,
        },
      ],
    });

    playerRef.current = player;

    // Handle errors
    player.on('error', () => {
      console.error('Video player error:', player.error());
    });

    return () => {
      if (playerRef.current) {
        playerRef.current.dispose();
      }
    };
  }, [hlsUrl, autoplay]);

  return (
    <div data-vjs-player className="w-full">
      <video
        ref={videoRef}
        className="video-js vjs-big-play-centered vjs-fluid"
      />
    </div>
  );
}
