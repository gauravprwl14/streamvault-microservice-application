import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// Custom metrics
const readOperations = new Counter('read_operations');
const writeOperations = new Counter('write_operations');
const totalRequests = new Counter('total_requests');

// Test configuration - MIXED WORKLOAD (80% reads, 20% writes)
export const options = {
  scenarios: {
    read_heavy_users: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 160 },   // Ramp up to 160 users (80% of total)
        { duration: '5m', target: 160 },   // Sustain
        { duration: '2m', target: 240 },   // Spike
        { duration: '3m', target: 240 },   // Sustain spike
        { duration: '2m', target: 0 },     // Ramp down
      ],
      exec: 'readScenario',
    },
    write_users: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 40 },    // Ramp up to 40 users (20% of total)
        { duration: '5m', target: 40 },    // Sustain
        { duration: '2m', target: 60 },    // Spike
        { duration: '3m', target: 60 },    // Sustain spike
        { duration: '2m', target: 0 },     // Ramp down
      ],
      exec: 'writeScenario',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<400'],     // Overall p95 latency
    http_req_failed: ['rate<0.01'],        // Overall error rate
    read_operations: ['count>10000'],      // High read volume
    write_operations: ['count>2000'],      // Moderate write volume
  },
};

const STREAM_URL = __ENV.STREAM_SERVICE_URL || 'http://localhost:3011';
const USER_URL = __ENV.USER_SERVICE_URL || 'http://localhost:3010';

// Shared auth token cache (simplified for load testing)
let authTokens = [];

// Helper to get or create auth token
function getAuthToken() {
  if (authTokens.length > 0 && Math.random() > 0.1) {
    return authTokens[Math.floor(Math.random() * authTokens.length)];
  }

  const username = `user_${Date.now()}_${Math.random()}`;
  const payload = JSON.stringify({
    username: username,
    email: `${username}@test.com`,
    password: 'Test123!',
  });

  const res = http.post(`${USER_URL}/api/auth/register`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  if (res.status === 201) {
    const token = JSON.parse(res.body).accessToken;
    authTokens.push(token);
    return token;
  }

  return null;
}

// READ SCENARIO (80% of traffic)
export function readScenario() {
  totalRequests.add(1);

  // 1. List streams (replica read)
  const listRes = http.get(`${STREAM_URL}/api/streams`, {
    tags: { operation: 'read', endpoint: 'list' },
  });

  check(listRes, {
    'list status is 200': (r) => r.status === 200,
  });

  if (listRes.status === 200) {
    readOperations.add(1);
    const streams = JSON.parse(listRes.body);

    if (streams.length > 0) {
      // 2. Get stream details (replica read)
      const randomStream = streams[Math.floor(Math.random() * streams.length)];
      const detailRes = http.get(`${STREAM_URL}/api/streams/${randomStream.id}`, {
        tags: { operation: 'read', endpoint: 'detail' },
      });

      check(detailRes, {
        'detail status is 200': (r) => r.status === 200,
      });

      if (detailRes.status === 200) {
        readOperations.add(1);
      }

      // 3. Get analytics (replica read)
      const analyticsRes = http.get(`${STREAM_URL}/api/streams/${randomStream.id}/analytics`, {
        tags: { operation: 'read', endpoint: 'analytics' },
      });

      if (analyticsRes.status === 200) {
        readOperations.add(1);
      }
    }
  }

  sleep(1 + Math.random()); // Variable sleep to simulate real users
}

// WRITE SCENARIO (20% of traffic)
export function writeScenario() {
  totalRequests.add(1);

  const token = getAuthToken();
  if (!token) {
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  // Randomly choose write operation
  const operation = Math.random();

  if (operation < 0.6) {
    // 60% - Create stream
    const createPayload = JSON.stringify({
      title: `Stream ${Date.now()}`,
      description: `Test stream created at ${new Date().toISOString()}`,
      streamKey: `key_${Date.now()}_${Math.random()}`,
    });

    const createRes = http.post(`${STREAM_URL}/api/streams`, createPayload, {
      headers: headers,
      tags: { operation: 'write', endpoint: 'create' },
    });

    if (createRes.status === 201) {
      writeOperations.add(1);

      // Sometimes update the just-created stream
      if (Math.random() > 0.7) {
        const stream = JSON.parse(createRes.body);
        const updatePayload = JSON.stringify({
          title: `${stream.title} - Updated`,
        });

        const updateRes = http.patch(`${STREAM_URL}/api/streams/${stream.id}`, updatePayload, {
          headers: headers,
          tags: { operation: 'write', endpoint: 'update' },
        });

        if (updateRes.status === 200) {
          writeOperations.add(1);
        }
      }
    }
  } else if (operation < 0.9) {
    // 30% - Update existing stream
    const listRes = http.get(`${STREAM_URL}/api/streams`);
    if (listRes.status === 200) {
      const streams = JSON.parse(listRes.body);
      if (streams.length > 0) {
        const randomStream = streams[Math.floor(Math.random() * streams.length)];
        const updatePayload = JSON.stringify({
          description: `Updated at ${new Date().toISOString()}`,
        });

        const updateRes = http.patch(`${STREAM_URL}/api/streams/${randomStream.id}`, updatePayload, {
          headers: headers,
          tags: { operation: 'write', endpoint: 'update' },
        });

        if (updateRes.status === 200) {
          writeOperations.add(1);
        }
      }
    }
  } else {
    // 10% - Increment viewer count (analytics write)
    const listRes = http.get(`${STREAM_URL}/api/streams`);
    if (listRes.status === 200) {
      const streams = JSON.parse(listRes.body);
      if (streams.length > 0) {
        const randomStream = streams[Math.floor(Math.random() * streams.length)];
        const viewerRes = http.post(`${STREAM_URL}/api/streams/${randomStream.id}/viewers/increment`, null, {
          headers: headers,
          tags: { operation: 'write', endpoint: 'analytics' },
        });

        if (viewerRes.status === 200 || viewerRes.status === 201) {
          writeOperations.add(1);
        }
      }
    }
  }

  sleep(2 + Math.random() * 2); // Variable sleep for write operations
}

export function setup() {
  console.log('Starting MIXED WORKLOAD test (80% reads, 20% writes)...');
  console.log(`Stream Service: ${STREAM_URL}`);
  console.log(`User Service: ${USER_URL}`);
  console.log('This test simulates realistic production traffic patterns');
}

export function teardown(data) {
  console.log('\nMixed workload test completed!');
  console.log(`Total requests: ${totalRequests.count}`);
  console.log(`Read operations: ${readOperations.count}`);
  console.log(`Write operations: ${writeOperations.count}`);
  const readPercentage = (readOperations.count / totalRequests.count * 100).toFixed(2);
  const writePercentage = (writeOperations.count / totalRequests.count * 100).toFixed(2);
  console.log(`Read/Write ratio: ${readPercentage}% / ${writePercentage}%`);
}
