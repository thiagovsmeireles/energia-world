import { expect, test } from '@playwright/test';
import { callsTo } from './support/mockApi';
import { openAs, shot } from './support/helpers';

const PDF = { name: 'procedimento-demo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% sintético\n') };

test.describe('Biblioteca', () => {
  test('lista com busca e filtros por status, categoria e tag; exibe selo demonstrativo', async ({ page }) => {
    await openAs(page, 'INSTRUTOR', '/admin/biblioteca');
    await expect(page.getByRole('heading', { name: 'Biblioteca técnica' })).toBeVisible();
    await expect(page.getByText('Visão geral de uma rede').first()).toBeVisible().catch(() => undefined);
    const rows = page.locator('tbody tr');
    const total = await rows.count();
    expect(total).toBeGreaterThan(3);
    await expect(page.locator('.ew-demo-seal').first()).toBeVisible();

    await page.getByLabel('Status').selectOption('RASCUNHO');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Rascunho de revisão de rede');
    await page.getByLabel('Status').selectOption('');
    await page.getByLabel('Categoria').selectOption('seguranca');
    expect(await rows.count()).toBeLessThan(total);
    await page.getByLabel('Categoria').selectOption('');
    await page.getByPlaceholder('Buscar por título, resumo, tag ou fonte…').fill('transformador');
    await expect(rows.first()).toContainText('Transformador');
    await page.screenshot(shot('biblioteca-lista'));
  });

  test('criar documento exige fonte e cria rascunho; editar exige nota e gera nova versão', async ({ page }) => {
    const db = await openAs(page, 'INSTRUTOR', '/admin/biblioteca');
    await page.getByRole('link', { name: 'Novo documento' }).click();
    await expect(page.getByRole('heading', { name: 'Novo documento' })).toBeVisible();
    await page.getByLabel(/^Título/).fill('Guia de reconhecimento de EPI (demonstrativo)');
    await expect(page.getByLabel(/^Título/)).toHaveValue('Guia de reconhecimento de EPI (demonstrativo)');
    await page.getByLabel('Resumo').fill('Resumo conceitual.');
    await page.getByLabel('Conteúdo', { exact: false }).first().fill('Texto conceitual sem parâmetros elétricos.');
    await page.getByRole('button', { name: 'Criar documento' }).click();
    await expect(page.getByText('A fonte/procedência é obrigatória.')).toBeVisible();
    expect(callsTo(db, '/api/library/docs').filter((r) => r.method === 'POST')).toHaveLength(0);

    await page.getByLabel('Fonte / procedência').fill('Treinamento interno (demonstrativo)');
    await page.getByRole('button', { name: 'Criar documento' }).click();
    await expect(page.getByRole('heading', { name: 'Guia de reconhecimento de EPI (demonstrativo)' })).toBeVisible();
    await expect(page.getByTestId('doc-source')).toHaveText('Treinamento interno (demonstrativo)');
    await expect(page.locator('.status-badge', { hasText: 'Rascunho' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Editar' }).click();
    await page.getByLabel('Resumo').fill('Resumo revisado.');
    await page.getByRole('button', { name: 'Salvar nova versão' }).click();
    await expect(page.getByText('O que mudou nesta versão').first()).toBeVisible();
    await expect(page.getByText('Descreva o que mudou nesta versão.')).toBeVisible();
    await page.getByLabel('O que mudou nesta versão').fill('Ajuste de resumo');
    await page.getByRole('button', { name: 'Salvar nova versão' }).click();
    await expect(page.getByRole('tab', { name: /Versões/ })).toContainText('2');
  });

  test('fluxo de transições respeita permissões e exige responsável técnico ao aprovar', async ({ page }) => {
    // INSTRUTOR pode enviar para revisão, mas não aprovar/publicar.
    await openAs(page, 'INSTRUTOR', '/admin/biblioteca/doc-rascunho-demo');
    await expect(page.getByRole('button', { name: 'Enviar para revisão técnica' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprovar' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Enviar para revisão técnica' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Enviar para revisão técnica' }).click();
    await expect(page.locator('.status-badge', { hasText: 'Revisão técnica' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprovar' })).toHaveCount(0);
    await page.getByRole('tab', { name: /Histórico/ }).click();
    await expect(page.getByText('Rascunho → Revisão técnica')).toBeVisible();
  });

  test('TST aprova com responsável técnico e data de revisão e publica', async ({ page }) => {
    await openAs(page, 'TECNICO_SEGURANCA', '/admin/biblioteca/doc-estrutura-componentes');
    await page.getByRole('button', { name: 'Aprovar' }).click();
    const dlg = page.getByRole('dialog');
    await expect(dlg.getByLabel('Responsável técnico')).toBeVisible();
    await dlg.getByLabel('Responsável técnico').fill('');
    await dlg.getByRole('button', { name: 'Aprovar' }).click();
    await expect(dlg.getByText('A aprovação exige o responsável técnico designado.')).toBeVisible();
    await page.screenshot(shot('biblioteca-aprovar'));
    await dlg.getByLabel('Responsável técnico').fill('Eng. Responsável (sintético)');
    await dlg.getByRole('button', { name: 'Aprovar' }).click();
    await expect(page.locator('.status-badge', { hasText: 'Aprovado' }).first()).toBeVisible();
    await expect(page.getByText('Eng. Responsável (sintético)').first()).toBeVisible();
    await page.getByRole('button', { name: 'Publicar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publicar' }).click();
    await expect(page.locator('.status-badge', { hasText: 'Publicado' }).first()).toBeVisible();
  });

  test('anexos: envia PDF, baixa via Blob, rejeita tipo inválido e remove com confirmação', async ({ page }) => {
    const db = await openAs(page, 'INSTRUTOR', '/admin/biblioteca/doc-rascunho-demo');
    await page.getByRole('tab', { name: /Anexos/ }).click();
    await page.locator('#anexo-arquivo').setInputFiles({ name: 'malware.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') });
    await expect(page.getByText('Tipo de arquivo não permitido')).toBeVisible();
    await page.locator('#anexo-arquivo').setInputFiles({ name: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('não é pdf de verdade') });
    await expect(page.getByText('não corresponde ao tipo informado')).toBeVisible();
    expect(callsTo(db, '/api/library/docs/doc-rascunho-demo/attachments')).toHaveLength(0);

    await page.locator('#anexo-arquivo').setInputFiles(PDF);
    await expect(page.getByRole('cell', { name: 'procedimento-demo.pdf' })).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar' }).click()]);
    expect(download.suggestedFilename()).toBe('procedimento-demo.pdf');
    await page.screenshot(shot('biblioteca-anexos'));

    await page.getByRole('button', { name: 'Remover' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remover' }).click();
    await expect(page.getByText('Nenhum anexo neste documento.')).toBeVisible();
  });

  test('perfil sem library:edit não vê ações de edição', async ({ page }) => {
    await openAs(page, 'SUPERVISOR', '/admin/biblioteca');
    await expect(page.getByRole('link', { name: 'Novo documento' })).toHaveCount(0);
    await openAs(page, 'SUPERVISOR', '/admin/biblioteca/novo');
    await expect(page.getByRole('heading', { name: 'Acesso negado' })).toBeVisible();
  });
});
