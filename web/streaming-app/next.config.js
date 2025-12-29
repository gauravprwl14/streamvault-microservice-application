/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  experimental: {
    instrumentationHook: true,
  },
  images: {
    domains: ['localhost', 'nginx-rtmp'],
  },
  async rewrites() {
    const userServiceUrl = process.env.USER_SERVICE_URL || 'http://localhost:3010';
    const streamServiceUrl = process.env.STREAM_SERVICE_URL || 'http://localhost:3011';

    return [
      {
        source: '/api/auth/:path*',
        destination: `${userServiceUrl}/api/auth/:path*`,
      },
      {
        source: '/api/users/:path*',
        destination: `${userServiceUrl}/api/users/:path*`,
      },
      {
        source: '/api/streams/:path*',
        destination: `${streamServiceUrl}/api/streams/:path*`,
      },
      {
        source: '/api/vod/:path*',
        destination: `${streamServiceUrl}/api/vod/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
