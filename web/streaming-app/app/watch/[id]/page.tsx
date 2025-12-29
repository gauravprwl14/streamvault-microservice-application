'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { streamApiClient } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import VideoPlayer from '@/components/VideoPlayer';

interface Stream {
  id: string;
  title: string;
  description?: string;
  hlsUrl: string;
  videoUrl?: string;
  streamType: 'LIVE' | 'VOD' | 'RECORDING';
  status: string;
  viewerCount: number;
  streamKey: string;
  userId: string;
}

export default function WatchPage() {
  const params = useParams();
  const streamId = params.id as string;
  const [stream, setStream] = useState<Stream | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user } = useAuthStore();

  useEffect(() => {
    loadStream();
    // Join stream viewer count
    if (user) {
      streamApiClient.joinStream(streamId, user.id);
    }

    // Poll for updates
    const interval = setInterval(loadStream, 5000);

    return () => {
      clearInterval(interval);
      // Leave stream
      if (user) {
        streamApiClient.leaveStream(streamId, user.id);
      }
    };
  }, [streamId, user]);

  const loadStream = async () => {
    try {
      const response = await streamApiClient.getStream(streamId);
      setStream(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load stream');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        <p className="mt-4 text-gray-400">Loading stream...</p>
      </div>
    );
  }

  if (error || !stream) {
    return (
      <div className="text-center py-12">
        <p className="text-red-400 text-lg">{error || 'Stream not found'}</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Video Player */}
        <div className="lg:col-span-2">
          <div className="bg-black rounded-lg overflow-hidden">
            {/* Show video player for LIVE streams or AVAILABLE VOD streams */}
            {(stream.status === 'LIVE' && stream.hlsUrl) ||
             (stream.streamType === 'VOD' && stream.status === 'AVAILABLE' && stream.videoUrl) ? (
              <VideoPlayer
                hlsUrl={stream.streamType === 'VOD' ? stream.videoUrl! : stream.hlsUrl}
                autoplay={stream.streamType === 'LIVE'}
              />
            ) : (
              <div className="aspect-video flex items-center justify-center bg-gray-800">
                <div className="text-center">
                  <p className="text-gray-400 text-xl mb-2">Stream is {stream.status}</p>
                  {stream.status === 'IDLE' && (
                    <p className="text-gray-500">Waiting for broadcaster...</p>
                  )}
                  {stream.streamType === 'VOD' && stream.status !== 'AVAILABLE' && (
                    <p className="text-gray-500">Video not available</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Stream Info */}
          <div className="mt-4 bg-gray-800 rounded-lg p-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold text-white mb-2">
                  {stream.title}
                </h1>
                {stream.description && (
                  <p className="text-gray-400">{stream.description}</p>
                )}
              </div>
              <div className="text-right">
                <div className="flex gap-2">
                  {stream.streamType === 'VOD' && (
                    <span className="inline-block px-3 py-1 rounded text-sm font-semibold bg-blue-600 text-white">
                      VOD
                    </span>
                  )}
                  <span
                    className={`inline-block px-3 py-1 rounded text-sm font-semibold ${
                      stream.status === 'LIVE'
                        ? 'bg-red-600 text-white'
                        : stream.status === 'AVAILABLE'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-700 text-gray-300'
                    }`}
                  >
                    {stream.status}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center text-gray-400">
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                />
              </svg>
              {stream.viewerCount} {stream.viewerCount === 1 ? 'viewer' : 'viewers'}
            </div>
          </div>
        </div>

        {/* Stream Details */}
        <div className="lg:col-span-1">
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-4">Stream Details</h2>
            <div className="space-y-3">
              <div>
                <p className="text-gray-400 text-sm">Type</p>
                <p className="text-white">{stream.streamType}</p>
              </div>
              <div>
                <p className="text-gray-400 text-sm">Stream Key</p>
                <p className="text-white font-mono text-sm break-all">{stream.streamKey}</p>
              </div>
              {stream.streamType === 'VOD' && stream.videoUrl ? (
                <div>
                  <p className="text-gray-400 text-sm">Video URL</p>
                  <p className="text-white font-mono text-xs break-all">{stream.videoUrl}</p>
                </div>
              ) : (
                <div>
                  <p className="text-gray-400 text-sm">HLS URL</p>
                  <p className="text-white font-mono text-xs break-all">{stream.hlsUrl || 'Not available'}</p>
                </div>
              )}
              <div>
                <p className="text-gray-400 text-sm">Status</p>
                <p className="text-white">{stream.status}</p>
              </div>
            </div>
          </div>

          {/* Streaming Instructions - Only show for LIVE streams */}
          {stream.streamType === 'LIVE' && (
            <div className="mt-4 bg-gray-800 rounded-lg p-6">
              <h3 className="text-lg font-bold text-white mb-3">How to Stream</h3>
              <ol className="text-gray-400 text-sm space-y-2 list-decimal list-inside">
                <li>Download OBS Studio or similar software</li>
                <li>
                  Set Server to: <code className="text-purple-400">rtmp://localhost:1935/live</code>
                </li>
                <li>
                  Set Stream Key to: <code className="text-purple-400">{stream.streamKey}</code>
                </li>
                <li>Click &quot;Start Streaming&quot;</li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
