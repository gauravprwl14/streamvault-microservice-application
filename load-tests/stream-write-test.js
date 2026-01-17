import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

// Custom metrics
const writeQueries = new Counter('write_queries');
const streamCreated = new Counter('streams_created');
const streamUpdated = new Counter('streams_updated');

// Test configuration - WRITE HEAVY workload
export const options = {
  stages: [
    { duration: '1m', target: 10 },    // Ramp up to 10 users
    { duration: '2m', target: 30 },    // Ramp up to 30 users
    { duration: '3m', target: 50 },    // Ramp up to 50 users (heavy write load)
    { duration: '2m', target: 50 },    // Sustain write load
    { duration: '1m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],  // 95% of writes should complete in < 500ms
    http_req_failed: ['rate<0.01'],     // Error rate should be less than 1%
    streams_created: ['count>100'],     // At least 100 streams created
  },
};

const BASE_URL = __ENV.STREAM_SERVICE_URL || 'http://localhost:3011';
const AUTH_URL = __ENV.USER_SERVICE_URL || 'http://localhost:3010';

// Helper function to get auth token
function getAuthToken() {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000);
  const username = `loadtest_${timestamp}_${random}`;
  const email = `${username}@test.com`;

  const registerPayload = JSON.stringify({
    username: username,
    email: email,
    password: 'Test123!',
  });

  const registerRes = http.post(`${AUTH_URL}/api/auth/register`, registerPayload, {
    headers: { 'Content-Type': 'application/json' },
  });

  if (registerRes.status === 201) {
    return JSON.parse(registerRes.body).accessToken;
  }

  // Fallback to login if user exists
  const loginPayload = JSON.stringify({
    username: username,
    password: 'Test123!',
  });

  const loginRes = http.post(`${AUTH_URL}/api/auth/login`, loginPayload, {
    headers: { 'Content-Type': 'application/json' },
  });

  if (loginRes.status === 200) {
    return JSON.parse(loginRes.body).accessToken;
  }

  return null;
}

// Test scenario - WRITE HEAVY
export default function () {
  // Get auth token
  const token = getAuthToken();
  if (!token) {
    console.error('Failed to get auth token');
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  // 1. Create a stream (write operation - must hit master)
  const streamTitle = `Load Test Stream ${Date.now()}`;
  const createPayload = JSON.stringify({
    title: streamTitle,
    description: 'This is a load test stream',
    streamKey: `key_${Date.now()}_${Math.random()}`,
  });

  const createRes = http.post(`${BASE_URL}/api/streams`, createPayload, {
    headers: headers,
    tags: { operation: 'write' },
  });

  const createSuccess = check(createRes, {
    'create stream status is 201': (r) => r.status === 201,
    'create stream has id': (r) => JSON.parse(r.body).id !== undefined,
  });

  let streamId = null;
  if (createSuccess) {
    writeQueries.add(1);
    streamCreated.add(1);
    const stream = JSON.parse(createRes.body);
    streamId = stream.id;
  }

  sleep(1);

  // 2. Update the stream (write operation - must hit master)
  if (streamId) {
    const updatePayload = JSON.stringify({
      title: `${streamTitle} - Updated`,
      description: 'Updated description for load testing',
    });

    const updateRes = http.patch(`${BASE_URL}/api/streams/${streamId}`, updatePayload, {
      headers: headers,
      tags: { operation: 'write' },
    });

    const updateSuccess = check(updateRes, {
      'update stream status is 200': (r) => r.status === 200,
      'update stream title changed': (r) => JSON.parse(r.body).title.includes('Updated'),
    });

    if (updateSuccess) {
      writeQueries.add(1);
      streamUpdated.add(1);
    }

    sleep(1);

    // 3. Increment viewer count (write operation - analytics)
    const viewerRes = http.post(`${BASE_URL}/api/streams/${streamId}/viewers/increment`, null, {
      headers: headers,
      tags: { operation: 'write' },
    });

    check(viewerRes, {
      'increment viewers status is 200 or 201': (r) => r.status === 200 || r.status === 201,
    });

    if (viewerRes.status === 200 || viewerRes.status === 201) {
      writeQueries.add(1);
    }

    sleep(1);

    // 4. Delete the stream (write operation - must hit master)
    const deleteRes = http.del(`${BASE_URL}/api/streams/${streamId}`, null, {
      headers: headers,
      tags: { operation: 'write' },
    });

    check(deleteRes, {
      'delete stream status is 200 or 204': (r) => r.status === 200 || r.status === 204,
    });

    if (deleteRes.status === 200 || deleteRes.status === 204) {
      writeQueries.add(1);
    }
  }

  sleep(2);
}

export function setup() {
  console.log('Starting WRITE-HEAVY load test...');
  console.log(`Stream Service URL: ${BASE_URL}`);
  console.log(`Auth Service URL: ${AUTH_URL}`);
  console.log('This test generates heavy write traffic to verify master database performance');
}

export function teardown(data) {
  console.log('Write-heavy load test completed!');
  console.log(`Total write queries: ${writeQueries.count}`);
  console.log(`Streams created: ${streamCreated.count}`);
  console.log(`Streams updated: ${streamUpdated.count}`);
}
