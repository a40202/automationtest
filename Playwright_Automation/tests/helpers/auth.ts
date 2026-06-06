import { expect, type Page } from '@playwright/test';

export const API_BASE =
  process.env.PLAYWRIGHT_API_BASE_URL ?? 'http://localhost:3001/api';

/** Tài khoản khách hàng seed (backend/prisma seed) */
export const SEED_CUSTOMER = {
  email: 'customer@gmail.com',
  password: 'customer123',
  fullName: 'Nguyễn Văn A',
  phone: '0903456789',
  address: '789 Võ Văn Ngân, Thủ Đức, TP.HCM',
};

export async function resetAuthSession(page: Page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
    localStorage.removeItem('cart_guest');
    localStorage.removeItem('cart');
  });
  await page.reload();
}

export async function login(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/login');
  await page.locator('#email').fill(email.trim());
  await page.locator('#password').fill(password);
  const loginResponse = page.waitForResponse(
    (res) => /\/auth\/login/.test(res.url()) && res.request().method() === 'POST',
    { timeout: 20_000 },
  );
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await loginResponse;
}

export async function loginAsCustomer(page: Page): Promise<void> {
  await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
  await expect(page).toHaveURL('/', { timeout: 20_000 });
  await expectLoggedIn(page);
}

export async function expectLoggedIn(page: Page): Promise<void> {
  await expect(page.getByTestId('user-menu-trigger')).toBeVisible({
    timeout: 10_000,
  });
}

export async function expectLoggedInAdmin(page: Page, email: string): Promise<void> {
  await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });
  await expect(page.getByText(email).first()).toBeVisible({ timeout: 10_000 });
  const token = await page.evaluate(() => localStorage.getItem('accessToken'));
  expect(token).toBeTruthy();
}

export async function getAccessToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => localStorage.getItem('accessToken'));
  expect(token).toBeTruthy();
  return token as string;
}

export async function fetchCurrentUser(page: Page) {
  const token = await getAccessToken(page);
  const response = await page.request.get(`${API_BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok()).toBeTruthy();
  return response.json() as Promise<{ email: string; fullName: string; role: string }>;
}

export async function restoreSeedCustomerProfile(page: Page) {
  const loginRes = await page.request.post(`${API_BASE}/auth/login`, {
    data: {
      email: SEED_CUSTOMER.email,
      password: SEED_CUSTOMER.password,
    },
  });
  if (!loginRes.ok()) return;

  const { accessToken } = (await loginRes.json()) as { accessToken: string };
  await page.request.patch(`${API_BASE}/auth/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: {
      fullName: SEED_CUSTOMER.fullName,
      phone: SEED_CUSTOMER.phone,
      address: SEED_CUSTOMER.address,
    },
  });
}

export async function expectLoggedOut(page: Page): Promise<void> {
  await expect(page.getByTestId('nav-login').first()).toBeVisible({
    timeout: 10_000,
  });
}

export async function openUserMenu(page: Page): Promise<void> {
  await page.getByTestId('user-menu-trigger').click();
}

export async function logout(page: Page): Promise<void> {
  await openUserMenu(page);
  await page.getByTestId('logout-button').click();
  await expectLoggedOut(page);
}

export async function registerAccount(
  page: Page,
  data: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    address: string;
  },
): Promise<void> {
  await page.goto('/register');
  await page.locator('#fullName').fill(data.fullName);
  await page.locator('#email').fill(data.email);
  await page.locator('#phone').fill(data.phone);
  await page.locator('#password').fill(data.password);
  await page.locator('#confirmPassword').fill(data.password);
  await page.locator('#address').fill(data.address);
  await page.locator('#terms').click();

  const registerResponse = page.waitForResponse(
    (res) => /\/auth\/register/.test(res.url()) && res.request().method() === 'POST',
    { timeout: 20_000 },
  );
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await registerResponse;
}

export function uniqueTestEmail(): string {
  return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@bookstore.test`;
}

export const SEED_ADMIN = {
  email: 'admin@bookstore.com',
  password: 'admin123',
};

export const SEED_STAFF = {
  email: 'staff@bookstore.com',
  password: 'staff123',
};

export async function loginAsAdmin(page: Page): Promise<void> {
  await login(page, SEED_ADMIN.email, SEED_ADMIN.password);
  await expectLoggedInAdmin(page, SEED_ADMIN.email);
}

export async function loginAsStaff(page: Page): Promise<void> {
  await login(page, SEED_STAFF.email, SEED_STAFF.password);
  await expectLoggedInAdmin(page, SEED_STAFF.email);
}
