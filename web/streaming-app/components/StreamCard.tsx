'use client';

import { useRouter } from 'next/navigation';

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

interface StreamCardProps {
  stream: Stream;
}

export default function StreamCard({ stream }: StreamCardProps) {
  const router = useRouter();

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'LIVE':
        return 'bg-red-600';
      case 'IDLE':
        return 'bg-gray-600';
      case 'ENDED':
        return 'bg-gray-700';
      default:
        return 'bg-gray-600';
    }
  };

  return (
    <div
      onClick={() => router.push(`/watch/${stream.id}`)}
      className="bg-gray-800 rounded-lg overflow-hidden cursor-pointer transform transition hover:scale-105 hover:shadow-xl"
    >
      <div className="relative aspect-video bg-gray-700">
        {stream.thumbnail ? (
          <img
            src={stream.thumbnail}
            alt={stream.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg
              className="w-16 h-16 text-gray-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
        )}
        <div className="absolute top-2 left-2 flex items-center space-x-2">
          <span
            className={`${getStatusColor(stream.status)} text-white text-xs font-bold px-2 py-1 rounded`}
          >
            {stream.status}
          </span>
          {stream.status === 'LIVE' && (
            <span className="bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
              {stream.viewerCount} viewers
            </span>
          )}
        </div>
      </div>
      <div className="p-4">
        <h3 className="text-white font-semibold text-lg mb-1 truncate">
          {stream.title}
        </h3>
        {stream.description && (
          <p className="text-gray-400 text-sm line-clamp-2">
            {stream.description}
          </p>
        )}
      </div>
    </div>
  );
}
