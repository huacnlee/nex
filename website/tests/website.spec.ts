import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const site = 'https://huacnlee.github.io/nex';
const counter = 'https://nsmetry.huacnlee-account.workers.dev';

// The page's counter, answered here: no test reaches the real one.
const counted = new Map<string, string[]>();
test.beforeEach(async ({ page }, info) => {
  const events: string[] = [];
  counted.set(info.testId, events);
  await page.exposeFunction('recordEvent', (name: string) => { events.push(name); });
  await page.route(`${counter}/**`, route => route.fulfill({ contentType: 'text/javascript', body: 'window.nsmetry = name => recordEvent(name);' }));
});

test('both languages load without errors, link to each other and name their own address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  await page.goto('./');
  await expect(page.locator('.hero-text p').last()).toHaveText('Nex is an open-source clone of Rex, built to try out what NSH can do.');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${site}/`);
  expect((await page.request.get('/nex/og.png')).ok()).toBe(true);
  await page.getByRole('link', { name: '中文' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(page.locator('.hero-text p').last()).toHaveText('Nex 是一个 Rex 的开源克隆版本，用于实验 NSH 的能力。');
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

test('the install commands are the published ones, a tab per system', async ({ page }, info) => {
  await page.goto('./');
  await expect(page.locator(`script[src="${counter}/em.js"]`)).toHaveAttribute('data-domain', 'nex');
  await page.getByRole('tab', { name: 'macOS' }).click();
  await expect(page.locator('#command-macos')).toHaveText(`curl -fsSL ${site}/install.sh | sh`);
  await page.getByRole('tab', { name: 'macOS' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Windows' })).toBeFocused();
  await expect(page.locator('#command-windows')).toHaveText(`irm ${site}/install.ps1 | iex`);
  await expect(page.locator('#command-macos')).toBeHidden();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`irm ${site}/install.ps1 | iex`);
  await expect.poll(() => counted.get(info.testId)).toEqual(['copy_install']);
  await page.getByRole('tab', { name: 'Linux' }).click();
  await expect(page.locator('#command-linux')).toHaveText(`curl -fsSL ${site}/install.sh | sh`);
});

test('the screenshots load at their declared sizes', async ({ page }) => {
  await page.goto('./');
  for (const name of ['Sidebar', 'Toolbar', 'Compact', 'Palette', 'Light']) {
    await page.getByRole('tab', { name, exact: true }).click();
    const image = page.locator('.shot img:visible');
    await expect(image).toHaveCount(1);
    await expect.poll(() => image.evaluate((e: HTMLImageElement) => `${e.naturalWidth}x${e.naturalHeight}`))
      .toBe(`${await image.getAttribute('width')}x${await image.getAttribute('height')}`);
  }
});

test('the theme is remembered, and nothing overflows a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./zh-CN/');
  const before = await page.locator('html').getAttribute('data-theme');
  await page.locator('#theme-toggle').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark');
  for (const path of ['./', './zh-CN/']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});
