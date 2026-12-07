// Break-Even Lab lesson mode (?lesson=marcus): the Microteach 3 scenarios, switched with one click.
// Expected break-even numbers are worked out by hand: fixed costs ÷ (price − variable cost), rounded up.
import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers.js';

const URL = '/tools/break-even-lab/?lesson=marcus';

test('lesson mode loads the lesson scenarios and hides the regular activities', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(URL);
  const presets = page.locator('[data-presets] button');
  await expect(presets).toHaveText(['Ava (example)', 'Version A', 'Version B', 'Version C']);
  await expect(page.locator('label[for="be-q"]')).toHaveText('Realistic demand');
  // Ava: $200 ÷ ($12 − $4) = 25 bracelets.
  await expect(page.locator('[data-r="units"]')).toHaveText('25');
  await expect(page.locator('[data-challenges]')).toBeHidden();
  await expect(page.locator('[data-predictions]')).toBeHidden();
  expect(errors).toEqual([]);
});

test('each version shows its hand-worked break-even', async ({ page }) => {
  await page.goto(URL);
  const units = page.locator('[data-r="units"]');
  // A: $1,200 ÷ $80 = 15. B: $1,200 ÷ $75 = 16. C: $2,000 ÷ $70 = 28.57, rounded up to 29.
  for (const [name, be] of [['Version A', '15'], ['Version B', '16'], ['Version C', '29']]) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(units).toHaveText(be);
  }
  // Version C can't break even even at its 24-detail season maximum.
  await expect(page.locator('[data-r="verdict"]')).toContainText('season maximum of 24 details');
});

test('quick tests change the price like a student would', async ({ page }) => {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Version B', exact: true }).click();
  // $1,200 ÷ ($120 − $25) = 12.63, rounded up to 13.
  await page.getByRole('button', { name: 'Try a $120 price' }).click();
  await expect(page.locator('[data-r="units"]')).toHaveText('13');
  // $1,200 ÷ ($90 − $25) = 18.46, rounded up to 19.
  await page.getByRole('button', { name: 'Bundle: $90 a detail' }).click();
  await expect(page.locator('[data-r="units"]')).toHaveText('19');
});

test('a share link keeps lesson mode and the picked version', async ({ page }) => {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Version C', exact: true }).click();
  await expect(page).toHaveURL(/lesson=marcus/);
  await expect(page).toHaveURL(/g0=3/);
  await page.goto(page.url());
  await expect(page.locator('[data-r="units"]')).toHaveText('29');
});

test('the regular tool is unchanged without the lesson param', async ({ page }) => {
  await page.goto('/tools/break-even-lab/');
  await expect(page.locator('[data-presets] button').first()).toHaveText('Lemonade stand');
  await expect(page.locator('label[for="be-q"]')).toHaveText('Units you expect to sell');
  await expect(page.locator('[data-challenges]')).toBeVisible();
});

test('lesson mode passes accessibility checks in projector view', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await page.goto(`${URL}&embed=1`);
  await page.getByRole('button', { name: 'Version C', exact: true }).click();
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
