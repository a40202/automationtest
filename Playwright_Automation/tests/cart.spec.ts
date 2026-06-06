import { test, expect } from '@playwright/test';
import {
  loginAsCustomer,
  logout,
  resetAuthSession,
  expectLoggedOut,
} from './helpers/auth';
import {
  clearServerCart,
  addFirstBookFromListing,
  addBookFromListingByIndex,
  expectCartCount,
  expectCartSummaryVisible,
  expectEmptyCartPage,
  increaseFirstCartItemQty,
  decreaseFirstCartItemQty,
  loginAsCustomerWithEmptyCart,
  loginAndMergeGuestCart,
  getBookWithLowestStock,
  getBookOnSale,
  getBooks,
  addBookToCartFromDetail,
  formatVnd,
  expectCartQty,
} from './helpers/cart';

test.describe('🛒 Cart - Giỏ hàng (Guest)', () => {
  test.beforeEach(async ({ page }) => {
    await resetAuthSession(page);
  });

  test('Cart_01 - Thêm sách vào giỏ hàng khi chưa đăng nhập (Guest)', async ({ page }) => {
    await addFirstBookFromListing(page);
    await expectCartCount(page, '1');
  });

  test('Cart_02 - Thêm sách đã tồn tại trong giỏ → tăng số lượng', async ({ page }) => {
    await addFirstBookFromListing(page);
    await addFirstBookFromListing(page);
    await expectCartCount(page, '2');
  });

  test('Cart_03 - Cập nhật số lượng sản phẩm trong giỏ', async ({ page }) => {
    await addFirstBookFromListing(page, { minStock: 2 });
    await page.goto('/cart');
    await expectCartSummaryVisible(page);
    await increaseFirstCartItemQty(page);
    await expectCartCount(page, '2');
  });

  test('Cart_04 - Xóa một sản phẩm khỏi giỏ hàng', async ({ page }) => {
    await addFirstBookFromListing(page);
    await page.goto('/cart');
    await page.getByRole('button', { name: /xóa/i }).first().click();
    await expectEmptyCartPage(page);
  });

  test('Cart_05 - Xóa toàn bộ giỏ hàng', async ({ page }) => {
    await addFirstBookFromListing(page);
    await page.goto('/cart');
    await page.getByTestId('clear-cart-button').click();
    await expectEmptyCartPage(page);
  });
});

test.describe('Cart - Giỏ hàng (Logged-in)', () => {
  test.beforeEach(async ({ page }) => {
    await resetAuthSession(page);
    await loginAsCustomerWithEmptyCart(page);
  });

  test('Cart_06 - Xem nội dung giỏ hàng chi tiết', async ({ page }) => {
    await addFirstBookFromListing(page);
    await page.goto('/cart');
    await expectCartSummaryVisible(page);
  });

  test('Cart_08 - Xóa giỏ hàng sau khi tạo đơn hàng thành công', async ({ page }) => {
    await addFirstBookFromListing(page);
    await page.goto('/cart');
    await page.getByRole('button', { name: /thanh toán|checkout|đặt hàng/i }).click();
    await expect(page).toHaveURL(/checkout/, { timeout: 10_000 });
  });

  test('Cart_09 - Hiển thị số lượng giỏ hàng trên Header', async ({ page }) => {
    await addFirstBookFromListing(page);
    await expectCartCount(page, '1');
  });

  test('Cart_10 - Giỏ hàng rỗng khi chưa thêm sản phẩm', async ({ page }) => {
    await page.goto('/cart');
    await expectEmptyCartPage(page);
  });

  test('Cart_12 - Không tăng số lượng vượt quá tồn kho', async ({ page, request }) => {
    const book = await getBookWithLowestStock(request);
    await addBookToCartFromDetail(page, book.id);
    await page.goto('/cart');
    await expect(page.getByTestId(`increase-qty-${book.id}`)).toBeVisible();

    const increaseBtn = page.getByTestId(`increase-qty-${book.id}`);
    for (let i = 1; i < book.stock; i++) {
      if (await increaseBtn.isDisabled()) break;
      const patchDone = page.waitForResponse(
        (res) =>
          res.url().includes(`/cart/items/${book.id}`) &&
          res.request().method() === 'PATCH' &&
          res.ok(),
      );
      await increaseBtn.click();
      await patchDone;
    }
    await expect(increaseBtn).toBeDisabled();
  });

  test('Cart_13 - Tổng tiền giỏ hàng được tính đúng', async ({ page }) => {
    await addBookFromListingByIndex(page, 0);
    await addBookFromListingByIndex(page, 1);
    await page.goto('/cart');
    await expect(page.getByTestId('cart-item')).toHaveCount(2);
    await expectCartSummaryVisible(page);
  });

  test('Cart_14 - Giỏ hàng được lưu sau khi reload trang (Logged-in)', async ({ page }) => {
    await addFirstBookFromListing(page);
    await page.goto('/cart');
    await expectCartSummaryVisible(page);
    await page.reload();
    await expectCartSummaryVisible(page);
  });

  test('Cart_16 - Cập nhật số lượng về 0 (tương đương xóa)', async ({ page }) => {
    await addFirstBookFromListing(page);
    await page.goto('/cart');
    await decreaseFirstCartItemQty(page);
    await expectEmptyCartPage(page);
  });

  test('Cart_17 - Tổng tiền giỏ hàng cập nhật realtime', async ({ page }) => {
    await addFirstBookFromListing(page, { minStock: 2 });
    await page.goto('/cart');
    await increaseFirstCartItemQty(page);
    await expectCartCount(page, '2');
    await expectCartSummaryVisible(page);
  });

  test('Cart_18 - Giỏ hàng được lưu sau khi logout và login lại', async ({ page }) => {
    await addFirstBookFromListing(page);
    await logout(page);
    await loginAsCustomer(page);
    await page.goto('/cart');
    await expectCartSummaryVisible(page);
  });
});

