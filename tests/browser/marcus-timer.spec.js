// Should Marcus Launch? Timer: the MT3 preset loads with the version-card segment selected.
import { test, expect } from '@playwright/test';
import { watchErrors } from './helpers.js';

test('marcus timer opens on the 10-minute version-card segment with four steps', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/tools/should-marcus-launch-timer/');
  await expect(page.locator('[data-tabs] button')).toHaveText(['Try it · 1:00', 'Version card · 10:00', 'Quick-write · 1:00', 'Exit ticket · 4:00']);
  await expect(page.locator('[data-time]')).toHaveText('10:00');
  await expect(page.locator('[data-steps] li')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('switching to the exit ticket tab sets 4 minutes', async ({ page }) => {
  await page.goto('/tools/should-marcus-launch-timer/');
  await page.getByRole('button', { name: 'Exit ticket · 4:00' }).click();
  await expect(page.locator('[data-time]')).toHaveText('4:00');
});

test('marcus timer uses the blue accent, and the older timers stay green', async ({ page }) => {
  const ringStroke = () => page.locator('[data-ring]').evaluate((el) => getComputedStyle(el).stroke);
  const varColor = (name) => page.evaluate((n) => {
    const probe = document.createElement('div');
    probe.style.color = `var(${n})`;
    document.body.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  }, name);
  await page.goto('/tools/should-marcus-launch-timer/');
  await page.getByRole('button', { name: 'Start' }).click();
  expect(await ringStroke()).toBe(await varColor('--accent'));
  await page.goto('/tools/build-the-fund-timer/');
  await page.getByRole('button', { name: 'Start' }).click();
  expect(await ringStroke()).toBe(await varColor('--good'));
});

for (const [w, h] of [[1288, 640], [1280, 720], [1920, 1080]]) {
  test(`projector view fits on one ${w}x${h} screen: clock, all steps, and Start visible`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/tools/should-marcus-launch-timer/?embed=1');
    const go = page.getByRole('button', { name: 'Start' });
    await expect(go).toBeInViewport({ ratio: 1 });
    await expect(page.locator('[data-steps] li').last()).toBeInViewport({ ratio: 1 });
  });
}
