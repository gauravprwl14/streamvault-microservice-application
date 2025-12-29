# StreamVault - Live Streaming Web App

A modern live streaming platform built with Next.js 14, TypeScript, and Tailwind CSS.

## Features

- 🔐 **Authentication** - Register & Login with JWT
- 📺 **Live Streaming** - RTMP ingestion with HLS playback
- 🎥 **Video Player** - Video.js HLS player with live UI
- 📊 **Stream Management** - Create, browse, and manage streams
- 👥 **Viewer Tracking** - Real-time viewer count
- 🎨 **Modern UI** - Responsive design with Tailwind CSS

## Prerequisites

- Node.js 18+ installed
- pnpm installed (`npm install -g pnpm`)
- Backend services running (User Service on :3010, Stream Service on :3011)

## Quick Start

### 1. Install Dependencies

```bash
cd web/streaming-app
pnpm install
```

### 2. Start Development Server

```bash
pnpm dev
```

The app will be available at http://localhost:3000

## Project Structure

```
streaming-app/
├── app/                    # Next.js 14 App Router
│   ├── page.tsx           # Home page (Browse streams)
│   ├── login/             # Login/Register page
│   ├── watch/[id]/        # Watch stream page
│   └── create-stream/     # Create stream page
├── components/            # React components
│   ├── Navigation.tsx     # Top navigation bar
│   ├── StreamCard.tsx     # Stream card component
│   └── VideoPlayer.tsx    # HLS video player
├── lib/                   # Utilities
│   ├── api.ts            # API client functions
│   └── auth-store.ts     # Zustand auth store
└── public/               # Static assets
```

## Pages

### Home Page (/)
- Browse all streams
- Filter by status (All, Live)
- Real-time updates every 10 seconds
- Create new stream button

### Login Page (/login)
- Login with existing account
- Register new account
- JWT token management

### Watch Page (/watch/[id])
- HLS video player for live streams
- Real-time viewer count
- Stream information and details
- Streaming instructions with OBS setup

### Create Stream (/create-stream)
- Create new stream
- Configure title, description, quality
- Set private/public visibility
- Get RTMP stream key

## API Integration

The app integrates with two backend services:

### User Service (Port 3010)
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user

### Stream Service (Port 3011)
- `GET /api/streams` - List streams
- `GET /api/streams/:id` - Get stream details
- `POST /api/streams` - Create stream
- `POST /api/streams/:id/start` - Start stream
- `POST /api/streams/:id/end` - End stream
- `POST /api/streams/:id/viewers/join` - Join as viewer
- `POST /api/streams/:id/viewers/leave` - Leave stream

## How to Stream

### 1. Create a Stream
1. Login to your account
2. Click "Create Stream"
3. Fill in stream details
4. Click "Create Stream"
5. Copy the stream key and RTMP URL

### 2. Setup OBS Studio
1. Download OBS Studio from https://obsproject.com
2. Go to Settings → Stream
3. Set Service: Custom
4. Set Server: `rtmp://localhost:1935/live`
5. Set Stream Key: (your unique stream key)
6. Click OK

### 3. Start Streaming
1. In OBS, click "Start Streaming"
2. The stream will automatically appear as LIVE
3. Share the watch URL with viewers
4. Watch URL: `http://localhost:3000/watch/{stream-id}`

## Environment Variables

Create a `.env.local` file:

```env
NEXT_PUBLIC_USER_SERVICE_URL=http://localhost:3010/api
NEXT_PUBLIC_STREAM_SERVICE_URL=http://localhost:3011/api
NEXT_PUBLIC_HLS_BASE_URL=http://localhost:8080/hls
```

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **Forms**: React Hook Form
- **Video Player**: Video.js
- **HTTP Client**: Axios

## Development

```bash
# Install dependencies
pnpm install

# Run development server
pnpm dev

# Build for production
pnpm build

# Start production server
pnpm start

# Lint code
pnpm lint
```

## Production Deployment

```bash
# Build the app
pnpm build

# Start production server
pnpm start
```

## Troubleshooting

### Video Player Not Loading
- Ensure RTMP streaming is active
- Check HLS URL is accessible at http://localhost:8080/hls/{streamKey}.m3u8
- Verify Nginx-RTMP container is running

### Authentication Failed
- Verify User Service is running on port 3010
- Check browser console for errors
- Clear browser cache and try again

### Stream Not Appearing
- Ensure Stream Service is running on port 3011
- Check database connection
- Verify stream was created successfully

## License

MIT