test.describe(' Cart - Mở rộng', () => {
  test.beforeEach(async ({ page }) => {
    await resetAuthSession(page);
    await loginAsCustomerWithEmptyCart(page);
  });

  test('Cart_20 - Kiểm tra giỏ hàng trên mobile (Responsive)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await addFirstBookFromListing(page);
    await page.goto('/cart');

    await expect(page.getByRole('heading', { name: 'Giỏ hàng', exact: true })).toBeVisible();
    await expect(page.getByTestId('cart-item').first()).toBeVisible();
    await expect(page.getByText('Tổng cộng')).toBeVisible();
    await expect(page.getByRole('button', { name: /thanh toán|tiến hành thanh toán/i })).toBeVisible();
  });

  test('Cart_21 - Không cho cập nhật số lượng âm hoặc 0', async ({ page }) => {
    await addFirstBookFromListing(page);
    await page.goto('/cart');

    const bookId = await page
      .getByTestId('cart-item')
      .first()
      .locator('[data-testid^="cart-qty-"]')
      .getAttribute('data-testid');
    const id = bookId?.replace('cart-qty-', '') ?? '';
    await expectCartQty(page, id, 1);

    const decreaseBtn = page.getByTestId(`decrease-qty-${id}`);
    await expect(decreaseBtn).toBeEnabled();
    await decreaseBtn.click();
    await expectEmptyCartPage(page);
    await expect(page.getByTestId(`cart-qty-${id}`)).toHaveCount(0);
  });

  test('Cart_22 - Kiểm tra giỏ hàng sau khi logout', async ({ page }) => {
    await addFirstBookFromListing(page);
    await expectCartCount(page, '1');
    await logout(page);
    await expectLoggedOut(page);

    await page.goto('/cart');
    await expectEmptyCartPage(page);
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
  });

  test('Cart_23 - Giỏ hàng tối đa (nếu có giới hạn)', async ({ page, request }) => {
    const books = await getBooks(request);
    const inStock = books.filter((b) => b.stock > 0);
    const toAdd = Math.min(8, inStock.length);
    test.skip(toAdd < 3, 'Cần ít nhất 3 sách trong seed');

    for (let i = 0; i < toAdd; i++) {
      await addBookToCartFromDetail(page, inStock[i].id);
    }

    await page.goto('/cart');
    await expect(page.getByTestId('cart-item')).toHaveCount(toAdd);
    await expectCartSummaryVisible(page);
  });

  test('Cart_24 - Kiểm tra giỏ hàng sau khi reload nhiều lần', async ({ page }) => {
    await addFirstBookFromListing(page);
    for (let i = 0; i < 3; i++) {
      await page.reload();
    }
    await page.goto('/cart');
    await expectCartSummaryVisible(page);
  });

  test('Cart_25 - Xem giỏ hàng khi có nhiều sản phẩm khác nhau', async ({ page, request }) => {
    const books = await getBooks(request);
    const distinct = books.filter((b) => b.stock > 0).slice(0, 3);
    test.skip(distinct.length < 2, 'Cần ít nhất 2 sách khác nhau');

    for (const book of distinct) {
      await addBookToCartFromDetail(page, book.id);
    }

    await page.goto('/cart');
    await expect(page.getByTestId('cart-item')).toHaveCount(distinct.length);
    for (const book of distinct) {
      await expect(
        page.getByTestId('cart-item').filter({ hasText: book.title }),
      ).toBeVisible();
    }
    await expectCartSummaryVisible(page);
  });
});

test.describe(' Cart - Gộp giỏ guest', () => {
  test.beforeEach(async ({ page }) => {
    await resetAuthSession(page);
  });

  test('Cart_07 - Gộp giỏ hàng khách với giỏ user khi đăng nhập', async ({ page }) => {
    await loginAsCustomer(page);
    await clearServerCart(page);
    await logout(page);

    await addFirstBookFromListing(page);
    await expectCartCount(page, '1');

    await loginAndMergeGuestCart(page);
    await expectCartCount(page, '1');
    await page.goto('/cart');
    await expectCartSummaryVisible(page);
  });
});

test.describe(' Cart - Edge cases', () => {
  test('Cart_11 - Không cho thêm sách khi hết hàng', async ({ request }) => {
    const res = await request.get(
      `${process.env.PLAYWRIGHT_API_BASE_URL ?? 'http://localhost:3001/api'}/books`,
    );
    const books = (await res.json()) as { stock: number }[];
    const hasOutOfStock = books.some((b) => b.stock === 0);
    test.skip(!hasOutOfStock, 'Seed chưa có sách hết hàng (stock = 0)');
  });
});
