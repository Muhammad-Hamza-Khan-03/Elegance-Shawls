import { expect, test, type Page } from '@playwright/test';

// Admin Emerald: sidebar shell, dashboard, product table with an editing drawer, and the photo uploader (fake storage in mock-api.mjs).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const png = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG });

async function signIn(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill('test-owner-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Store overview' })).toBeVisible();
}

const openNewProductPhotos = async (page: Page) => {
  await page.goto('/admin/products?new=1');
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await drawer.getByRole('tab', { name: 'Photos' }).click();
  return drawer;
};

test('login hides the password until asked and the shell lists every admin area', async ({ page, isMobile }) => {
  await page.goto('/admin/login');
  const password = page.getByLabel('Password');
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await signIn(page);
  const nav = page.getByRole('navigation', { name: 'Admin navigation' });
  for (const name of ['Dashboard', 'Products', 'Staged products', 'Enquiries', 'WhatsApp']) await expect(nav.getByRole('link', { name: new RegExp(`^${name}`) })).toBeVisible();
  await expect(nav.getByRole('link', { name: /^Dashboard/ })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'View storefront' })).toBeVisible();
  if (!isMobile) await expect(page.getByText('owner@example.test')).toBeVisible();
});

test('dashboard shows the store numbers, what needs attention and the time range', async ({ page }) => {
  await signIn(page);
  await expect(page.getByText('Live products')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible();
  await expect(page.getByText('Classic Wool Shawl, Black is out of stock')).toBeVisible();   // the mock's sold-out colour
  await expect(page.getByRole('heading', { name: 'Recent enquiries' })).toBeVisible();
  const range = page.getByRole('group', { name: 'Time range' });
  await expect(range.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
  await range.getByRole('button', { name: 'Today' }).click();
  await expect(range.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');
  for (const gone of ['Quick actions', 'Products by category', 'Open WhatsApp settings']) await expect(page.getByText(gone)).toHaveCount(0);
  await page.getByRole('link', { name: 'New product' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('products list filters by status tab and opens a product in the drawer', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/products');
  await expect(page.getByRole('heading', { name: 'Products', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Draft/ }).click();
  await expect(page.getByText('No products match the current filters.')).toBeVisible();
  await page.getByRole('button', { name: /^All/ }).click();
  await page.getByRole('button', { name: 'Edit Classic Wool Shawl' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('heading', { name: 'Classic Wool Shawl' })).toBeVisible();
  await expect(drawer.getByLabel('Product name')).toHaveValue('Classic Wool Shawl');
  await drawer.getByRole('tab', { name: 'Colours and stock' }).click();
  await expect(drawer.getByRole('region', { name: 'Colour 1' })).toBeVisible();
  await drawer.getByRole('button', { name: 'Close editor' }).click();
  await expect(drawer).toBeHidden();
});

test.describe('photo upload', () => {
  test('uploads PNG photos, marks the first as cover and lets the admin change it', async ({ page }) => {
    await signIn(page);
    const drawer = await openNewProductPhotos(page);
    await expect(drawer.getByText('0 photos')).toBeVisible();

    await drawer.getByLabel(/browse files/).setInputFiles([png('first.png'), png('second.png')]);
    await expect(drawer.getByText('2 photos')).toBeVisible();
    await expect(drawer.getByAltText('Photo 1 (cover)')).toBeVisible();
    await expect(drawer.getByText('first.png')).toBeVisible();

    await drawer.getByRole('button', { name: 'Make cover' }).click();
    await expect(drawer.getByAltText('Photo 1 (cover)')).toHaveAttribute('src', /second\.png/);

    await drawer.getByRole('button', { name: 'Remove photo 1' }).click();
    await expect(drawer.getByText('1 photo', { exact: true })).toBeVisible();
    await expect(drawer.getByAltText('Photo 1 (cover)')).toHaveAttribute('src', /first\.png/);
  });

  test('refuses other file types in the browser and shows the server reason when storage is full', async ({ page }) => {
    await signIn(page);
    const drawer = await openNewProductPhotos(page);
    await drawer.getByLabel(/browse files/).setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(drawer.getByRole('alert')).toContainText('only PNG and JPG images can be uploaded');
    await drawer.getByLabel(/browse files/).setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(4_000_001) });
    await expect(drawer.getByRole('alert')).toContainText('at most 4 MB');
    await drawer.getByLabel(/browse files/).setInputFiles(png('full.png'));
    await expect(drawer.getByRole('alert')).toContainText('90% full');
    await expect(drawer.getByText('0 photos')).toBeVisible();
  });

  test('a colour can take its own image through the same uploader', async ({ page }) => {
    await signIn(page);
    await page.goto('/admin/products?new=1');
    const drawer = page.getByRole('dialog');
    await drawer.getByRole('tab', { name: 'Colours and stock' }).click();
    await drawer.getByLabel('Upload variant image').setInputFiles(png('maroon.png'));
    await expect(drawer.getByAltText('Variant image 1')).toHaveAttribute('src', /maroon\.png/);
  });
});
