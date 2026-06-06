import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { resetAuthSession } from './auth';

export const API_BASE =
  process.env.PLAYWRIGHT_API_BASE_URL ?? 'http://localhost:3001/api';

export type Category = {
  id: string;
  name: string;
  slug?: string;
};

export type BookSummary = {
  id: string;
  title: string;
  author: string;
  isbn: string;
  categoryId?: string;
  category?: string;
  price: number;
  stock: number;
  coverImage?: string;
  rating?: number;
  reviewCount?: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
};

export async function clearSession(page: Page) {
  await resetAuthSession(page);
}

export async function getAdminToken(page: Page) {
  const token = await page.evaluate(() => localStorage.getItem('accessToken'));
  expect(token).toBeTruthy();
  return token as string;
}

export async function getCategories(request: APIRequestContext) {
  const response = await request.get(`${API_BASE}/categories`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as Category[];
}

export async function getBooks(request: APIRequestContext): Promise<BookSummary[]> {
  const res = await request.get(`${API_BASE}/books`);
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as BookSummary[];
}

export async function getInStockBooks(
  request: APIRequestContext,
  minStock = 1,
): Promise<BookSummary[]> {
  const books = await getBooks(request);
  return books.filter((b) => b.stock >= minStock);
}

export async function createBook(
  request: APIRequestContext,
  token: string,
  categoryId: string,
  overrides: Partial<BookSummary> & { description?: string; coverImage?: string } = {},
) {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const response = await request.post(`${API_BASE}/books`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      title: overrides.title ?? `E2E Book ${unique}`,
      author: overrides.author ?? 'E2E Author',
      isbn: overrides.isbn ?? `E2E-ISBN-${unique}`,
      categoryId,
      price: overrides.price ?? 150000,
      originalPrice: 180000,
      stock: overrides.stock ?? 25,
      publisher: 'E2E Publisher',
      publishYear: 2026,
      pages: 240,
      coverImage:
        overrides.coverImage ?? 'https://picsum.photos/id/24/400/600',
      description: overrides.description ?? 'Book created by Playwright E2E test.',
    },
  });

  expect(response.ok()).toBeTruthy();
  return (await response.json()) as BookSummary;
}

export async function deleteBook(
  request: APIRequestContext,
  token: string,
  bookId: string,
) {
  const response = await request.delete(`${API_BASE}/books/${bookId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect([200, 204, 404, 403]).toContain(response.status());
}

export async function openAdminBooks(page: Page) {
  await page.goto('/admin/books');
  await expect(page).toHaveURL(/\/admin\/books/);
  await expect(page.locator('table')).toBeVisible({ timeout: 15_000 });
}

export function getBookRow(page: Page, title: string) {
  return page.locator('tbody tr', { hasText: title }).first();
}

export async function searchAdminBook(page: Page, keyword: string) {
  await page.getByPlaceholder(/tên sách, tác giả, ISBN/i).fill(keyword);
  await expect(getBookRow(page, keyword)).toBeVisible({ timeout: 10_000 });
}

export async function selectCategoryInAddDialog(page: Page, categoryName: string) {
  await page.locator('[role="dialog"] #add-category').click();
  await page.getByRole('option', { name: categoryName }).click();
}

export async function openPublicBooks(page: Page) {
  await page.goto('/books');
  await expect(page.getByTestId('book-card').first()).toBeVisible({ timeout: 15_000 });
}

export async function searchPublicBook(page: Page, keyword: string) {
  await page.getByPlaceholder('Tìm kiếm trong kết quả...').fill(keyword);
  await expect(page.getByTestId('book-card').filter({ hasText: keyword }).first()).toBeVisible({
    timeout: 10_000,
  });
}

export async function selectPublicSort(page: Page, label: string) {
  const booksLoaded = page.waitForResponse(
    (res) => /\/books/.test(res.url()) && res.request().method() === 'GET' && res.ok(),
  );
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: label }).click();
  await booksLoaded;
}

export function parseVndPrices(texts: string[]): number[] {
  return texts.map((t) =>
    Number(t.replace(/[^\d]/g, '')),
  );
}
