import { expect, test, type Page } from '@playwright/test';

const unresolved = [
  ['Bedside phones', 'Alder Ward', 'Unassigned', 'Assign responder'],
  ['Scheduling terminals', 'Birch Ward', 'Responder A', 'Continue repair and post an update'],
  ['Pharmacy lift', 'Pharmacy', 'Responder B', 'Check local recovery'],
];
const verified = ['Lab network', 'Lab', 'Responder A', 'No action pending'];

async function startEvening(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Evening shift handoff' }).click();
  await expect(page.getByRole('heading', { name: 'Evening shift handoff' })).toBeVisible();
  await expect(page.getByText('Timer running')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Answer key' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Unresolved services' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Start timer' }).click();
  await expect(page.getByText('Timer running')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Answer key' })).toHaveCount(0);
}

async function enterRows(page: Page, entries: string[][]) {
  for (const [index, [service, location, owner, action]] of entries.entries()) {
    if (index) await page.getByRole('button', { name: 'Add row' }).click();
    const row = page.getByRole('group', { name: 'Handoff row ' + (index + 1), exact: true });
    await row.getByLabel('Service', { exact: true }).fill(service);
    await row.getByLabel('Location').selectOption(location);
    await row.getByLabel('Assigned responder').selectOption(owner);
    await row.getByLabel('Next action').selectOption(action);
  }
}

const cases = [
  { name: 'perfect handoff', entries: unresolved, missed: 0, extra: 0, actions: 3 },
  { name: 'omitted item', entries: unresolved.slice(0, 2), missed: 1, extra: 0, actions: 2 },
  { name: 'verified recovery reported as open', entries: [...unresolved, verified], missed: 0, extra: 1, actions: 3 },
];

for (const scenario of cases) {
  test('Evening shift scoring — ' + scenario.name, async ({ page, browser }) => {
    await startEvening(page);
    await enterRows(page, scenario.entries);
    await page.getByRole('button', { name: 'Submit handoff' }).click();
    const task = page.getByRole('region', { name: 'Handoff task' });
    await expect(task).toContainText(/Elapsed time \d+\.\d seconds/);
    await expect(task).toContainText('Missed items ' + scenario.missed);
    await expect(task).toContainText('Extra items ' + scenario.extra);
    await expect(task).toContainText('Correct next actions ' + scenario.actions + ' of 3');
    await expect(task).toContainText('Correct owners ' + scenario.actions + ' of 3');
    const key = page.getByRole('region', { name: 'Answer key' });
    await expect(key.getByRole('link')).toHaveCount(3);
    if (scenario.missed) await expect(key.getByText('Missed item')).toBeVisible();
    if (scenario.extra) await expect(key.getByText('Lab network · Lab')).toBeVisible();
    if (scenario.name === 'perfect handoff') {
      const other = await browser.newContext();
      try {
        const visitor = await other.newPage();
        await visitor.goto(page.url());
        await expect(visitor.getByText('Drill access denied or expired')).toBeVisible();
        await expect(visitor.getByRole('heading', { name: 'Answer key' })).toHaveCount(0);
        await page.getByRole('button', { name: 'New evening drill' }).click();
        await expect(page.getByRole('button', { name: 'Start timer' })).toBeEnabled();
        await expect(page.getByRole('heading', { name: 'Answer key' })).toHaveCount(0);
        await page.getByRole('button', { name: 'Start seeded drill' }).click();
        await expect(page.getByRole('link', { name: 'Lab network', exact: true })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Pharmacy lift', exact: true })).toBeVisible();
      } finally {
        await other.close();
      }
    }
  });
}
