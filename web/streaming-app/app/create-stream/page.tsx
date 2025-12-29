'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { streamApiClient } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';

type CreateStreamForm = {
  title: string;
  description: string;
  quality: 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
  isPrivate: boolean;
};

export default function CreateStreamPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { register, handleSubmit, formState: { errors } } = useForm<CreateStreamForm>({
    defaultValues: {
      title: '',
      description: '',
      quality: 'HIGH',
      isPrivate: false,
    },
  });

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push('/login');
    }
  }, [isAuthenticated, router]);

  const onSubmit = async (data: CreateStreamForm) => {
    if (!user) return;

    try {
      setLoading(true);
      setError('');
      const response = await streamApiClient.createStream({
        ...data,
        userId: user.id,
        tenantId: user.tenantId,
      });
      router.push(`/watch/${response.data.id}`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to create stream');
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated()) {
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">Create New Stream</h1>

      {error && (
        <div className="bg-red-500 bg-opacity-20 border border-red-500 text-red-300 px-4 py-3 rounded mb-6">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="bg-gray-800 rounded-lg p-6 space-y-6">
        <div>
          <label className="block text-gray-300 mb-2 font-semibold">
            Stream Title *
          </label>
          <input
            {...register('title', { required: 'Title is required', minLength: 3, maxLength: 100 })}
            type="text"
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-purple-600"
            placeholder="My Awesome Stream"
          />
          {errors.title && (
            <p className="text-red-400 text-sm mt-1">{errors.title.message}</p>
          )}
        </div>

        <div>
          <label className="block text-gray-300 mb-2 font-semibold">
            Description
          </label>
          <textarea
            {...register('description', { maxLength: 500 })}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-purple-600 h-32"
            placeholder="Tell viewers what your stream is about..."
          />
        </div>

        <div>
          <label className="block text-gray-300 mb-2 font-semibold">
            Quality
          </label>
          <select
            {...register('quality')}
            className="w-full px-4 py-2 bg-gray-700 text-white rounded focus:outline-none focus:ring-2 focus:ring-purple-600"
          >
            <option value="LOW">Low (360p)</option>
            <option value="MEDIUM">Medium (480p)</option>
            <option value="HIGH">High (720p)</option>
            <option value="ULTRA">Ultra (1080p)</option>
          </select>
        </div>

        <div className="flex items-center">
          <input
            {...register('isPrivate')}
            type="checkbox"
            id="isPrivate"
            className="w-4 h-4 text-purple-600 bg-gray-700 border-gray-600 rounded focus:ring-purple-600"
          />
          <label htmlFor="isPrivate" className="ml-2 text-gray-300">
            Make this stream private
          </label>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-purple-600 hover:bg-purple-700 text-white py-3 rounded font-semibold transition disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create Stream'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="px-6 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded font-semibold transition"
          >
            Cancel
          </button>
        </div>
      </form>

      <div className="mt-8 bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-4">Next Steps</h2>
        <ol className="text-gray-300 space-y-3 list-decimal list-inside">
          <li>Click &quot;Create Stream&quot; to generate your unique stream key</li>
          <li>Download OBS Studio or similar streaming software</li>
          <li>Configure your streaming software with the provided RTMP URL and stream key</li>
          <li>Start streaming and share your stream URL with viewers!</li>
        </ol>
      </div>
    </div>
  );
}
