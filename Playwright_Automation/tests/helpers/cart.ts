import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { expectLoggedIn, login, resetAuthSession, SEED_CUSTOMER } from './auth';

const API_BASE = process.env.PLAYWRIGHT_API_BASE_URL ?? 'http://localhost:3001/api';

export async function resetBrowserSession(page: Page) {
  await resetAuthSession(page);
}

export async function clearServerCart(page: Page) {
  const token = await page.evaluate(() => localStorage.getItem('accessToken'));
  if (!token) return;
  const res = await page.request.delete(`${API_BASE}/cart`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect([200, 204]).toContain(res.status());
}

async function isLoggedInUI(page: Page) {
  return page.getByTestId('user-menu-trigger').isVisible();
}

function waitForCartAdd(page: Page) {
  return page.waitForResponse(
    (res) =>
      /\/cart\/items/.test(res.url()) &&
      res.request().method() === 'POST' &&
      res.ok(),
    { timeout: 15_000 },
  );
}

function waitForCartMerge(page: Page) {
  return page.waitForResponse(
    (res) =>
      /\/cart\/merge/.test(res.url()) &&
      res.request().method() === 'POST' &&
      res.ok(),
    { timeout: 15_000 },
  );
}

function waitForCartItemUpdate(page: Page, bookId: string) {
  return page.waitForResponse(
    (res) =>
      res.url().includes(`/cart/items/${bookId}`) &&
      (res.request().method() === 'PATCH' || res.request().method() === 'DELETE') &&
      res.ok(),
    { timeout: 15_000 },
  );
}

async function getFirstCartBookId(page: Page): Promise<string | null> {
  const testId = await page
    .getByTestId('cart-item')
    .first()
    .locator('[data-testid^="cart-qty-"]')
    .getAttribute('data-testid');
  return testId?.replace('cart-qty-', '') ?? null;
}

type BookSummary = {
  id: string;
  title: string;
  stock: number;
  price: number;
  originalPrice?: number | null;
};

export async function getBooks(request: APIRequestContext): Promise<BookSummary[]> {
  const res = await request.get(`${API_BASE}/books`);
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as BookSummary[];
}

async function getInStockBooks(page: Page, minStock = 1): Promise<BookSummary[]> {
  const res = await page.request.get(`${API_BASE}/books`);
  expect(res.ok()).toBeTruthy();
  const books = (await res.json()) as BookSummary[];
  return books.filter((b) => b.stock >= minStock);
}

async function getBookById(page: Page, bookId: string): Promise<BookSummary> {
  const res = await page.request.get(`${API_BASE}/books/${bookId}`);
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as BookSummary;
}

/** Thêm sách từ listing — tìm theo tên vì sách còn hàng có thể không ở đầu trang */
export async function addBookFromListingById(page: Page, bookId: string) {
  const book = await getBookById(page, bookId);
  await page.goto('/books');
  await page.getByPlaceholder('Tìm kiếm trong kết quả...').fill(book.title);
  const card = page.getByTestId('book-card').filter({ hasText: book.title }).first();
  await expect(card).toBeVisible({ timeout: 15_000 });

  const loggedIn = await isLoggedInUI(page);
  const addResponse = loggedIn ? waitForCartAdd(page) : null;
  await card.hover();
  await card.getByTestId('add-to-cart').click();
  if (addResponse) await addResponse;
  await expect(page.getByText(/đã thêm/i)).toBeVisible({ timeout: 8_000 });
}

/** Nút "Thêm vào giỏ" trên /books chỉ hiện khi hover card — chọn sách còn hàng từ API */
export async function addFirstBookFromListing(page: Page, options?: { minStock?: number }) {
  const minStock = options?.minStock ?? 1;
  const inStock = await getInStockBooks(page, minStock);
  expect(inStock.length).toBeGreaterThan(0);
  await addBookFromListingById(page, inStock[0].id);
}

export async function addBookFromListingByIndex(page: Page, index: number) {
  const inStock = await getInStockBooks(page, 1);
  expect(inStock.length).toBeGreaterThan(index);
  await addBookFromListingById(page, inStock[index].id);
}

export async function expectCartCount(page: Page, count: string) {
  await expect(page.getByTestId('cart-count')).toHaveText(count, { timeout: 10_000 });
}

export async function expectCartSummaryVisible(page: Page) {
  await expect(page.getByRole('heading', { name: 'Giỏ hàng', exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByTestId('cart-item').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Tạm tính')).toBeVisible();
  await expect(page.getByText('Tổng cộng')).toBeVisible();
}

export async function expectEmptyCartPage(page: Page) {
  await expect(page.getByRole('heading', { name: 'Giỏ hàng trống' })).toBeVisible({
    timeout: 10_000,
  });
}

export async function increaseFirstCartItemQty(page: Page) {
  const bookId = await getFirstCartBookId(page);
  expect(bookId).toBeTruthy();

  const increaseBtn = page.getByTestId(`increase-qty-${bookId}`);
  await expect(increaseBtn).toBeEnabled({ timeout: 5_000 });

  const loggedIn = await isLoggedInUI(page);
  const updateWait = loggedIn ? waitForCartItemUpdate(page, bookId!) : null;
  await increaseBtn.click();
  if (updateWait) await updateWait;
}

export async function decreaseFirstCartItemQty(page: Page) {
  const bookId = await getFirstCartBookId(page);
  expect(bookId).toBeTruthy();

  const loggedIn = await isLoggedInUI(page);
  const updateWait = loggedIn ? waitForCartItemUpdate(page, bookId!) : null;
  await page.getByTestId(`decrease-qty-${bookId}`).click();
  if (updateWait) await updateWait;
}

export async function getBookWithLowestStock(
  request: APIRequestContext,
): Promise<BookSummary> {
  const books = await getBooks(request);
  const inStock = books.filter((b) => b.stock > 0);
  expect(inStock.length).toBeGreaterThan(0);
  return inStock.reduce((min, b) => (b.stock < min.stock ? b : min));
}

export async function getBookOnSale(
  request: APIRequestContext,
): Promise<BookSummary> {
  const books = await getBooks(request);
  const onSale = books.find(
    (b) => b.originalPrice != null && b.originalPrice > b.price && b.stock > 0,
  );
  expect(onSale).toBeTruthy();
  return onSale!;
}

export function formatVnd(price: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(price);
}

export async function addBookToCartFromDetail(page: Page, bookId: string) {
  await page.goto(`/books/${bookId}`);
  const addBtn = page
    .locator('main')
    .getByRole('button', { name: 'Thêm vào giỏ', exact: true })
    .first();
  await expect(addBtn).toBeVisible({ timeout: 15_000 });

  const loggedIn = await isLoggedInUI(page);
  const addResponse = loggedIn ? waitForCartAdd(page) : null;
  await addBtn.click();
  if (addResponse) await addResponse;
  await expect(page.getByText(/đã thêm/i)).toBeVisible({ timeout: 8_000 });
}

export async function expectCartQty(page: Page, bookId: string, qty: number) {
  await expect(page.getByTestId(`cart-qty-${bookId}`)).toHaveText(String(qty));
}

export async function loginAsCustomerWithEmptyCart(page: Page) {
  await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
  await expect(page).toHaveURL('/', { timeout: 15_000 });
  await expectLoggedIn(page);
  await clearServerCart(page);
}

export async function loginAndMergeGuestCart(page: Page) {
  const mergeWait = waitForCartMerge(page);
  await login(page, SEED_CUSTOMER.email, SEED_CUSTOMER.password);
  await expect(page).toHaveURL('/', { timeout: 15_000 });
  await expectLoggedIn(page);
  await mergeWait;
}
