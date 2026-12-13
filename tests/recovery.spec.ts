import { expect, test, type Locator, type Page } from '@playwright/test';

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

async function tabTo(page: Page, target: Locator) {
  for (let count = 0; count < 35; count++) {
    if (await target.evaluate(element => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

async function ready(desk: Page, staff: Page, service: string) {
  const detail = desk.getByRole('region', { name: 'Incident detail' });
  await desk.getByRole('link', { name: service, exact: true }).click();
  await expect(detail.getByRole('heading', { name: service + ' ·', exact: false })).toBeVisible();
  await detail.getByLabel('Update note').fill('Assigned for this drill.');
  await detail.getByRole('button', { name: 'Assign responder' }).click();
  await staff.getByRole('link', { name: service, exact: true }).click();
  await expect(staff.getByRole('region', { name: 'Incident detail' }).getByRole('heading', { name: service + ' ·', exact: false })).toBeVisible();
  await staff.getByLabel('Update note').fill('Started work.');
  await staff.getByRole('button', { name: 'Acknowledge assignment' }).click();
  await expect(staff.getByRole('button', { name: 'Mark repair ready' })).toBeEnabled();
  await staff.getByLabel('Update note').fill('Repair ready for local check.');
  await staff.getByRole('button', { name: 'Mark repair ready' }).click();
  await expect(detail).toContainText('Awaiting ward verification');
}

test('reports, assigns, repairs and verifies through a second browser', async ({ page: desk, browser }) => {
  let refreshes = 0;
  desk.on('websocket', socket => {
    socket.on('framereceived', ({ payload }) => {
      const refresh = typeof payload === 'string'
        ? payload.includes('"broadcast"') && payload.includes('"refresh"')
        : payload[0] === 4 && payload.includes('drill:') && payload.includes('refresh');
      if (refresh) refreshes++;
    });
  });
  await desk.goto('/');
  if (process.env.DRILL_TEST_BACKEND === 'supabase') {
    await expect(desk.getByRole('banner')).toHaveAttribute('data-backend', 'supabase');
  }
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
  await tabTo(ward, ward.getByRole('link', { name: 'Lab network', exact: true }));
  await ward.keyboard.press('Enter');
  const wardDetail = ward.getByRole('region', { name: 'Incident detail' });
  await expect(wardDetail).toBeFocused();
  const check = wardDetail.getByRole('textbox', { name: 'Local check or reason' });
  await tabTo(ward, check);
  await ward.keyboard.type('Opened the fictional lab schedule on the local terminal.');
  const confirm = wardDetail.getByRole('button', { name: 'Confirm local recovery' });
  await tabTo(ward, confirm);
  await ward.keyboard.press('Enter');
  await expect(desk.getByText('No unresolved services in your view.')).toBeVisible();
  await expect(desk.getByRole('region', { name: 'Incident detail' })).toContainText('Opened the fictional lab schedule');
  await expect(wardDetail).toBeFocused();
  await expect(wardDetail.locator('.timeline li').first()).toContainText(/Recorded .*GMT/);
  if (process.env.OUTAGE_REVIEW_CAPTURE) await wardDetail.screenshot({ path: '/tmp/outage-review-verification.png' });
  if (process.env.DRILL_TEST_BACKEND === 'supabase') expect(refreshes).toBeGreaterThan(0);
  await wardSession.close();
});

test('two browsers keep the lift unresolved after lab recovery and catch up after reconnect', async ({ page: desk, browser }) => {
  await desk.goto('/');
  await desk.getByRole('button', { name: 'Start seeded drill' }).click();
  await expect(desk.getByText('Connected', { exact: true })).toBeVisible();
  const lab = desk.getByRole('link', { name: 'Lab network', exact: true });
  const pharmacy = desk.getByRole('link', { name: 'Pharmacy lift', exact: true });
  await expect(lab).toBeVisible();
  await expect(pharmacy).toBeVisible();
  await lab.click();
  const detail = desk.getByRole('region', { name: 'Incident detail' });
  await expect(detail).toContainText('Morning service interruption');
  await expect(detail.getByRole('link', { name: 'Pharmacy lift · Pharmacy' })).toBeVisible();

  const staffContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const staff = await staffContext.newPage();
  await invite(desk, staff, 'responder');
  await expect(detail.getByLabel('Responder').locator('option')).toHaveCount(1);

  await ready(desk, staff, 'Lab network');
  await ready(desk, staff, 'Pharmacy lift');

  async function ask(page: Page, question: string) {
    await page.getByLabel('Question').fill(question);
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
  }
  await ask(desk, 'Who owns the pharmacy lift repair?');
  await expect(desk.locator('.answer')).toContainText(/Responder [0-9a-f]{8}/);
  await desk.locator('.answer').getByRole('link', { name: 'Source update' }).click();
  await expect(desk.locator('.timeline li:focus')).toContainText('Repair ready for local check');
  await ask(desk, 'Which repairs are waiting for ward verification?');
  await expect(desk.locator('.answer').getByRole('link', { name: 'Lab network · Lab' })).toBeVisible();
  await expect(desk.locator('.answer').getByRole('link', { name: 'Pharmacy lift · Pharmacy' })).toBeVisible();

  await staffContext.close();
  const wardContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const ward = await wardContext.newPage();
  await invite(desk, ward, 'ward', 'Lab');
  await ask(ward, 'Who owns the pharmacy lift repair?');
  await expect(ward.locator('.answer')).toContainText('The owner is unknown');
  await ask(ward, 'Who needs to act next on the pharmacy lift, and why?');
  await expect(ward.locator('.answer')).toContainText('I found no matching service record in your view.');
  await expect(ward.locator('.answer').getByRole('link')).toHaveCount(0);
  await expect(ward.getByRole('link', { name: 'Pharmacy lift', exact: true })).toHaveCount(0);
  // The second browser also opens an authorized coordinator screen. Its separate ward
  // tab retains the location restriction, so the test never grants ward access to the lift.
  const mirror = await wardContext.newPage();
  const deskSession = await desk.evaluate(() => Object.entries(sessionStorage));
  await mirror.addInitScript(entries => {
    for (const [key, value] of entries) sessionStorage.setItem(key, value);
  }, deskSession);
  await mirror.goto(desk.url());
  await expect(mirror.getByRole('banner').getByText('Connected', { exact: true })).toBeVisible();

  const openServices = (page: Page) => page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Unresolved services' }),
  });
  const open = openServices(desk);
  await open.getByRole('link', { name: 'Lab network', exact: true }).click();
  await expect(detail.getByRole('heading', { name: 'Lab network · Lab' })).toBeVisible();
  const liveDraft = detail.getByRole('textbox', { name: 'Update note' });
  await liveDraft.fill('Coordinator draft while awaiting the local check.');
  await expect(liveDraft).toBeFocused();
  await ward.getByRole('link', { name: 'Lab network', exact: true }).click();
  await ward.getByLabel('Local check or reason').fill('The fictional local terminal connects.');
  await ward.getByRole('button', { name: 'Confirm local recovery' }).evaluate(button => {
    button.click();
    button.click();
  });
  await expect(ward.getByText('No unresolved services in your view.')).toBeVisible();
  await expect(ward.locator('.timeline li').filter({ hasText: 'The fictional local terminal connects.' })).toHaveCount(1);
  await expect(detail.getByText('Record changed while you were editing.')).toBeVisible();
  await expect(liveDraft).toHaveValue('Coordinator draft while awaiting the local check.');
  await expect(liveDraft).toBeFocused();
  await liveDraft.clear();
  await detail.getByRole('button', { name: 'Use current record' }).click();

  for (const coordinator of [desk, mirror]) {
    const list = openServices(coordinator);
    await expect(list.getByRole('link', { name: 'Pharmacy lift', exact: true })).toBeVisible();
    await expect(list.getByRole('link', { name: 'Lab network', exact: true })).toHaveCount(0);
    await ask(coordinator, 'What is still down?');
    const answer = coordinator.locator('.answer');
    await expect(answer).toContainText('Pharmacy lift');
    await expect(answer).toContainText('Awaiting ward verification');
    await expect(answer).not.toContainText('Lab network');
    const liftRow = list.getByRole('listitem').filter({ hasText: 'Pharmacy lift' });
    const liftAnswer = answer.getByRole('listitem').filter({ hasText: 'Pharmacy lift' });
    await expect(liftAnswer.locator('time')).toHaveAttribute('datetime', (await liftRow.locator('time').getAttribute('datetime'))!);
  }

  await ask(desk, 'Which wards still need to verify repairs?');
  const deskAnswer = desk.locator('.answer');
  await expect(deskAnswer.getByRole('link', { name: 'Pharmacy lift · Pharmacy' })).toBeVisible();
  await expect(deskAnswer.getByRole('link', { name: 'Lab network · Lab' })).toHaveCount(0);
  await ask(desk, 'Who needs to act next on the pharmacy lift, and why?');
  await expect(deskAnswer).toContainText('Pharmacy staff · Check local recovery');
  await expect(deskAnswer).toContainText('Repair is ready and the affected location still needs to verify recovery.');
  await ask(desk, 'Show the evidence behind that answer.');
  await expect(deskAnswer).toContainText('These records and recorded updates support the previous answer.');
  await deskAnswer.getByRole('link', { name: 'Source update' }).click();
  await expect(detail.getByRole('heading', { name: 'Pharmacy lift · Pharmacy' })).toBeVisible();
  await expect(desk.locator('.timeline li:focus')).toContainText('Repair ready for local check.');

  const mirrorAnswerAfterLabCheck = mirror.locator('.answer');
  await mirrorAnswerAfterLabCheck.getByRole('link', { name: 'Pharmacy lift · Pharmacy', exact: true }).click();
  const mirrorDetail = mirror.getByRole('region', { name: 'Incident detail' });
  await expect(mirrorDetail.getByRole('heading', { name: 'Pharmacy lift · Pharmacy', exact: true })).toBeVisible();
  await expect(mirrorDetail).toContainText('Awaiting ward verification');
  await mirrorAnswerAfterLabCheck.getByRole('link', { name: 'Source update' }).click();
  await expect(mirrorDetail.locator('.timeline li:focus')).toContainText('Repair ready for local check.');

  const alternateContext = await browser.newContext();
  await invite(desk, await alternateContext.newPage(), 'responder');
  await alternateContext.close();

  await ask(mirror, 'Has the lab network recovered?');
  await expect(mirror.locator('.answer')).toContainText('The ward recorded a passing local check.');
  await mirror.getByRole('link', { name: 'Lab network', exact: true }).click();
  await expect(mirrorDetail.getByRole('button', { name: 'Reopen outage' })).toBeEnabled();
  const draft = 'Draft reopening note from the coordinator.';
  const draftField = mirrorDetail.getByLabel('Update note');
  await draftField.fill(draft);
  await expect(draftField).toBeFocused();
  await wardContext.setOffline(true);
  await expect(mirror.getByRole('banner').getByText('Disconnected · data may be stale')).toBeVisible();
  const detailSync = mirrorDetail.getByRole('group', { name: 'Connection and refresh' });
  await expect(detailSync).toContainText('Disconnected · data may be stale');
  const beforeReconnect = await detailSync.locator('time').getAttribute('datetime');
  await expect(mirrorDetail.getByLabel('Update note')).toHaveValue(draft);
  await expect(mirrorDetail.getByRole('button', { name: 'Reopen outage' })).toBeDisabled();
  await expect(mirror.getByRole('button', { name: 'Ask', exact: true })).toBeDisabled();
  await expect(mirror.locator('.answer')).toContainText('Stale answer');
  await expect(mirror.getByText('Disconnected. Reconnect to read current incident records.')).toBeVisible();
  await desk.getByRole('link', { name: 'Lab network', exact: true }).click();
  await expect(detail.getByRole('heading', { name: 'Lab network · Lab' })).toBeVisible();
  const reopenNote = 'The fictional lab terminal dropped its connection again.';
  await desk.getByLabel('Update note').fill(reopenNote);
  await desk.getByRole('button', { name: 'Reopen outage' }).click();
  await expect(open).toContainText(reopenNote);
  await expect(desk.getByText('Outage records have changed. Ask again for the current answer.')).toBeVisible();
  await expect(desk.locator('.answer')).toHaveCount(0);
  await expect(openServices(mirror).getByRole('link', { name: 'Lab network', exact: true })).toHaveCount(0);

  await wardContext.setOffline(false);
  await expect(mirror.getByRole('banner').getByText('Connected', { exact: true })).toBeVisible();
  await expect(draftField).toHaveValue(draft);
  await expect(draftField).toBeFocused();
  await expect(mirrorDetail.getByText('Record changed while you were editing.')).toBeVisible();
  await expect(mirror.getByRole('banner').locator('.sync-status [role=status]')).toHaveCount(1);
  await expect(detailSync.locator('[role=status]')).toHaveCount(0);
  await expect(mirrorDetail.getByRole('button', { name: 'Assign responder' })).toBeDisabled();
  await expect(mirrorDetail.getByText('Previous status: Verified')).toBeVisible();
  await expect(mirrorDetail.getByText('Current status: In progress')).toBeVisible();
  await expect(mirrorDetail.locator('.draft-review')).toContainText(reopenNote);
  await expect(detailSync).toContainText('Connected');
  await expect(detailSync.locator('time')).not.toHaveAttribute('datetime', beforeReconnect!);
  await mirrorDetail.getByRole('button', { name: 'Use current record' }).click();
  await expect(draftField).toBeFocused();
  await expect(mirrorDetail.getByRole('button', { name: 'Assign responder' })).toBeEnabled();
  await expect(mirrorDetail.getByLabel('Update note')).toHaveValue(draft);
  await expect(mirrorDetail.getByText('Record changed while you were editing.')).toHaveCount(0);
  const updatedRow = openServices(mirror).getByRole('listitem').filter({ hasText: 'Lab network' });
  await expect(updatedRow).toContainText(reopenNote);
  await expect(mirror.getByText('Outage records have changed. Ask again for the current answer.')).toBeVisible();
  await expect(mirror.locator('.answer')).toHaveCount(0);
  await expect(openServices(mirror).getByRole('link', { name: 'Pharmacy lift', exact: true })).toBeVisible();
  await ask(mirror, 'What is still down?');
  const mirrorAnswer = mirror.locator('.answer');
  await expect(mirrorAnswer).toContainText('Pharmacy lift');
  const chatUpdate = mirrorAnswer.getByRole('listitem').filter({ hasText: 'Lab network' });
  await expect(chatUpdate).toContainText(reopenNote);
  await expect(chatUpdate.locator('time')).toHaveAttribute('datetime', (await updatedRow.locator('time').getAttribute('datetime'))!);
  await chatUpdate.getByRole('link', { name: 'Source update' }).click();
  await expect(mirror.locator('.timeline li:focus')).toContainText(reopenNote);

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Start a drill' }).click();
  await expect(other.getByText('No unresolved services in your view.')).toBeVisible();
  await other.goto(desk.url());
  await expect(other.getByText('Drill access denied or expired')).toBeVisible();
  await expect(other.getByRole('link', { name: 'Pharmacy lift', exact: true })).toHaveCount(0);
  await otherContext.close();
  await wardContext.close();
  const pharmacyContext = await browser.newContext();
  const pharmacyStaff = await pharmacyContext.newPage();
  await invite(desk, pharmacyStaff, 'ward', 'Pharmacy');
  await pharmacyStaff.getByRole('link', { name: 'Pharmacy lift', exact: true }).click();
  await pharmacyStaff.getByLabel('Local check or reason').fill('The fictional lift failed its local availability check.');
  await pharmacyStaff.getByRole('button', { name: 'Record failed check' }).click();
  const pharmacyRow = open.getByRole('listitem').filter({ hasText: 'Pharmacy lift' });
  await expect(pharmacyRow).toContainText('The fictional lift failed its local availability check.');
  await expect(pharmacyRow).toContainText('In progress');
  await pharmacyContext.close();
});

test('coordinator reports more than one service under the same incident', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start seeded drill' }).click();
  await expect(page.getByText('Connected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Report outage' }).click();
  await page.locator('select[name=parent]').selectOption({ label: 'Morning service interruption' });
  await page.getByLabel('Service', { exact: true }).fill('Alder Ward phones');
  await page.getByLabel('Category').selectOption('Phones');
  await page.locator('select[name=place]').selectOption('Alder Ward');
  await page.getByLabel('Observed impact').fill('Internal extension unavailable in this fictional scenario.');
  await page.getByRole('button', { name: 'Submit report' }).click();
  await page.getByRole('link', { name: 'Alder Ward phones', exact: true }).click();
  const detail = page.getByRole('region', { name: 'Incident detail' });
  await expect(detail.getByRole('link', { name: 'Lab network · Lab' })).toBeVisible();
  await expect(detail.getByRole('link', { name: 'Pharmacy lift · Pharmacy' })).toBeVisible();
});

test('labels a dropped submission as unconfirmed and recovers the recorded result', async ({ page }) => {
  test.skip(Boolean(process.env.DRILL_TEST_URL) || process.env.DRILL_TEST_BACKEND === 'supabase', 'The transport fault intercepts only the local demo endpoint');
  await page.goto('/');
  await page.getByRole('button', { name: 'Start a drill' }).click();
  await expect(page.getByText('Connected', { exact: true })).toBeVisible();
  const oldRead = Promise.withResolvers<void>();
  const releaseOld = Promise.withResolvers<void>();
  const freshRead = Promise.withResolvers<void>();
  const releaseFresh = Promise.withResolvers<void>();
  let committed = false;
  await page.route('**/api/demo', async route => {
    const { operation } = route.request().postDataJSON();
    if (operation === 'snapshot') {
      const response = await route.fetch();
      const [arrived, release] = committed ? [freshRead, releaseFresh] : [oldRead, releaseOld];
      arrived.resolve();
      await release.promise;
      return route.fulfill({ response });
    }
    if (operation !== 'report_outage') return route.continue();
    await route.fetch();
    committed = true;
    await route.abort('failed');
  });
  await page.getByRole('button', { name: 'Report outage' }).click();
  await page.getByLabel('Incident title').fill('Fictional lost response');
  await page.getByLabel('Service', { exact: true }).fill('Supply tracker');
  await page.getByLabel('Observed impact').fill('The fictional tracker is unreachable.');
  try {
    await oldRead.promise;
    await page.getByRole('button', { name: 'Submit report' }).click();
    await expect(page.getByText('Submission unconfirmed.', { exact: false })).toBeVisible();
    releaseOld.resolve();
    await freshRead.promise;
    const banner = page.getByRole('banner');
    // Give the browser a paint after the old response, while the fresh read is still held.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await banner.getByText('Disconnected · data may be stale').isVisible()).toBe(true);
    await expect(page.getByRole('link', { name: 'Supply tracker', exact: true })).toHaveCount(0);
    releaseFresh.resolve();
    await expect(banner.getByText('Connected', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Supply tracker', exact: true })).toHaveCount(1);
    await expect(page.getByText('Submission confirmed.', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Observed impact')).toHaveValue('The fictional tracker is unreachable.');
  } finally {
    releaseOld.resolve();
    releaseFresh.resolve();
  }
});

test('filter preserves the unresolved total and keyboard reporting works at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 620 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start seeded drill' }).click();
  const unresolved = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Unresolved services' }) });
  await expect(unresolved.getByRole('heading')).toHaveText('Unresolved services 2');
  const filter = page.getByRole('searchbox', { name: 'Filter services' });
  await filter.fill('no such service');
  await expect(unresolved.getByRole('heading')).toHaveText('Unresolved services 2');
  await expect(unresolved).toContainText('Showing 0 of 2 unresolved services');
  await expect(unresolved).toContainText('No unresolved services match this filter.');
  const clear = unresolved.getByRole('button', { name: 'Clear filter' });
  await clear.focus();
  await page.keyboard.press('Enter');
  await expect(filter).toBeFocused();
  await expect(unresolved.getByRole('listitem')).toHaveCount(2);

  const toggle = page.getByRole('button', { name: 'Report outage', exact: true });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Report an outage' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('select[name=parent]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Incident title')).toBeFocused();
  await page.keyboard.type('Fictional mobile report ' + 'W'.repeat(90));
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Service', { exact: true })).toBeFocused();
  await page.keyboard.type('Lab phones');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Category')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('select[name=place]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Observed impact')).toBeFocused();
  await page.keyboard.type('Fictional internal extension is unavailable.');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Submit report' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.keyboard.press('Enter');
  await expect(unresolved.getByRole('link', { name: 'Lab phones', exact: true })).toBeVisible();
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Enter');
  const report = page.getByRole('region', { name: 'Report an outage' });
  const incident = report.getByRole('combobox', { name: 'Incident', exact: true });
  await expect(incident).toBeVisible();
  await incident.selectOption({ label: 'Fictional mobile report ' + 'W'.repeat(90) });
  await expect(incident).toHaveAccessibleDescription('Adding to Fictional mobile report ' + 'W'.repeat(90));
  await expect(report.locator('.selected-incident')).toBeVisible();
  if (process.env.OUTAGE_REVIEW_CAPTURE) await report.screenshot({ path: '/tmp/outage-review-phone-after.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Shift handoff keeps older outages and identifies the next actor after partial recovery', async ({ page: desk, browser }) => {
  await desk.goto('/');
  await desk.getByRole('button', { name: 'Start seeded drill' }).click();
  await expect(desk.getByText('Connected', { exact: true })).toBeVisible();

  await desk.getByRole('button', { name: 'Report outage' }).click();
  await desk.getByLabel('Incident title').fill('Earlier equipment outage');
  await desk.getByLabel('Service', { exact: true }).fill('Bedside phones');
  await desk.getByLabel('Category').selectOption('Phones');
  await desk.locator('select[name=place]').selectOption('Alder Ward');
  await desk.getByLabel('Observed impact').fill('Ward phones are still offline.');
  await desk.getByRole('button', { name: 'Submit report' }).click();
  const older = desk.getByRole('listitem').filter({ has: desk.getByRole('link', { name: 'Bedside phones', exact: true }) });
  await expect(older).toBeVisible();
  const cutoff = await older.locator('time').evaluate(time => {
    const afterReport = new Date(new Date(time.dateTime).getTime() + 1000);
    return new Date(afterReport.getTime() - afterReport.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  });

  const responderContext = await browser.newContext();
  const wardContext = await browser.newContext();
  try {
    const responder = await responderContext.newPage();
    await invite(desk, responder, 'responder');
    await ready(desk, responder, 'Lab network');
    await ready(desk, responder, 'Pharmacy lift');
    const ward = await wardContext.newPage();
    await invite(desk, ward, 'ward', 'Lab');
    await expect(ward.getByRole('button', { name: 'Shift handoff' })).toHaveCount(0);

    await desk.getByRole('link', { name: 'Close detail' }).click();
    await desk.getByRole('button', { name: 'Shift handoff', exact: true }).click();
    await expect(desk.getByRole('heading', { name: 'Shift handoff' })).toBeVisible();
    await desk.getByLabel('Changed since').fill(cutoff);
    const queue = desk.getByRole('region', { name: 'Unresolved services' });
    const rows = queue.getByRole('listitem');
    const row = (name: string) => rows.filter({ has: desk.getByRole('link', { name, exact: true }) });
    const lab = row('Lab network');
    const lift = row('Pharmacy lift');
    const phones = row('Bedside phones');
    await expect(rows).toHaveCount(3);
    await expect(lab).toContainText('Needed from Lab staff');
    await expect(lift).toContainText('Awaiting ward verification');
    const labLink = lab.getByRole('link', { name: 'Lab network', exact: true });
    await labLink.focus();
    await expect(labLink).toBeFocused();

    await ward.getByRole('link', { name: 'Lab network', exact: true }).click();
    await ward.getByLabel('Local check or reason').fill('The local terminal reaches the lab schedule.');
    await ward.getByRole('button', { name: 'Confirm local recovery' }).click();
    await expect(rows).toHaveCount(2);
    await expect(lab).toHaveCount(0);
    await expect(queue.getByRole('heading')).toBeFocused();
    await expect(queue.getByRole('status')).toContainText('Handoff updated. 2 unresolved services.');
    await expect(queue.getByRole('status')).toContainText('Lab network at Lab is Verified.');
    await expect(queue.getByLabel('Changed since')).toHaveAccessibleDescription(/Cutoff timezone/);
    await expect(lift.locator('time')).toContainText(/GMT/);
    if (process.env.OUTAGE_REVIEW_CAPTURE) {
      await desk.emulateMedia({ forcedColors: 'active' });
      await queue.screenshot({ path: '/tmp/outage-review-handoff.png' });
      await desk.emulateMedia({ forcedColors: 'none' });
    }
    await expect(lift.getByText(/^Responder [0-9a-f]{8}$/, { exact: true })).toBeVisible();
    await expect(lift).toContainText('Check local recovery');
    await expect(lift).toContainText('Needed from Pharmacy staff');
    await expect(lift.getByText('Changed since', { exact: true })).toBeVisible();
    await expect(rows.first()).toContainText('Bedside phones');
    await expect(phones).toContainText('Unassigned');
    await expect(phones).toContainText('Needed from Coordinator');
    await expect(phones).toContainText('No change since');

    await desk.setViewportSize({ width: 320, height: 740 });
    await expect(lift.getByText('Check local recovery')).toBeVisible();
    expect(await desk.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const time = lift.locator('time');
    const recordedAt = await time.getAttribute('datetime');
    await time.click();
    const focusedUpdate = desk.locator('.timeline li:focus');
    await expect(focusedUpdate).toContainText('Repair ready for local check.');
    await expect(focusedUpdate.locator('time')).toHaveAttribute('datetime', recordedAt!);
    await lift.getByRole('link', { name: 'Pharmacy lift' }).click();
    await expect(desk.getByRole('region', { name: 'Incident detail' }).getByRole('heading')).toContainText(['Pharmacy lift · Pharmacy', 'Service history']);
  } finally {
    await responderContext.close();
    await wardContext.close();
  }
});

test('chat clarifies an ambiguous lift and cites timestamped changes', async ({ page }) => {
  const ask = async (question: string) => {
    await page.getByLabel('Question').fill(question);
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
  };
  const response = page.locator('.answer');
  await page.goto('/');
  await page.getByRole('button', { name: 'Start seeded drill' }).click();
  await expect(page.getByRole('banner').getByText('Connected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Report outage' }).click();
  await page.getByLabel('Incident title').fill('Ward access interruption');
  await page.getByLabel('Service', { exact: true }).fill('Lift');
  await page.getByLabel('Category').selectOption('Lifts');
  await page.locator('select[name=place]').selectOption('Alder Ward');
  await page.getByLabel('Observed impact').fill('The ward lift stopped during the drill.');
  await page.getByRole('button', { name: 'Submit report' }).click();
  await expect(page.getByRole('link', { name: 'Lift', exact: true })).toBeVisible();

  await ask('Who needs to act next on the lift?');
  await expect(response).toContainText('Which service location or incident do you mean?');
  await expect(response.getByRole('link', { name: 'Lift · Alder Ward' })).toBeVisible();
  await expect(response.getByRole('link', { name: 'Pharmacy lift · Pharmacy' })).toBeVisible();
  await ask('At Pharmacy');
  await expect(response).toContainText('Coordinator · Assign responder');
  await expect(response.getByRole('listitem')).toHaveCount(1);
  await expect(response.getByRole('link', { name: 'Pharmacy lift · Pharmacy' })).toBeVisible();

  await ask('Which open items have no assigned responder?');
  await expect(response).toContainText('These unresolved services have no assigned responder.');
  await expect(response.getByRole('listitem')).toHaveCount(3);
  await ask('Which wards still need to verify repairs?');
  await expect(response).toContainText('No matching repairs in your view are recorded as awaiting ward verification.');
  await expect(response.getByRole('listitem')).toHaveCount(0);

  await page.getByRole('button', { name: 'Shift handoff', exact: true }).click();
  await ask('What changed since 2000-01-01 00:00?');
  await expect(response.getByRole('listitem')).toHaveCount(3);
  await expect(response).toContainText('After');
  await expect(response).toContainText('through');
  await expect(response).toContainText(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  const liftChange = response.getByRole('listitem').filter({ hasText: 'Lift · Alder Ward' });
  const timestamp = await liftChange.locator('time').getAttribute('datetime');
  await liftChange.getByRole('link', { name: 'Source update' }).click();
  await expect(page.getByRole('region', { name: 'Incident detail' }).getByRole('heading', { name: 'Lift · Alder Ward' })).toBeVisible();
  await expect(page.locator('.timeline li:focus')).toContainText('The ward lift stopped during the drill.');
  await expect(page.locator('.timeline li:focus time')).toHaveAttribute('datetime', timestamp!);
});

test('chat reports a failed read separately from an empty answer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start a drill' }).click();
  await expect(page.getByRole('banner').getByText('Connected', { exact: true })).toBeVisible();
  await page.getByLabel('Question').fill('Which open items have no assigned responder?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.locator('.answer')).toContainText('No unresolved services in your view are unassigned.');
  await page.route(/\/api\/demo$|\/rest\/v1\/rpc\/drill_snapshot$/, route => route.abort('failed'));
  await page.getByRole('button', { name: 'Ask', exact: true }).evaluate(button => (button as HTMLButtonElement).click());
  await expect(page.getByText('The current answer is unknown because I could not read the records.', { exact: false })).toBeVisible();
  await expect(page.locator('.answer')).toHaveCount(0);
});
