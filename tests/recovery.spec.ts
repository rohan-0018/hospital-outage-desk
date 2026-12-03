import { expect, test, type Page } from '@playwright/test';

async function invite(desk: Page, staff: Page, role: 'responder' | 'ward', place?: string) {
  await desk.getByLabel('Staff role').selectOption(role);
  if (place) await desk.getByLabel('Ward location').selectOption(place);
  await desk.getByRole('button', { name: 'Create invitation' }).click();
  const link = desk.getByLabel('Single-use link for a separate browser');
  await expect(link).toBeVisible();
  await staff.goto(await link.inputValue());
  await staff.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(staff.getByText('Connected', { exact: true })).toBeVisible();
}

test('reports, assigns, repairs and verifies through a second browser', async ({ page: desk, browser }) => {
  await desk.goto('/');
  await desk.getByRole('button', { name: 'Start a drill' }).click();
  await expect(desk.getByText('Connected', { exact: true })).toBeVisible();
  const responderSession = await browser.newContext();
  const responder = await responderSession.newPage();
  await invite(desk, responder, 'responder');

  await desk.getByRole('button', { name: 'Report outage' }).click();
  await desk.getByLabel('Incident title').fill('Morning service interruption');
  await desk.getByLabel('Service', { exact: true }).fill('Lab network');
  await desk.getByLabel('Category').selectOption('IT/network');
  await desk.locator('select[name=place]').selectOption('Lab');
  await desk.getByLabel('Observed impact').fill('Fictional lab terminal cannot reach the network.');
  await desk.getByRole('button', { name: 'Submit report' }).click();
  await desk.getByRole('link', { name: 'Lab network' }).click();
  await desk.getByLabel('Update note').fill('Network responder assigned.');
  await desk.getByRole('button', { name: 'Assign responder' }).click();

  await responder.getByRole('link', { name: 'Lab network' }).click();
  await responder.getByLabel('Update note').fill('Accepted the repair.');
  await responder.getByRole('button', { name: 'Acknowledge assignment' }).click();
  await expect(responder.getByRole('button', { name: 'Mark repair ready' })).toBeEnabled();
  await responder.getByLabel('Update note').fill('Network restored centrally.');
  await responder.getByRole('button', { name: 'Mark repair ready' }).click();
  await expect(desk.getByText('Awaiting ward verification', { exact: true }).first()).toBeVisible();
  await responderSession.close();

  const wardSession = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const ward = await wardSession.newPage();
  await invite(desk, ward, 'ward', 'Lab');
  await ward.getByRole('link', { name: 'Lab network' }).click();
  await ward.getByLabel('Local check or reason').fill('Opened the fictional lab schedule on the local terminal.');
  await ward.getByRole('button', { name: 'Confirm local recovery' }).click();
  await expect(desk.getByText('No unresolved services in your view.')).toBeVisible();
  await expect(desk.getByRole('region', { name: 'Incident detail' })).toContainText('Opened the fictional lab schedule');
  await wardSession.close();
});
