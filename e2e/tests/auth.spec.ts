import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  const testUser = {
    email: `e2e-${Date.now()}@test.com`,
    username: `e2euser${Date.now()}`,
    password: 'TestPassword123!',
  };

  test('should register a new user', async ({ page }) => {
    await page.goto('/register');

    // Fill in registration form
    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="username"]', testUser.username);
    await page.fill('input[name="password"]', testUser.password);
    await page.fill('input[name="confirmPassword"]', testUser.password);

    // Submit form
    await page.click('button[type="submit"]');

    // Wait for redirect or success message
    await expect(page).toHaveURL(/\/(dashboard|home)/, { timeout: 10000 });
  });

  test('should login with existing user', async ({ page }) => {
    await page.goto('/login');

    // Fill in login form
    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="password"]', testUser.password);

    // Submit form
    await page.click('button[type="submit"]');

    // Wait for redirect
    await expect(page).toHaveURL(/\/(dashboard|home)/, { timeout: 10000 });
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.goto('/login');

    // Fill in with wrong password
    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="password"]', 'wrongpassword');

    // Submit form
    await page.click('button[type="submit"]');

    // Should show error message
    await expect(page.locator('.error-message, [role="alert"]')).toBeVisible({
      timeout: 5000,
    });
  });

  test('should logout successfully', async ({ page }) => {
    // First login
    await page.goto('/login');
    await page.fill('input[name="email"]', testUser.email);
    await page.fill('input[name="password"]', testUser.password);
    await page.click('button[type="submit"]');

    // Wait for login to complete
    await expect(page).toHaveURL(/\/(dashboard|home)/, { timeout: 10000 });

    // Click logout button
    await page.click('[data-testid="logout-button"], button:has-text("Logout")');

    // Should redirect to login or home
    await expect(page).toHaveURL(/\/(login|home|\/)$/, { timeout: 5000 });
  });
});

test.describe('Registration Validation', () => {
  test('should show error for invalid email', async ({ page }) => {
    await page.goto('/register');

    await page.fill('input[name="email"]', 'invalid-email');
    await page.fill('input[name="username"]', 'testuser');
    await page.fill('input[name="password"]', 'TestPassword123!');

    await page.click('button[type="submit"]');

    // Should show validation error
    await expect(
      page.locator('text=/invalid email|email is required/i'),
    ).toBeVisible({ timeout: 3000 });
  });

  test('should show error for weak password', async ({ page }) => {
    await page.goto('/register');

    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="username"]', 'testuser');
    await page.fill('input[name="password"]', '123');

    await page.click('button[type="submit"]');

    // Should show password strength error
    await expect(
      page.locator(
        'text=/password.*weak|password.*short|password must|minimum/i',
      ),
    ).toBeVisible({ timeout: 3000 });
  });
});
