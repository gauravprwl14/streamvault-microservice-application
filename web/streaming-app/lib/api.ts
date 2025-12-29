import axios from 'axios';
import { useAuthStore } from './auth-store';

const USER_SERVICE_URL = 'http://localhost:3010/api';
const STREAM_SERVICE_URL = 'http://localhost:3011/api';

// Create axios instances
export const userApi = axios.create({
  baseURL: USER_SERVICE_URL,
});

export const streamApi = axios.create({
  baseURL: STREAM_SERVICE_URL,
});

// Add auth interceptor
[userApi, streamApi].forEach(api => {
  api.interceptors.request.use((config) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });
});

// Auth API
export const authApi = {
  register: async (data: { email: string; password: string; username: string; tenantId: string }) => {
    const response = await userApi.post('/auth/register', data);
    return response.data;
  },
  login: async (data: { email: string; password: string; tenantId: string }) => {
    const response = await userApi.post('/auth/login', data);
    return response.data;
  },
  logout: async () => {
    const response = await userApi.post('/auth/logout');
    return response.data;
  },
};

// Stream API
export const streamApiClient = {
  getStreams: async (params?: { status?: string; limit?: number; offset?: number }) => {
    const response = await streamApi.get('/streams', { params });
    return response.data;
  },
  getStream: async (id: string) => {
    const response = await streamApi.get(`/streams/${id}`);
    return response.data;
  },
  createStream: async (data: {
    title: string;
    description?: string;
    userId: string;
    tenantId: string;
    quality?: string;
    isPrivate?: boolean;
  }) => {
    const response = await streamApi.post('/streams', data);
    return response.data;
  },
  startStream: async (id: string) => {
    const response = await streamApi.post(`/streams/${id}/start`);
    return response.data;
  },
  endStream: async (id: string) => {
    const response = await streamApi.post(`/streams/${id}/end`);
    return response.data;
  },
  joinStream: async (id: string, userId?: string) => {
    const response = await streamApi.post(`/streams/${id}/viewers/join`, null, {
      params: { userId }
    });
    return response.data;
  },
  leaveStream: async (id: string, userId?: string) => {
    const response = await streamApi.post(`/streams/${id}/viewers/leave`, null, {
      params: { userId }
    });
    return response.data;
  },
};
