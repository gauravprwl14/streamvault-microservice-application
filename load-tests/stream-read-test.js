import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// Custom metrics
const readQueries = new Counter('read_queries');
const cacheHits = new Counter('cache_hits');
const cacheMisses = new Counter('cache_misses');

// Test configuration - READ HEAVY workload
export const options = {
  stages: [
    { duration: '1m', target: 50 },    // Ramp up to 50 users
    { duration: '3m', target: 200 },   // Ramp up to 200 users
    { duration: '5m', target: 200 },   // Stay at 200 users (heavy read load)
    { duration: '2m', target: 300 },   // Spike to 300 users
    { duration: '3m', target: 300 },   // Sustain spike
    { duration: '1m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<200'],  // 95% of reads should be fast
    http_req_failed: ['rate<0.005'],    // Very low error rate for reads
    read_queries: ['count>5000'],       // High number of read queries
  },
};

const BASE_URL = __ENV.STREAM_SERVICE_URL || 'http://localhost:3011';

// Test scenario - READ HEAVY
export default function () {
  // 1. List all streams (heavy read operation - should hit replicas)
  const listRes = http.get(`${BASE_URL}/api/streams`, {
    tags: { operation: 'read' },
  });

  check(listRes, {
    'list streams status is 200': (r) => r.status === 200,
    'list has data array': (r) => Array.isArray(JSON.parse(r.body)),
  });

  if (listRes.status === 200) {
    readQueries.add(1);
    const streams = JSON.parse(listRes.body);

    if (streams.length > 0) {
      // Check for cache headers
      const cacheControl = listRes.headers['X-Cache'];
      if (cacheControl === 'HIT') {
        cacheHits.add(1);
      } else {
        cacheMisses.add(1);
      }

      // 2. Get details of a random stream (another read - should hit replica)
      const randomStream = streams[Math.floor(Math.random() * streams.length)];
      const detailRes = http.get(`${BASE_URL}/api/streams/${randomStream.id}`, {
        tags: { operation: 'read' },
      });

      check(detailRes, {
        'stream detail status is 200': (r) => r.status === 200,
        'stream detail has id': (r) => JSON.parse(r.body).id === randomStream.id,
      });

      if (detailRes.status === 200) {
        readQueries.add(1);
      }
    }
  }

  sleep(0.5);  // Short sleep to generate high read load

  // 3. Search streams by title (read operation - should hit replica)
  const searchRes = http.get(`${BASE_URL}/api/streams?search=test`, {
    tags: { operation: 'read' },
  });

  check(searchRes, {
    'search status is 200': (r) => r.status === 200,
  });

  if (searchRes.status === 200) {
    readQueries.add(1);
  }

  sleep(0.5);

  // 4. Get stream analytics (read operation - should hit replica)
  const listRes2 = http.get(`${BASE_URL}/api/streams`);
  if (listRes2.status === 200) {
    const streams = JSON.parse(listRes2.body);
    if (streams.length > 0) {
      const randomStream = streams[Math.floor(Math.random() * streams.length)];

      const analyticsRes = http.get(`${BASE_URL}/api/streams/${randomStream.id}/analytics`, {
        tags: { operation: 'read' },
      });

      check(analyticsRes, {
        'analytics status is 200 or 404': (r) => r.status === 200 || r.status === 404,
      });

      if (analyticsRes.status === 200) {
        readQueries.add(1);
      }
    }
  }

  sleep(1);
}

export function setup() {
  console.log('Starting READ-HEAVY load test...');
  console.log(`Target URL: ${BASE_URL}`);
  console.log('This test generates heavy read traffic to verify replica performance');
}

export function teardown(data) {
  console.log('Read-heavy load test completed!');
  console.log(`Total read queries: ${readQueries.count}`);
}
