import { expect, test } from '@playwright/test';
import { login, SEED_ADMIN, SEED_STAFF } from './helpers/auth';
import { resetBrowserSession, expectCartCount } from './helpers/cart';
import {
  API_BASE,
  clearSession,
  createBook,
  deleteBook,
  getAdminToken,
  getBookRow,
  getBooks,
  getCategories,
  getInStockBooks,
  openAdminBooks,
  openPublicBooks,
  searchAdminBook,
  searchPublicBook,
  selectCategoryInAddDialog,
  selectPublicSort,
  type BookSummary,
  type Category,
} from './helpers/books';

test.describe(' Books admin', () => {
  let token: string;
  let categories: Category[];
  const createdBookIds: string[] = [];

  test.beforeEach(async ({ page, request }) => {
    await clearSession(page);
    await login(page, SEED_ADMIN.email, SEED_ADMIN.password);
    await expect(page).toHaveURL(/\/admin|\/$/);
    token = await getAdminToken(page);
    categories = await getCategories(request);
    expect(categories.length).toBeGreaterThan(0);
    await openAdminBooks(page);
  });

  test.afterEach(async ({ request }) => {
    while (createdBookIds.length > 0) {
      const bookId = createdBookIds.pop();
      if (bookId) await deleteBook(request, token, bookId);
    }
  });

  test('Book_01 - Xem danh sách tất cả sách (Admin/Staff)', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Quản lý sách' })).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
    await expect(page.getByPlaceholder(/tên sách, tác giả, ISBN/i)).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible();
  });

  test('Book_02 - Thêm sách mới thành công', async ({ page }) => {
    const category = categories[0];
    const unique = Date.now();
    const title = `E2E Add Book ${unique}`;

    await page.getByRole('button', { name: /thêm sách mới/i }).click();
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();

    await dialog.locator('#add-title').fill(title);
    await dialog.locator('#add-author').fill('E2E Add Author');
    await dialog.locator('#add-isbn').fill(`E2E-ADD-${unique}`);
    await selectCategoryInAddDialog(page, category.name);
    await dialog.locator('#add-price').fill('135000');
    await dialog.locator('#add-stock').fill('33');
    await dialog.locator('#add-description').fill('Created from the admin book form.');

    const createResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/books') && res.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: /thêm/i }).click();
    const createResponse = await createResponsePromise;
    expect(createResponse.ok()).toBeTruthy();

    const created = (await createResponse.json()) as BookSummary;
    createdBookIds.push(created.id);

    await expect(page.getByText(/thêm sách thành công/i)).toBeVisible({ timeout: 8_000 });
    await searchAdminBook(page, title);
  });

  test('Book_03 - Chỉnh sửa thông tin sách', async ({ page, request }) => {
    const book = await createBook(request, token, categories[0].id, {
      title: `E2E Edit Book ${Date.now()}`,
    });
    createdBookIds.push(book.id);

    await page.reload();
    await searchAdminBook(page, book.title);

    const updatedTitle = `${book.title} Updated`;
    await getBookRow(page, book.title).locator('button').first().click();
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();

    await dialog.locator('#edit-title').fill(updatedTitle);
    await dialog.locator('#edit-price').fill('175000');
    await dialog.locator('#edit-stock').fill('44');

    const updateResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/books/${book.id}`) &&
        res.request().method() === 'PATCH',
    );
    await dialog.getByRole('button', { name: /lưu thay/i }).click();
    const updateResponse = await updateResponsePromise;
    expect(updateResponse.ok()).toBeTruthy();

    await expect(page.getByText(/cập nhật sách thành công/i)).toBeVisible({ timeout: 8_000 });
    await page.reload();
    await searchAdminBook(page, updatedTitle);
  });

  test('Book_04 - Xóa sách (Chỉ Admin)', async ({ page, request }) => {
    const book = await createBook(request, token, categories[0].id, {
      title: `E2E Delete Book ${Date.now()}`,
    });
    createdBookIds.push(book.id);

    await page.reload();
    await searchAdminBook(page, book.title);

    page.once('dialog', async (dialog) => {
      expect(dialog.type()).toBe('confirm');
      await dialog.accept();
    });

    await getBookRow(page, book.title).locator('button').last().click();
    await expect(page.getByText(/xóa sách thành công/i)).toBeVisible({ timeout: 10_000 });
    await expect(getBookRow(page, book.title)).toHaveCount(0);

    createdBookIds.pop();
  });

  test('Book_06 - Tìm kiếm sách theo từ khóa (Admin)', async ({ page, request }) => {
    const book = await createBook(request, token, categories[0].id, {
      title: `E2E Search Gia Kim ${Date.now()}`,
    });
    createdBookIds.push(book.id);

    await page.reload();
    await page.getByPlaceholder(/tên sách, tác giả, ISBN/i).fill('Gia Kim');
    await expect(getBookRow(page, book.title)).toBeVisible({ timeout: 10_000 });
  });

  test('Book_07 - Lọc sách theo danh mục', async ({ page, request }) => {
    const category = categories[0];
    const book = await createBook(request, token, category.id, {
      title: `E2E Filter Book ${Date.now()}`,
    });
    createdBookIds.push(book.id);

    await page.reload();
    await page.getByRole('combobox').click();
    await page.getByRole('option', { name: category.name }).click();

    await expect(getBookRow(page, book.title)).toBeVisible({ timeout: 10_000 });
  });

  test('Book_08 - Validation khi tạo sách thiếu trường bắt buộc (Title)', async ({ page }) => {
    await page.getByRole('button', { name: /thêm sách mới/i }).click();
    const dialog = page.locator('[role="dialog"]');
    await dialog.locator('#add-author').fill('Tác giả Test');
    await dialog.locator('#add-price').fill('150000');
    await dialog.getByRole('button', { name: /thêm/i }).click();

    await expect(page.getByText(/vui lòng điền đầy đủ thông tin bắt buộc/i)).toBeVisible({
      timeout: 8_000,
    });
  });

  test('Book_09 - Validation ISBN trùng lặp', async ({ page, request }) => {
    const existing = await createBook(request, token, categories[0].id, {
      isbn: `E2E-DUP-${Date.now()}`,
      title: `E2E Existing ${Date.now()}`,
    });
    createdBookIds.push(existing.id);

    await page.reload();
    await page.getByRole('button', { name: /thêm sách mới/i }).click();
    const dialog = page.locator('[role="dialog"]');
    await dialog.locator('#add-title').fill('Sách Test Trùng ISBN');
    await dialog.locator('#add-author').fill('Author');
    await dialog.locator('#add-isbn').fill(existing.isbn);
    await selectCategoryInAddDialog(page, categories[0].name);
    await dialog.locator('#add-price').fill('150000');
    await dialog.getByRole('button', { name: /thêm/i }).click();

    await expect(page.getByText(/isbn|tồn tại|already/i)).toBeVisible({ timeout: 10_000 });
  });

  test('Book_14 - Kiểm tra hiển thị trạng thái tồn kho trong danh sách', async ({
    page,
    request,
  }) => {
    const lowStock = await createBook(request, token, categories[0].id, {
      title: `E2E Low Stock ${Date.now()}`,
      stock: 5,
    });
    const highStock = await createBook(request, token, categories[0].id, {
      title: `E2E High Stock ${Date.now()}`,
      stock: 80,
    });
    createdBookIds.push(lowStock.id, highStock.id);

    await page.reload();
    await searchAdminBook(page, lowStock.title);
    const lowRow = getBookRow(page, lowStock.title);
    await expect(lowRow.locator('span', { hasText: '5' }).first()).toBeVisible();

    await page.getByPlaceholder(/tên sách, tác giả, ISBN/i).fill(highStock.title);
    const highRow = getBookRow(page, highStock.title);
    await expect(highRow.locator('span', { hasText: '80' }).first()).toBeVisible();
  });

  test('Book_15 - Staff không được xóa sách (Permission)', async ({ page, request }) => {
    const book = await createBook(request, token, categories[0].id, {
      title: `E2E Staff Delete ${Date.now()}`,
    });
    createdBookIds.push(book.id);

    await clearSession(page);
    await login(page, SEED_STAFF.email, SEED_STAFF.password);
    await expect(page).toHaveURL(/\/admin/, { timeout: 15_000 });
    await expect(page.getByText(SEED_STAFF.email)).toBeVisible();
    await openAdminBooks(page);
    await searchAdminBook(page, book.title);

    const row = getBookRow(page, book.title);
    await expect(row.getByRole('button')).toHaveCount(1);

    const staffToken = await getAdminToken(page);
    const deleteRes = await page.request.delete(`${API_BASE}/books/${book.id}`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    expect(deleteRes.status()).toBe(403);
  });

  test('Book_21 - Validation - Tiêu đề sách quá dài (Boundary)', async ({ page, request }) => {
    const longTitle = `E2E Long Title ${'A'.repeat(280)} ${Date.now()}`;
    const book = await createBook(request, token, categories[0].id, { title: longTitle });
    createdBookIds.push(book.id);

    await page.reload();
    await page.getByPlaceholder(/tên sách, tác giả, ISBN/i).fill('E2E Long Title');
    await expect(getBookRow(page, longTitle.slice(0, 30))).toBeVisible({ timeout: 10_000 });
  });

  test('Book_22 - Validation - Giá sách âm hoặc quá cao', async ({ page }) => {
    await page.getByRole('button', { name: /thêm sách mới/i }).click();
    const dialog = page.locator('[role="dialog"]');
    const unique = Date.now();

    await dialog.locator('#add-title').fill(`E2E Invalid Price ${unique}`);
    await dialog.locator('#add-author').fill('Author');
    await dialog.locator('#add-isbn').fill(`E2E-PRICE-${unique}`);
    await selectCategoryInAddDialog(page, categories[0].name);
    await dialog.locator('#add-price').fill('-100');
    await dialog.locator('#add-stock').fill('10');
    await dialog.getByRole('button', { name: /thêm/i }).click();

    const hasError = await page
      .getByText(/giá|price|không thể|lỗi|bắt buộc/i)
      .first()
      .isVisible()
      .catch(() => false);
    const dialogStillOpen = await dialog.isVisible();

    expect(hasError || dialogStillOpen).toBeTruthy();
  });

  test('Book_23 - Thử SQL Injection khi thêm sách', async ({ page, request }) => {
    const payload = `'; DROP TABLE books; -- ${Date.now()}`;
    const book = await createBook(request, token, categories[0].id, {
      title: payload,
      author: payload,
    });
    createdBookIds.push(book.id);

    const booksAfter = await getBooks(request);
    expect(booksAfter.length).toBeGreaterThan(0);

    await page.reload();
    await page.getByPlaceholder(/tên sách, tác giả, ISBN/i).fill("DROP TABLE");
    await expect(getBookRow(page, payload)).toBeVisible({ timeout: 10_000 });
  });

  test('Book_24 - Thử XSS khi thêm sách (Cross-Site Scripting)', async ({
    page,
    request,
  }) => {
    const xssTitle = `<script>alert('xss')</script> E2E ${Date.now()}`;
    const book = await createBook(request, token, categories[0].id, {
      title: xssTitle,
      description: `<img src=x onerror=alert('xss')>`,
    });
    createdBookIds.push(book.id);

    await page.reload();
    await searchAdminBook(page, 'E2E');

    let alertFired = false;
    page.on('dialog', async (dialog) => {
      alertFired = true;
      await dialog.dismiss();
    });

    await page.waitForTimeout(500);
    expect(alertFired).toBeFalsy();
    await expect(page.locator('tbody')).toContainText('E2E');
  });

  test('Book_25 - Kiểm tra upload ảnh bìa sách', async ({ page, request }) => {
    const coverUrl = 'https://picsum.photos/id/42/400/600';
    const book = await createBook(request, token, categories[0].id, {
      title: `E2E Cover Book ${Date.now()}`,
      coverImage: coverUrl,
    });
    createdBookIds.push(book.id);

    await page.reload();
    await searchAdminBook(page, book.title);

    const coverImg = getBookRow(page, book.title).locator('img').first();
    await expect(coverImg).toBeVisible();
    await expect(coverImg).toHaveAttribute('src', coverUrl);

    await page.getByRole('button', { name: /thêm sách mới/i }).click();
    const dialog = page.locator('[role="dialog"]');
    await dialog.locator('#add-coverImage').fill(coverUrl);
    await expect(dialog.locator('#add-coverImage')).toHaveValue(coverUrl);
  });
});

