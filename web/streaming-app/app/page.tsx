'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { streamApiClient } from '@/lib/api';
import StreamCard from '@/components/StreamCard';

interface Stream {
  id: string;
  title: string;
  description?: string;
  thumbnail?: string;
  status: string;
  viewerCount: number;
  userId: string;
  createdAt: string;
}

export default function Home() {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'live'>('all');
  const router = useRouter();

  useEffect(() => {
    loadStreams();
    // Poll for updates every 10 seconds
    const interval = setInterval(loadStreams, 10000);
    return () => clearInterval(interval);
  }, [filter]);

  const loadStreams = async () => {
    try {
      const params = filter === 'live' ? { status: 'LIVE' } : {};
      const response = await streamApiClient.getStreams(params);
      setStreams(response.data.streams || []);
    } catch (error) {
      console.error('Failed to load streams:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold text-white">Live Streams</h1>
        <button
          onClick={() => router.push('/create-stream')}
          className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg font-semibold transition"
        >
          Create Stream
        </button>
      </div>

      <div className="flex gap-4">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg transition ${
            filter === 'all'
              ? 'bg-purple-600 text-white'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
          }`}
        >
          All Streams
        </button>
        <button
          onClick={() => setFilter('live')}
          className={`px-4 py-2 rounded-lg transition ${
            filter === 'live'
              ? 'bg-purple-600 text-white'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
          }`}
        >
          Live Now
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
          <p className="mt-4 text-gray-400">Loading streams...</p>
        </div>
      ) : streams.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-400 text-lg">No streams available</p>
          <p className="text-gray-500 mt-2">Be the first to start streaming!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {streams.map((stream) => (
            <StreamCard key={stream.id} stream={stream} />
          ))}
        </div>
      )}
    </div>
  );
}
