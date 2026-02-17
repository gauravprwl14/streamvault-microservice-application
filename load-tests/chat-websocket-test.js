import { check } from 'k6';
import ws from 'k6/ws';
import http from 'k6/http';
import { Counter, Trend } from 'k6/metrics';

// Custom metrics
const messagesReceived = new Counter('chat_messages_received');
const messagesSent = new Counter('chat_messages_sent');
const connectionDuration = new Trend('chat_connection_duration');
const messageLatency = new Trend('chat_message_latency');

// Configuration
const USER_SERVICE_URL = __ENV.USER_SERVICE_URL || 'http://localhost:3010';
const CHAT_SERVICE_URL = __ENV.CHAT_SERVICE_URL || 'http://localhost:3012';
const WS_URL = __ENV.WS_URL || 'ws://localhost:3012/chat';

// Test configuration
export const options = {
  stages: [
    { duration: '30s', target: 10 },   // Ramp up to 10 users
    { duration: '1m', target: 50 },    // Ramp up to 50 users
    { duration: '2m', target: 100 },   // Ramp up to 100 users
    { duration: '2m', target: 100 },   // Stay at 100 users
    { duration: '1m', target: 200 },   // Spike to 200 users
    { duration: '2m', target: 200 },   // Stay at spike
    { duration: '1m', target: 0 },     // Ramp down
  ],
  thresholds: {
    'chat_messages_sent': ['count>1000'],
    'chat_messages_received': ['count>1000'],
    'chat_connection_duration': ['p(95)<5000'], // 95% of connections under 5s
    'chat_message_latency': ['p(95)<500'],      // 95% of messages under 500ms
    'ws_session_duration': ['p(95)<10000'],     // 95% of sessions under 10s
  },
};

// Create test user and get JWT token
function getAuthToken() {
  const username = `testuser_${__VU}_${Date.now()}`;
  const email = `${username}@test.com`;
  const password = 'testpassword123';

  // Register user
  const registerPayload = JSON.stringify({
    email,
    username,
    password,
  });

  const registerRes = http.post(
    `${USER_SERVICE_URL}/api/auth/register`,
    registerPayload,
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );

  if (registerRes.status === 201 || registerRes.status === 200) {
    const data = JSON.parse(registerRes.body);
    return {
      token: data.accessToken,
      userId: data.user?.id,
      username: data.user?.username,
    };
  }

  // If user already exists, login
  const loginPayload = JSON.stringify({ email, password });
  const loginRes = http.post(
    `${USER_SERVICE_URL}/api/auth/login`,
    loginPayload,
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );

  if (loginRes.status === 200) {
    const data = JSON.parse(loginRes.body);
    return {
      token: data.accessToken,
      userId: data.user?.id,
      username: data.user?.username,
    };
  }

  console.error('Failed to get auth token:', loginRes.body);
  return null;
}

export default function () {
  // Get auth token
  const auth = getAuthToken();
  if (!auth || !auth.token) {
    console.error('Failed to authenticate');
    return;
  }

  const streamId = 'test-stream-1'; // Use a fixed stream ID for all users
  const url = `${WS_URL}?token=${auth.token}`;
  const connectionStart = Date.now();

  const res = ws.connect(url, {}, function (socket) {
    const connectDuration = Date.now() - connectionStart;
    connectionDuration.add(connectDuration);

    socket.on('open', () => {
      console.log(`Connected: VU ${__VU}, User: ${auth.username}`);

      // Wait for welcome message
      socket.on('connected', (data) => {
        console.log('Received connected event:', JSON.stringify(data));

        // Join the room
        socket.send(JSON.stringify({
          event: 'join_room',
          data: { streamId },
        }));
      });

      // Handle user joined
      socket.on('user_joined', (data) => {
        console.log(`User joined: ${data.username}`);
      });

      // Handle incoming messages
      socket.on('message', (data) => {
        messagesReceived.add(1);
        console.log(`Message received: ${JSON.stringify(data)}`);
      });

      // Handle errors
      socket.on('error', (data) => {
        console.error('WebSocket error:', JSON.stringify(data));
      });

      // Send messages periodically
      socket.setInterval(() => {
        const messageStart = Date.now();
        const message = `Test message from VU ${__VU} at ${new Date().toISOString()}`;

        socket.send(JSON.stringify({
          event: 'send_message',
          data: {
            streamId,
            content: message,
            type: 'CHAT',
          },
        }));

        messagesSent.add(1);

        // Track message latency (approximate)
        socket.setTimeout(() => {
          messageLatency.add(Date.now() - messageStart);
        }, 100);
      }, 2000); // Send a message every 2 seconds

      // Occasionally send typing indicators
      socket.setInterval(() => {
        socket.send(JSON.stringify({
          event: 'typing',
          data: { streamId, isTyping: true },
        }));
      }, 5000);

      // Stay connected for 30-60 seconds
      const sessionDuration = 30000 + Math.random() * 30000;
      socket.setTimeout(() => {
        console.log(`Closing connection for VU ${__VU}`);

        // Leave room before disconnecting
        socket.send(JSON.stringify({
          event: 'leave_room',
          data: { streamId },
        }));

        socket.setTimeout(() => {
          socket.close();
        }, 500);
      }, sessionDuration);
    });

    socket.on('close', () => {
      console.log(`Connection closed: VU ${__VU}`);
    });

    socket.on('error', (e) => {
      console.error(`WebSocket error: ${e}`);
    });
  });

  check(res, {
    'WebSocket connection successful': (r) => r && r.status === 101,
  });
}

export function handleSummary(data) {
  return {
    'chat-websocket-summary.json': JSON.stringify(data, null, 2),
  };
}