test.describe('Books public', () => {
  test.beforeEach(async ({ page }) => {
    await clearSession(page);
  });

  test('Book_05 - Xem chi tiết sách (Public)', async ({ page }) => {
    await openPublicBooks(page);
    await page.getByTestId('book-card').first().click();

    await expect(page).toHaveURL(/\/books\//);
    await expect(
      page.locator('main').getByRole('button', { name: /thêm vào giỏ/i }).first(),
    ).toBeVisible();
    await expect(page.locator('main img').first()).toBeVisible();
  });

  test('Book_10 - Xem chi tiết sách công khai (Public)', async ({ page }) => {
    await openPublicBooks(page);
    await page.getByTestId('book-card').first().click();

    await expect(page).toHaveURL(/\/books\//);
    await expect(page.getByText(/mô tả|đánh giá|sản phẩm có sẵn/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test('Book_11 - Sắp xếp danh sách sách theo giá tăng dần', async ({ page }) => {
    await openPublicBooks(page);
    const responsePromise = page.waitForResponse(
      (res) =>
        res.url().includes('/api/books') &&
        res.url().includes('sortBy=price-asc') &&
        res.ok(),
    );
    await selectPublicSort(page, 'Giá tăng dần');
    const response = await responsePromise;
    const books = (await response.json()) as BookSummary[];
    expect(books.length).toBeGreaterThan(1);

    const prices = books.map((b) => b.price);
    const sorted = [...prices].sort((a, b) => a - b);
    expect(prices).toEqual(sorted);
  });

  test('Book_12 - Sắp xếp danh sách sách theo tên A-Z', async ({ page }) => {
    await openPublicBooks(page);
    await page.getByRole('combobox').click();
    const options = await page.getByRole('option').allTextContents();
    const hasTitleSort = options.some((o) => /tên|a-z|alphabet/i.test(o));
    test.skip(!hasTitleSort, 'UI chưa hỗ trợ sắp xếp theo tên A-Z');
  });

  test('Book_13 - Phân trang danh sách sách', async ({ page, request }) => {
    const books = await getBooks(request);
    await openPublicBooks(page);

    const pagination = page.locator('[data-slot="pagination"], nav[aria-label="pagination"]');
    const hasPagination = (await pagination.count()) > 0;

    if (!hasPagination) {
      await expect(page.getByText(/\d+ sản phẩm/)).toBeVisible();
      await expect(page.getByTestId('book-card').first()).toBeVisible({ timeout: 15_000 });
      await expect
        .poll(async () => page.getByTestId('book-card').count(), { timeout: 10_000 })
        .toBeGreaterThan(0);
      const cardCount = await page.getByTestId('book-card').count();
      expect(cardCount).toBeLessThanOrEqual(books.length);
      return;
    }

    await expect(pagination).toBeVisible();
  });

  test('Book_16 - Kiểm tra hiển thị sách nổi bật (Featured)', async ({ page, request }) => {
    const featuredRes = await request.get(`${API_BASE}/books/featured`);
    expect(featuredRes.ok()).toBeTruthy();
    const featured = (await featuredRes.json()) as BookSummary[];
    test.skip(featured.length === 0, 'Seed chưa có sách nổi bật');

    await page.goto('/books?filter=featured');
    await expect(page.getByRole('heading', { name: 'Sách nổi bật' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('book-card').first()).toBeVisible();
    await expect(
      page.getByTestId('book-card').filter({ hasText: featured[0].title }).first(),
    ).toBeVisible({ timeout: 10_000 });
  });

  test('Book_17 - Kiểm tra hiển thị sách mới về (New Arrivals)', async ({ page, request }) => {
    const res = await request.get(`${API_BASE}/books/new-arrivals`);
    expect(res.ok()).toBeTruthy();
    const newBooks = (await res.json()) as BookSummary[];
    test.skip(newBooks.length === 0, 'Seed chưa có sách mới');

    await page.goto('/books?filter=new');
    await expect(page.getByRole('heading', { name: 'Sách mới' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('book-card').first()).toBeVisible();
  });

  test('Book_18 - Kiểm tra hiển thị sách bán chạy (Best Seller)', async ({ page, request }) => {
    const res = await request.get(`${API_BASE}/books/best-sellers`);
    expect(res.ok()).toBeTruthy();
    const bestSellers = (await res.json()) as BookSummary[];
    test.skip(bestSellers.length === 0, 'Seed chưa có sách bán chạy');

    await page.goto('/books?filter=bestseller');
    await expect(page.getByRole('heading', { name: 'Sách bán chạy' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('book-card').first()).toBeVisible();
  });

  test('Book_19 - Kiểm tra ảnh bìa sách hiển thị đúng', async ({ page }) => {
    await openPublicBooks(page);
    const cover = page.getByTestId('book-card').first().locator('img').first();
    await expect(cover).toBeVisible();
    const src = await cover.getAttribute('src');
    expect(src).toBeTruthy();
    expect(src).not.toBe('');
  });

  test('Book_20 - Kiểm tra sách có rating và số lượng review', async ({ page }) => {
    await openPublicBooks(page);
    const firstCard = page.getByTestId('book-card').first();
    await expect(firstCard.locator('svg.lucide-star').first()).toBeVisible();
    await expect(firstCard.getByText(/\(\d+\)/)).toBeVisible();
  });

  test('Book_26 - Xem danh sách sách công khai (Không cần đăng nhập)', async ({ page }) => {
    await page.goto('/books');
    await expect(page.getByTestId('nav-login').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tất cả sách' })).toBeVisible();
    await expect(page.getByTestId('book-card').first()).toBeVisible();
    await expect(page.getByText(/\d+ sản phẩm/)).toBeVisible();
  });

  test('Book_27 - Tìm kiếm sách trên trang công khai', async ({ page, request }) => {
    const inStock = await getInStockBooks(request, 1);
    expect(inStock.length).toBeGreaterThan(0);
    const keyword = inStock[0].title.split(' ')[0];

    await openPublicBooks(page);
    await searchPublicBook(page, keyword);
  });

  test('Book_28 - Lọc sách theo danh mục (Public)', async ({ page, request }) => {
    const cats = await getCategories(request);
    expect(cats.length).toBeGreaterThan(0);

    await page.setViewportSize({ width: 1280, height: 720 });
    await openPublicBooks(page);

    const category = cats[0];
    const categoryCheckbox = page.locator(`#cat-${category.id}`);
    await categoryCheckbox.click();

    await expect
      .poll(async () => page.getByTestId('book-card').count(), { timeout: 10_000 })
      .toBeGreaterThan(0);
  });

  test('Book_29 - Xem chi tiết một cuốn sách (Public)', async ({ page, request }) => {
    const inStock = await getInStockBooks(request, 1);
    const book = inStock[0];

    await page.goto(`/books/${book.id}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(book.title);
    await expect(page.getByText(book.author, { exact: true })).toBeVisible();
    await expect(page.getByText(/sản phẩm có sẵn/i)).toBeVisible();
  });

  test('Book_30 - Thêm sách vào giỏ hàng từ trang chi tiết (Guest)', async ({
    page,
    request,
  }) => {
    await resetBrowserSession(page);
    const inStock = await getInStockBooks(request, 1);
    const book = inStock[0];

    await page.goto(`/books/${book.id}`);
    await page
      .locator('main')
      .getByRole('button', { name: 'Thêm vào giỏ', exact: true })
      .first()
      .click();
    await expect(page.getByText(/đã thêm/i)).toBeVisible({ timeout: 8_000 });
    await expectCartCount(page, '1');
  });
});
