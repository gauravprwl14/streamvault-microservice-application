import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

// Custom metrics
const loginAttempts = new Counter('login_attempts');
const registerAttempts = new Counter('register_attempts');
const jwtGenerationTime = new Trend('jwt_generation_time');

// Test configuration
export const options = {
  stages: [
    { duration: '1m', target: 10 },   // Ramp up to 10 users
    { duration: '3m', target: 50 },   // Ramp up to 50 users
    { duration: '2m', target: 50 },   // Stay at 50 users
    { duration: '1m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<300'],  // 95% of requests should be below 300ms
    http_req_failed: ['rate<0.01'],     // Error rate should be less than 1%
    login_attempts: ['count>100'],      // At least 100 login attempts
  },
};

const BASE_URL = __ENV.USER_SERVICE_URL || 'http://localhost:3010';

// Generate random username
function generateUsername() {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000);
  return `user_${timestamp}_${random}`;
}

// Test scenario
export default function () {
  const username = generateUsername();
  const email = `${username}@loadtest.com`;
  const password = 'LoadTest123!';

  // 1. Register a new user
  const registerPayload = JSON.stringify({
    username: username,
    email: email,
    password: password,
    tenantId: 'load-test-tenant',
  });

  const registerRes = http.post(`${BASE_URL}/api/auth/register`, registerPayload, {
    headers: { 'Content-Type': 'application/json' },
  });

  const registerSuccess = check(registerRes, {
    'register status is 201': (r) => r.status === 201,
    'register has access token': (r) => {
      const body = JSON.parse(r.body);
      return body.success && body.data && body.data.accessToken !== undefined;
    },
  });

  if (registerSuccess) {
    registerAttempts.add(1);
    const registerBody = JSON.parse(registerRes.body);
    jwtGenerationTime.add(registerRes.timings.duration);
  }

  sleep(1);

  // 2. Login with the created user
  const loginPayload = JSON.stringify({
    email: email,
    password: password,
    tenantId: 'load-test-tenant',
  });

  const loginRes = http.post(`${BASE_URL}/api/auth/login`, loginPayload, {
    headers: { 'Content-Type': 'application/json' },
  });

  const loginSuccess = check(loginRes, {
    'login status is 200': (r) => r.status === 200,
    'login has access token': (r) => {
      const body = JSON.parse(r.body);
      return body.success && body.data && body.data.accessToken !== undefined;
    },
    'login has refresh token': (r) => {
      const body = JSON.parse(r.body);
      return body.success && body.data && body.data.refreshToken !== undefined;
    },
  });

  if (loginSuccess) {
    loginAttempts.add(1);
    const loginBody = JSON.parse(loginRes.body);
    const accessToken = loginBody.data.accessToken;
    jwtGenerationTime.add(loginRes.timings.duration);

    // 3. Verify token by accessing protected endpoint
    const profileRes = http.get(`${BASE_URL}/api/users/me`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    check(profileRes, {
      'profile status is 200': (r) => r.status === 200,
      'profile has user data': (r) => {
        const body = JSON.parse(r.body);
        return body.success && body.data && body.data.username === username;
      },
    });
  }

  sleep(2);
}

// Setup function (runs once at the start)
export function setup() {
  console.log('Starting authentication load test...');
  console.log(`Target URL: ${BASE_URL}`);
}

// Teardown function (runs once at the end)
export function teardown(data) {
  console.log('Authentication load test completed!');
}
