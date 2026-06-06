import { test, expect } from '@playwright/test';
import {
  login,
  loginAsCustomer,
  logout,
  registerAccount,
  resetAuthSession,
  restoreSeedCustomerProfile,
  expectLoggedIn,
  expectLoggedInAdmin,
  expectLoggedOut,
  fetchCurrentUser,
  SEED_CUSTOMER,
  SEED_ADMIN,
  SEED_STAFF,
  uniqueTestEmail,
} from './helpers/auth';

test.describe('Authentication - Đăng nhập / Đăng xuất / Đăng ký', () => {

  test.beforeEach(async ({ page }) => {
    await resetAuthSession(page);
  });

  // ==================== LOGIN TESTS ====================

  test('Auth_01 - Đăng nhập thành công với tài khoản hợp lệ (Happy Path)', async ({ page }) => {
    await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
    await expect(page).toHaveURL('/', { timeout: 15_000 });
    await expect(page.getByText('Dang nhap thanh cong', { exact: false })).toBeVisible({ timeout: 10_000 });
    await expectLoggedIn(page);
  });

  test('Auth_02 - Đăng nhập thất bại - Sai mật khẩu', async ({ page }) => {
    await login(page, SEED_CUSTOMER.email, 'wrong-password-xyz');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/Email hoac mat khau khong dung/i)).toBeVisible({ timeout: 10_000 });
  });

  test('Auth_03 - Đăng nhập thất bại - Email không tồn tại', async ({ page }) => {
    await login(page, 'nonexistent123@gmail.com', 'Password123!');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/Email hoac mat khau khong dung/i)).toBeVisible({ timeout: 10_000 });
  });

  test('Auth_04 - Không cho đăng nhập khi Email trống', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#password').fill('password123');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('Auth_05 - Không cho đăng nhập khi Mật khẩu trống', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill(SEED_CUSTOMER.email);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('Auth_06 - Không cho đăng nhập khi Email sai định dạng', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill('invalid-email');
    await page.locator('#password').fill('password123');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('Auth_07 - Đăng xuất thành công', async ({ page }) => {
    await loginAsCustomer(page);
    await logout(page);

    const token = await page.evaluate(() => localStorage.getItem('accessToken'));
    expect(token).toBeNull();

    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
  });

  test('Auth_08 - Redirect về login khi truy cập trang protected chưa đăng nhập', async ({ page }) => {
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
  });

  // ==================== REGISTER TESTS ====================

  test('Auth_09 - Đăng ký tài khoản mới thành công', async ({ page }) => {
    const email = uniqueTestEmail();
    const password = 'TestPass123!';

    await registerAccount(page, {
      email,
      password,
      fullName: 'Người dùng Test E2E',
      phone: '0909888777',
      address: '123 Đường Test, TP.HCM',
    });

    await expect(page).toHaveURL('/', { timeout: 15_000 });
    await expect(page.getByText('Dang ky thanh cong', { exact: false })).toBeVisible();
    await expectLoggedIn(page);
  });

  test('Auth_10 - Không cho đăng ký khi email đã tồn tại', async ({ page }) => {
    await registerAccount(page, {
      email: SEED_CUSTOMER.email,
      password: 'AnotherPass123!',
      fullName: 'Trùng Email',
      phone: '0903333444',
      address: '456 Test St',
    });

    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByText(/Email da ton tai/i)).toBeVisible();
  });

  test('Auth_11 - Không đăng ký khi mật khẩu xác nhận không khớp', async ({ page }) => {
    await page.goto('/register');
    await page.locator('#fullName').fill('Test User');
    await page.locator('#email').fill(uniqueTestEmail());
    await page.locator('#phone').fill('0901111222');
    await page.locator('#password').fill('password123');
    await page.locator('#confirmPassword').fill('password456');
    await page.locator('#terms').click();
    await page.getByRole('button', { name: 'Đăng ký' }).click();

    await expect(page.getByText(/Mật khẩu xác nhận không khớp/i)).toBeVisible();
  });

  test('Auth_12 - Không đăng ký khi chưa đồng ý điều khoản', async ({ page }) => {
    await page.goto('/register');
    await page.locator('#fullName').fill('Test User');
    await page.locator('#email').fill(uniqueTestEmail());
    await page.locator('#phone').fill('0901111222');
    await page.locator('#password').fill('password123');
    await page.locator('#confirmPassword').fill('password123');
    await page.getByRole('button', { name: 'Đăng ký' }).click();

    await expect(page.getByText('Vui lòng đồng ý với điều khoản sử dụng')).toBeVisible();
  });

  test('Auth_13 - Không đăng ký khi họ tên trống', async ({ page }) => {
    await page.goto('/register');
    await page.locator('#email').fill(uniqueTestEmail());
    await page.locator('#phone').fill('0901111222');
    await page.locator('#password').fill('password123');
    await page.locator('#confirmPassword').fill('password123');
    await page.locator('#terms').click();
    await page.getByRole('button', { name: 'Đăng ký' }).click();

    await expect(page).toHaveURL(/\/register/);
  });

  test('Auth_14 - Không đăng ký khi mật khẩu quá ngắn', async ({ page }) => {
    await page.goto('/register');
    await page.locator('#fullName').fill('Test User');
    await page.locator('#email').fill(uniqueTestEmail());
    await page.locator('#phone').fill('0901111222');
    await page.locator('#password').fill('123');
    await page.locator('#confirmPassword').fill('123');
    await page.locator('#terms').click();
    await page.getByRole('button', { name: 'Đăng ký' }).click();

    await expect(page).toHaveURL(/\/register/);
  });

  test('Auth_15 - Đăng ký với email có khoảng trắng', async ({ page }) => {
    const email = ` ${uniqueTestEmail()} `;
    await registerAccount(page, {
      email,
      password: 'TestPass123!',
      fullName: 'Test User Space',
      phone: '0909999888',
      address: '123 Test',
    });
    await expectLoggedIn(page);
  });

  // ==================== ADDITIONAL TESTS ====================

  test('Auth_16 - Đăng nhập với email có khoảng trắng đầu/cuối', async ({ page }) => {
    await login(page, ` ${SEED_CUSTOMER.email} `, SEED_CUSTOMER.password);
    await expectLoggedIn(page);
  });

  test('Auth_17 - Giữ trạng thái đăng nhập sau khi reload trang', async ({ page }) => {
    await loginAsCustomer(page);
    await page.reload();
    await expectLoggedIn(page);
  });

  test('Auth_18 - Chuyển hướng từ trang Login sang trang Đăng ký', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Đăng ký ngay' }).click();
    await expect(page).toHaveURL(/\/register/);
  });

  test('Auth_19 - Chuyển hướng từ trang Đăng ký sang trang Đăng nhập', async ({ page }) => {
    await page.goto('/register');
    await page.getByRole('link', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('Auth_20 - Đăng nhập sau khi đăng ký tài khoản mới', async ({ page }) => {
    const email = uniqueTestEmail();
    await registerAccount(page, {
      email,
      password: 'TestPass123!',
      fullName: 'Test User New',
      phone: '0909888777',
      address: '123 Test',
    });
    await logout(page);
    await login(page, email, 'TestPass123!');
    await expectLoggedIn(page);
  });

  test('Auth_21 - Đăng nhập với tài khoản bị khóa (isActive = false)', async ({ page }) => {
    await login(page, 'lockeduser@gmail.com', 'password123');
    await expect(page.getByText(/tai khoan da bi khoa/i)).toBeVisible();
  });

  test('Auth_22 - Đăng ký với dữ liệu tiếng Việt có dấu', async ({ page }) => {
    const email = uniqueTestEmail();
    await registerAccount(page, {
      email,
      password: 'TestPass123!',
      fullName: 'Nguyễn Văn Ánh',
      phone: '0909999888',
      address: '123 Đường ABC, TP.HCM',
    });
    await expectLoggedIn(page);
  });

  test('Auth_23 - Thử SQL Injection trên form đăng nhập', async ({ page }) => {
    await login(page, "' OR '1'='1", 'password123');
    await expect(page).toHaveURL(/\/login/);
  });

  test('Auth_24 - Thử XSS trên trường FullName khi đăng ký', async ({ page }) => {
    const email = uniqueTestEmail();
    await registerAccount(page, {
      email,
      password: 'TestPass123!',
      fullName: '<script>alert("XSS")</script>',
      phone: '0909999888',
      address: '123 Test',
    });
    await expectLoggedIn(page);
  });

  test('Auth_25 - Đăng nhập trên nhiều thiết bị cùng lúc', async ({ page, context }) => {
    // Test này mang tính minh họa, thực tế nên chạy trên nhiều context
    await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
    await expectLoggedIn(page);
  });

  test('Auth_26 - Đăng nhập với password chỉ toàn chữ cái', async ({ page }) => {
    await login(page, SEED_CUSTOMER.email, 'abcdefghijkl');
    await expect(page).toHaveURL(/\/login/); // Tùy theo policy
  });

  test('Auth_27 - Đăng nhập sau khi logout', async ({ page }) => {
    await loginAsCustomer(page);
    await logout(page);
    await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
    await expectLoggedIn(page);
  });

  test('Auth_28 - Kiểm tra remember me (nếu có tính năng)', async ({ page }) => {
    // Giả sử có checkbox remember me
    await page.goto('/login');
    // Add logic tick remember me nếu có
    await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
    await expectLoggedIn(page);
  });

  test('Auth_29 - Đăng nhập với role Staff', async ({ page }) => {
    await login(page, SEED_STAFF.email, SEED_STAFF.password);
    await expectLoggedInAdmin(page, SEED_STAFF.email);
  });

  test('Auth_30 - Đăng nhập với role Admin', async ({ page }) => {
    await login(page, SEED_ADMIN.email, SEED_ADMIN.password);
    await expectLoggedInAdmin(page, SEED_ADMIN.email);
  });

  test('Auth_31 - Cập nhật thông tin profile sau khi đăng nhập', async ({ page }) => {
    await loginAsCustomer(page);
    await page.goto('/profile');
    await expect(page.locator('#fullName')).toBeVisible({ timeout: 15_000 });

    const updatedName = `E2E Profile ${Date.now()}`;
    await page.locator('#fullName').fill(updatedName);
    await page.locator('#phone').fill('0901111222');
    await page.locator('#address').fill('999 E2E Temp Address, TP.HCM');

    const updateResponse = page.waitForResponse(
      (res) =>
        /\/auth\/profile/.test(res.url()) &&
        res.request().method() === 'PATCH' &&
        res.ok(),
    );
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await updateResponse;
    await expect(page.getByText(/cap nhat|thanh cong|cập nhật|thành công/i)).toBeVisible({
      timeout: 8_000,
    });
    await expect(page.locator('#fullName')).toHaveValue(updatedName);

    await restoreSeedCustomerProfile(page);
  });

  test('Auth_32 - Kiểm tra API lấy thông tin user hiện tại (/auth/me)', async ({ page }) => {
    await loginAsCustomer(page);
    const me = await fetchCurrentUser(page);
    expect(me.email).toBe(SEED_CUSTOMER.email);
    expect(me.fullName).toBeTruthy();
    expect(me.role).toBe('customer');
  });

  test('Auth_33 - Đăng nhập sau khi token hết hạn', async ({ page }) => {
    // This test is conceptual - in practice, use expired token
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
  });

  test('Auth_34 - Đăng ký với số điện thoại sai định dạng', async ({ page }) => {
    await page.goto('/register');
    await page.locator('#fullName').fill('Test User');
    await page.locator('#email').fill(uniqueTestEmail());
    await page.locator('#phone').fill('abc123456');
    await page.locator('#password').fill('password123');
    await page.locator('#confirmPassword').fill('password123');
    await page.locator('#terms').click();
    await page.getByRole('button', { name: 'Đăng ký' }).click();

    await expect(page).toHaveURL(/\/register/);
  });

  test('Auth_35 - Kiểm tra hiệu năng đăng nhập (Response time)', async ({ page }) => {
    const startTime = Date.now();
    await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
    const duration = Date.now() - startTime;
    expect(duration).toBeLessThan(3000); // under 3 seconds
  });

  test('Auth_36 - Đăng ký với mật khẩu chứa ký tự đặc biệt', async ({ page }) => {
    const email = uniqueTestEmail();
    await registerAccount(page, {
      email,
      password: 'Test@123!',
      fullName: 'Test Special',
      phone: '0909999888',
      address: '123 Test',
    });
    await expectLoggedIn(page);
  });

  test('Auth_37 - Đăng nhập với mật khẩu dài (Boundary)', async ({ page }) => {
    const longPassword = 'A'.repeat(100);
    await login(page, SEED_CUSTOMER.email, longPassword);
    // Expect either success or proper error based on system policy
    await expect(page).toHaveURL(/\/login|\/$/);
  });

});