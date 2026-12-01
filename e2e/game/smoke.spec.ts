import { expect, test } from '@playwright/test';
import { openWorld, shot, state } from './helpers';

test('abre o sandbox na Vila e renderiza', async ({ page }) => {
  await openWorld(page);
  const s = await state(page);
  expect(s.region).toBe('vila');
  await shot(page, 'vila-inicio');
});
