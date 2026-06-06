# Playwright E2E — BookStore

## Test auth (Đăng nhập / Đăng xuất / Đăng ký)

File: `tests/auth.spec.ts`

### Yêu cầu

1. PostgreSQL chạy và đã migrate + seed:
   ```powershell
   cd final_webbansach-main
   npm run db:up
   npm run db:migrate
   npm run db:seed
   ```

2. Cài browser Playwright (lần đầu):
   ```powershell
   cd Playwright_Automation
   npm install
   npx playwright install chromium
   ```

### Chạy test

Playwright tự khởi động backend (`:3001`) và frontend (`:3000`) nếu chưa chạy.

```powershell
cd Playwright_Automation
npm run test:auth
```

Hoặc chạy toàn bộ:

```powershell
npm test
```

Giao diện debug:

```powershell
npm run test:ui
```

### Tài khoản dùng trong test

| Vai trò   | Email                 | Mật khẩu    |
|-----------|------------------------|-------------|
| Khách hàng | customer@gmail.com   | customer123 |

Đăng ký mới dùng email unique `e2e-*@bookstore.test` để tránh trùng.
