import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const site = 'https://huacnlee.github.io/nex';
const released = async (page: Page) => Boolean(await page.locator('html').getAttribute('data-release'));

test('both languages load without errors, link to each other and name their own address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  await page.goto('./');
  await expect(page.locator('h1')).toContainText('Your programs keep running.');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${site}/`);
  expect((await page.request.get('/nex/og.png')).ok()).toBe(true);
  await page.getByRole('link', { name: '中文' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(page.locator('h1')).toContainText('程序照样在跑。');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${site}/zh-CN/`);
  expect(errors).toEqual([]);
});

test('the site serves the repository installers', async ({ page }) => {
  for (const file of ['install.sh', 'install.ps1']) {
    const response = await page.request.get(`/nex/${file}`);
    expect(response.ok()).toBe(true);
    const body = await response.text();
    expect(body).toBe(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));
    // Pages serves .ps1 without a charset, so Windows PowerShell would misread other bytes.
    if (file.endsWith('.ps1')) expect(body).toMatch(/^[\x00-\x7f]*$/);
  }
});

test('install commands show only when there is a release', async ({ page }) => {
  await page.goto('./');
  if (!(await released(page))) {
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.locator('#install')).toContainText('nsh run');
    await expect(page.locator('#install')).not.toContainText('install.sh');
    return;
  }
  await page.getByRole('tab', { name: 'macOS' }).click();
  await expect(page.locator('#command-macos')).toHaveText(`curl -fsSL ${site}/install.sh | sh`);
  await page.getByRole('tab', { name: 'macOS' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Windows' })).toBeFocused();
  await expect(page.locator('#command-windows')).toHaveText(`irm ${site}/install.ps1 | iex`);
  await page.getByRole('tab', { name: 'Windows' }).press('ArrowRight');
  await expect(page.locator('#panel-linux')).toContainText('nsh run');
});

test('programs keep running while the window is closed', async ({ page }) => {
  await page.goto('./');
  const running = page.locator('#running');
  await expect(running).toHaveText('3 programs running', { timeout: 6000 });
  await page.getByRole('button', { name: 'Close window' }).click();
  await expect(page.getByRole('button', { name: 'Split right' })).toBeDisabled();
  const before = await running.textContent();
  expect(before).toContain('3 programs still running');
  await expect(running).not.toHaveText(before!, { timeout: 3000 });
  await page.getByRole('button', { name: 'Open window' }).click();
  await page.getByRole('button', { name: 'Close pane' }).click();
  await expect(running).toHaveText('2 programs running');
});

test('the theme is remembered, and nothing overflows a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./zh-CN/');
  const before = await page.locator('html').getAttribute('data-theme');
  await page.locator('#theme-toggle').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
