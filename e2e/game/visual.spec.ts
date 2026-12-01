import { test } from '@playwright/test';
import { openWorld, shot } from './helpers';

/** Tour visual: captura cada região em pontos de interesse para revisão da arte (screenshots em .screenshots/). */
const SPOTS: { name: string; query: string; at?: [number, number] }[] = [
  { name: 'vila-praca', query: '', at: [28 * 32, 15 * 32] },
  { name: 'vila-norte', query: '', at: [20 * 32, 12 * 32] },
  { name: 'vila-garagem', query: '', at: [38 * 32, 31 * 32] },
  { name: 'vila-sul', query: '', at: [10 * 32, 27 * 32] },
  { name: 'vila-entardecer', query: '&time=0.8', at: [28 * 32, 15 * 32] },
  { name: 'vila-noite', query: '&time=0.9', at: [24 * 32, 18 * 32] },
  { name: 'rede-estrutura', query: '&region=rede&spawn=oeste', at: [28 * 32, 18 * 32] },
  { name: 'rede-casas', query: '&region=rede&spawn=oeste', at: [28 * 32, 28 * 32] },
  { name: 'campo-patio', query: '&region=campo&spawn=norte', at: [40 * 32, 10 * 32] },
  { name: 'campo-ocorrencia', query: '&region=campo&spawn=norte', at: [10 * 32, 11 * 32] },
  { name: 'subestacao', query: '&region=subestacao&spawn=oeste', at: [34 * 32, 18 * 32] },
  { name: 'subestacao-noite', query: '&region=subestacao&spawn=oeste&time=0.9', at: [34 * 32, 14 * 32] },
  { name: 'cidade', query: '&region=cidade&spawn=oeste', at: [20 * 32, 20 * 32] },
  { name: 'cidade-obra', query: '&region=cidade&spawn=oeste', at: [28 * 32, 30 * 32] },
];

for (const s of SPOTS) {
  test(`visual ${s.name}`, async ({ page }) => {
    await openWorld(page, s.query);
    if (s.at) {
      await page.evaluate(([x, y]) => (window as unknown as { __ENERGIA__: { api: { getWorld(): { teleport(p: { x: number; y: number }): void } } } }).__ENERGIA__.api.getWorld().teleport({ x, y }), s.at);
      await page.waitForTimeout(700);
    }
    await shot(page, s.name);
  });
}
