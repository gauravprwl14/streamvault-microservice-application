import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// Custom metrics
const chatHistoryRequests = new Counter('chat_history_requests');
const settingsRequests = new Counter('chat_settings_requests');

// Configuration
const USER_SERVICE_URL = __ENV.USER_SERVICE_URL || 'http://localhost:3010';
const CHAT_SERVICE_URL = __ENV.CHAT_SERVICE_URL || 'http://localhost:3012';

// Test configuration
export const options = {
  stages: [
    { duration: '30s', target: 20 },   // Ramp up to 20 users
    { duration: '1m', target: 50 },    // Ramp up to 50 users
    { duration: '2m', target: 100 },   // Stay at 100 users
    { duration: '1m', target: 150 },   // Spike to 150 users
    { duration: '2m', target: 150 },   // Stay at spike
    { duration: '1m', target: 0 },     // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500'], // 95% of requests under 500ms
    'http_req_failed': ['rate<0.01'],   // Less than 1% failures
    'chat_history_requests': ['count>500'],
    'chat_settings_requests': ['count>100'],
  },
};

// Get JWT token
function getAuthToken() {
  const username = `testuser_http_${__VU}_${Date.now()}`;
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
      role: data.user?.role,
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
      role: data.user?.role,
    };
  }

  console.error('Failed to get auth token:', loginRes.body);
  return null;
}

export default function () {
  const auth = getAuthToken();
  if (!auth || !auth.token) {
    console.error('Failed to authenticate');
    return;
  }

  const streamId = 'test-stream-1';
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${auth.token}`,
  };

  // Test 1: Get chat history (80% of requests)
  if (Math.random() < 0.8) {
    const historyRes = http.get(
      `${CHAT_SERVICE_URL}/api/chat/streams/${streamId}/history?limit=50`,
      { headers }
    );

    check(historyRes, {
      'Chat history status is 200': (r) => r.status === 200,
      'Chat history has messages': (r) => {
        const body = JSON.parse(r.body);
        return body.messages !== undefined;
      },
    });

    chatHistoryRequests.add(1);
  }

  sleep(0.5);

  // Test 2: Get chat room settings (10% of requests)
  if (Math.random() < 0.1) {
    const settingsRes = http.get(
      `${CHAT_SERVICE_URL}/api/chat/streams/${streamId}/settings`,
      { headers }
    );

    check(settingsRes, {
      'Settings status is 200': (r) => r.status === 200,
      'Settings has expected fields': (r) => {
        const body = JSON.parse(r.body);
        return body.slowModeEnabled !== undefined;
      },
    });

    settingsRequests.add(1);
  }

  sleep(0.5);

  // Test 3: Get chat stats (10% of requests)
  if (Math.random() < 0.1) {
    const statsRes = http.get(
      `${CHAT_SERVICE_URL}/api/chat/streams/${streamId}/stats`,
      { headers }
    );

    check(statsRes, {
      'Stats status is 200': (r) => r.status === 200,
      'Stats has message count': (r) => {
        const body = JSON.parse(r.body);
        return body.messageCount !== undefined;
      },
    });
  }

  sleep(1);

  // Test 4: Update room settings (only for MODERATOR/ADMIN - will fail for USER role, but that's expected)
  if (Math.random() < 0.05 && (auth.role === 'MODERATOR' || auth.role === 'ADMIN')) {
    const updateSettingsPayload = JSON.stringify({
      slowModeEnabled: Math.random() < 0.5,
      slowModeInterval: 5,
      maxMessageLength: 500,
    });

    const updateRes = http.post(
      `${CHAT_SERVICE_URL}/api/chat/streams/${streamId}/settings`,
      updateSettingsPayload,
      { headers }
    );

    check(updateRes, {
      'Update settings successful': (r) => r.status === 200,
    });

    settingsRequests.add(1);
  }

  sleep(1);
}

export function handleSummary(data) {
  return {
    'chat-http-summary.json': JSON.stringify(data, null, 2),
  };
}
