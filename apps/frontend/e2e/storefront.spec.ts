import { expect, test } from '@playwright/test';

test('customer can browse, search and filter the collection', async ({ page }) => {
  await page.goto('/products');
  await expect(page.getByRole('heading', { name: 'All products' })).toBeVisible();
  await expect(page.getByText('12 results', { exact: true })).toBeVisible();
  await page.getByLabel('Search').fill('silk');
  await page.getByLabel('Search').press('Enter');
  await expect(page.getByRole('link', { name: /Light Silk Stole/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Classic Wool Shawl/ })).toBeHidden();
  await page.getByLabel('Search').fill('');
  await page.getByLabel('Search').press('Enter');
  await page.getByLabel('Sort by').selectOption('price_desc');
  await expect(page.getByRole('link').filter({ hasText: 'Classic Wool Shawl' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Product pages' })).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  // Phones show filters in a bottom sheet; desktop shows them in the sidebar.
  const sheet = page.getByRole('button', { name: /^Filters/ });
  if (await sheet.isVisible()) await sheet.click();
  await page.getByRole('button', { name: 'Shawls', exact: true }).click();
  if (await sheet.isVisible()) await page.getByRole('button', { name: /^Show \d+ result/ }).click();
  await expect(page.getByText('1 result', { exact: true })).toBeVisible();
});

test('collection recovers from an API failure and handles an empty feed', async ({ page }) => {
  await page.route('http://127.0.0.1:4100/products/**', async (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Unavailable' }) }));
  await page.goto('/products');
  await expect(page.getByRole('heading', { name: 'Collection unavailable' })).toBeVisible();
  await page.unroute('http://127.0.0.1:4100/products/**');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('12 results', { exact: true })).toBeVisible();

  await page.route('http://127.0.0.1:4100/products/**', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], next_cursor: null }) }));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'The collection is being prepared' })).toBeVisible();
});

test('product selection creates a complete WhatsApp order', async ({ page }) => {
  await page.goto('/product/classic-wool-shawl');
  await expect(page.getByRole('heading', { name: 'Classic Wool Shawl' })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Black/ })).toBeDisabled();
  await page.getByLabel('Increase quantity').click();
  const order = page.getByRole('link', { name: 'Order on WhatsApp' }).first();
  await expect(order).toHaveAttribute('href', /wa\.me\/923001234567/);
  const href = await order.getAttribute('href');
  const message = decodeURIComponent(href || '');
  for (const value of ['Classic Wool Shawl', 'Brown', 'Free Size', 'Quantity: 2', 'ES-001', 'PKR', 'classic-wool-shawl']) expect(message).toContain(value);
});

test('a product page backend outage shows a retryable error, not a 404', async ({ page }) => {
  await page.goto('/product/unavailable-product');
  await expect(page.getByRole('alert').filter({ has: page.getByRole('heading', { name: 'This product could not be loaded', exact: true }) })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await page.goto('/product/no-such-product');
  await expect(page.getByRole('heading', { name: 'This page could not be found.' })).toBeVisible();
});

test('navigation and customer information pages work', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Browse everything' }).click();
  await expect(page).toHaveURL(/\/products$/);
  await page.goto('/delivery');
  await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();
  await page.goto('/missing-page');
  await expect(page.getByRole('heading', { name: 'This page could not be found.' })).toBeVisible();
});
