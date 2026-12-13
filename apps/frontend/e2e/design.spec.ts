import { expect, test } from '@playwright/test';

test.describe('home', () => {
  test('leads with the hero, then category, colour, new arrivals, price and ordering sections', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Warm layers in every colour' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Shop shawls' })).toHaveAttribute('href', '/products?category=shawls');
    await expect(page.getByRole('link', { name: 'Browse everything' })).toHaveAttribute('href', '/products');
    for (const name of ['Shop by category', 'Shop by colour', 'New arrivals', 'Shop by price', 'How ordering works']) {
      await expect(page.getByRole('heading', { name })).toBeVisible();
    }
    await expect(page.getByRole('list').filter({ hasText: 'Choose and add to cart' }).getByRole('listitem')).toHaveCount(3);
  });

  test('new arrivals tabs narrow the cards by kind', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: /Classic Wool Shawl/ })).toBeVisible();
    await page.getByRole('group', { name: 'Filter new arrivals' }).getByRole('button', { name: 'Stoles' }).click();
    await expect(page.getByRole('link', { name: /Light Silk Stole/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Classic Wool Shawl/ })).toBeHidden();
  });

  test('a colour circle and a price tile open the collection already filtered', async ({ page }) => {
    await page.goto('/');
    await page.locator('#colour').getByRole('link', { name: 'Brown' }).click();
    await expect(page).toHaveURL(/colour=Brown/);
    await expect(page.getByText('1 result', { exact: true })).toBeVisible();
    await page.goto('/');
    await page.getByRole('link', { name: /Over\s*PKR 6,000/ }).click();
    await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible();
  });
});

test.describe('collection filters', () => {
  test('header search filters the collection and keeps the query in the URL', async ({ page }) => {
    await page.goto('/products');
    await page.getByLabel('Search').fill('silk');
    await page.getByLabel('Search').press('Enter');
    await expect(page).toHaveURL(/q=silk/);
    await expect(page.getByText('1 result', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /Light Silk Stole/ })).toBeVisible();
  });

  test('desktop sidebar: colour, price and in-stock filters combine and clear', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones use the filter sheet, covered below');
    await page.goto('/products');
    await expect(page.getByText('12 results', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Brown' }).click();
    await expect(page.getByText('1 result', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove Brown filter' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Brown filter' }).click();
    await expect(page.getByText('12 results', { exact: true })).toBeVisible();

    await page.getByRole('radio', { name: 'Under PKR 3,000' }).check();
    await expect(page.getByText('11 results', { exact: true })).toBeVisible();
    await page.getByRole('radio', { name: 'Over PKR 6,000' }).check();
    await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible();

    const inStock = page.getByRole('switch', { name: 'In stock only' });
    await expect(inStock).toHaveAttribute('aria-checked', 'false');
    await inStock.click();
    await expect(inStock).toHaveAttribute('aria-checked', 'true');

    await page.getByRole('button', { name: 'Clear all' }).first().click();
    await expect(page.getByText('12 results', { exact: true })).toBeVisible();
    await expect(inStock).toHaveAttribute('aria-checked', 'false');
  });

  test('phone filter sheet applies a colour and reports the count', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'desktop uses the sidebar');
    await page.goto('/products');
    await page.getByRole('button', { name: /^Filters/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Brown' }).click();
    await sheet.getByRole('button', { name: 'Show 1 result' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
    await expect(page.getByText('1 result', { exact: true })).toBeVisible();
  });
});

test.describe('product page', () => {
  test('colour options, accordions and the order bar', async ({ page }) => {
    await page.goto('/product/classic-wool-shawl');
    await expect(page.getByRole('radio', { name: /Brown/ })).toBeChecked();
    await expect(page.getByRole('radio', { name: /Black/ })).toBeDisabled();
    const about = page.locator('details#product-details');
    await expect(about).toHaveAttribute('open', '');
    await expect(about).toContainText('A warm brown wool shawl.');
    await page.getByText('Details', { exact: true }).click();
    await expect(page.getByRole('term').filter({ hasText: 'Item number' })).toBeVisible();
    await expect(page.getByRole('definition').filter({ hasText: 'ES-001' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Order on WhatsApp' }).first()).toBeVisible();
  });

  test('suggests other pieces of the same kind', async ({ page }) => {
    await page.goto('/product/light-silk-stole');
    const related = page.getByRole('region', { name: 'You may also like' });
    await expect(related.getByRole('link')).toHaveCount(4);
    await expect(related.getByRole('link', { name: /Light Silk Stole/ })).toHaveCount(0);
  });
});

test.describe('phone navigation', () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'phone-only chrome'));

  test('bottom bar replaces the hamburger; Search focuses the search box', async ({ page }) => {
    await page.goto('/');
    const bar = page.getByRole('navigation', { name: 'Quick navigation' });
    await expect(bar.getByRole('link')).toHaveCount(5);
    await expect(page.getByRole('button', { name: /navigation menu/i })).toHaveCount(0);
    await bar.getByRole('link', { name: 'Search' }).click();
    await expect(page.getByLabel('Search')).toBeFocused();
  });

  test('product pages swap the bar for a fixed order bar with the total, and keep a cart link in the header', async ({ page }) => {
    await page.goto('/product/classic-wool-shawl');
    await expect(page.getByRole('navigation', { name: 'Quick navigation' })).toHaveCount(0);
    const order = page.getByRole('link', { name: /Order on WhatsApp\s*PKR/ });
    await expect(order).toBeVisible();
    await expect(page.getByRole('link', { name: /^Cart with/ })).toBeVisible();
  });
});
