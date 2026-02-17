import { test, expect } from '@playwright/test';

test.describe('Streaming Flow', () => {
  const testUser = {
    email: `streamer-${Date.now()}@test.com`,
    username: `streamer${Date.now()}`,
    password: 'TestPassword123!',
  };

  test.beforeAll(async ({ browser }) => {
    // Register a test user
    const page = await browser.newPage();
    await page.goto('/register');
    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="username"]', testUser.username);
    await page.fill('input[name="password"]', testUser.password);
    await page.fill('input[name="confirmPassword"]', testUser.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(dashboard|home)/, { timeout: 10000 });
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="password"]', testUser.password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(dashboard|home)/, { timeout: 10000 });
  });

  test('should navigate to stream creation page', async ({ page }) => {
    await page.click('a[href*="stream"], button:has-text("Go Live")');
    await expect(page).toHaveURL(/\/stream|\/go-live/);
  });

  test('should create a new stream', async ({ page }) => {
    await page.goto('/stream/create');

    // Fill in stream details
    await page.fill('input[name="title"]', 'Test Stream');
    await page.fill(
      'textarea[name="description"]',
      'This is a test stream description',
    );

    // Select category if available
    const categorySelect = page.locator('select[name="category"]');
    if (await categorySelect.isVisible()) {
      await categorySelect.selectOption({ index: 1 });
    }

    // Click create/go live button
    await page.click('button:has-text("Create"), button:has-text("Go Live")');

    // Should show stream key or streaming interface
    await expect(
      page.locator(
        'text=/stream key|rtmp|streaming interface|copy key/i',
      ),
    ).toBeVisible({ timeout: 10000 });
  });

  test('should display stream list', async ({ page }) => {
    await page.goto('/streams');

    // Should show streams list or "no streams" message
    const hasStreams = await page.locator('.stream-card, .stream-item').count();
    const hasEmptyMessage = await page
      .locator('text=/no streams|no live streams/i')
      .isVisible();

    expect(hasStreams > 0 || hasEmptyMessage).toBeTruthy();
  });
});

test.describe('Stream Viewer', () => {
  test('should show video player when viewing a stream', async ({ page }) => {
    await page.goto('/streams');

    // If there are active streams, click on one
    const streamCard = page.locator('.stream-card, .stream-item').first();

    if (await streamCard.isVisible()) {
      await streamCard.click();

      // Should show video player
      await expect(page.locator('video, .video-player')).toBeVisible({
        timeout: 10000,
      });
    }
  });

  test('should show chat panel when viewing a stream', async ({ page }) => {
    await page.goto('/streams');

    const streamCard = page.locator('.stream-card, .stream-item').first();

    if (await streamCard.isVisible()) {
      await streamCard.click();

      // Should show chat panel
      await expect(
        page.locator('.chat-panel, .chat-container, [data-testid="chat"]'),
      ).toBeVisible({ timeout: 10000 });
    }
  });
});
