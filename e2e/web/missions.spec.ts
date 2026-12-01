import { expect, test } from '@playwright/test';
import { callsTo } from './support/mockApi';
import { openAs, shot } from './support/helpers';

test.describe('Missões', () => {
  test('lista por status e abre o editor de uma missão existente', async ({ page }) => {
    await openAs(page, 'TECNICO_SEGURANCA', '/admin/missoes');
    await expect(page.getByRole('heading', { name: 'Missões', exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Rascunho/ })).toContainText('1');
    await page.getByRole('tab', { name: /Rascunho/ }).click();
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.getByRole('tab', { name: /Todas/ }).click();
    await page.screenshot(shot('missoes-lista'));
    await page.getByRole('link', { name: 'Boas-vindas à Vila Energia' }).click();
    await expect(page.getByRole('heading', { name: 'Boas-vindas à Vila Energia' })).toBeVisible();
    await expect(page.getByTestId('validation-panel')).toContainText('Nenhum erro de validação');
  });

  test('editor: nova missão em branco mostra erros ao vivo e bloqueia o salvamento; corrigir libera e salva', async ({ page }) => {
    const db = await openAs(page, 'INSTRUTOR', '/admin/missoes/nova');
    const panel = page.getByTestId('validation-panel');
    await expect(panel).toContainText('impede');
    await expect(panel).toContainText('Missão sem identificador');
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    await page.screenshot(shot('missao-editor-erros'));

    await page.getByLabel(/^Identificador\*?$/).fill('m99-teste-editor');
    await page.getByLabel(/^Nome\*?$/).fill('Missão de teste do editor');
    await expect(panel).toContainText('Diálogo sem texto');
    await page.getByTestId('node-n1').click();
    await page.getByLabel('Quem fala').fill('Instrutora Ana');
    await page.getByLabel(/^Fala\*?$/).fill('Bem-vindo ao treinamento demonstrativo.');
    await expect(panel).not.toContainText('Diálogo sem texto');
    await expect(panel).toContainText('Nó final sem mensagem de desfecho');
    await expect(panel).toContainText('Nenhum erro de validação');
    await expect(page.getByRole('button', { name: 'Salvar' })).toBeEnabled();
    expect(callsTo(db, '/api/admin/missions').filter((r) => r.method === 'POST')).toHaveLength(0);

    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page).toHaveURL(/\/admin\/missoes\/m99-teste-editor$/);
    await expect(page.getByRole('heading', { name: 'Missão de teste do editor' })).toBeVisible();
    const posts = callsTo(db, '/api/admin/missions').filter((r) => r.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(db.missions.find((m) => m.id === 'm99-teste-editor')?.status).toBe('RASCUNHO');
  });

  test('editor de decisão: opção insegura zera pontos e interrompe; erro de justificativa aparece', async ({ page }) => {
    await openAs(page, 'INSTRUTOR', '/admin/missoes/nova');
    await page.getByTestId('node-n1').click();
    await page.getByRole('button', { name: 'Decisão' }).click();
    const editor = page.getByTestId('node-editor');
    await expect(editor).toContainText('Decisão');
    const panel = page.getByTestId('validation-panel');
    await expect(panel).toContainText('Decisão sem enunciado');
    await expect(panel).toContainText('sem justificativa educacional');
    const choiceB = page.getByTestId('choice-b');
    await choiceB.getByLabel('Classificação de segurança').selectOption('insegura');
    await expect(choiceB.getByLabel('Pontos educacionais')).toBeDisabled();
    await expect(choiceB.getByLabel('Pontos educacionais')).toHaveValue('0');
    await expect(choiceB.getByLabel(/Interrompe a simulação/)).toBeChecked();
    await page.screenshot(shot('missao-editor-decisao'));
  });

  test('pré-visualização jogável local percorre a missão sem gravar nada', async ({ page }) => {
    const db = await openAs(page, 'INSTRUTOR', '/admin/missoes/m01-boas-vindas');
    await expect(page.getByTestId('validation-panel')).toContainText('Nenhum erro de validação');
    const before = db.requests.length;
    await page.getByRole('button', { name: 'Pré-visualizar' }).click();
    const preview = page.getByTestId('mission-preview');
    await expect(preview).toContainText('nenhum resultado, XP ou progresso é gravado');
    // avança por diálogos/objetivos até uma decisão ou o resultado
    for (let i = 0; i < 12; i++) {
      if (await page.getByTestId('preview-outcome').isVisible()) break;
      const cont = preview.getByRole('button', { name: 'Continuar' });
      const sim = preview.getByRole('button', { name: /^Simular:/ });
      const choice = preview.locator('.preview__choice').first();
      if (await cont.isVisible()) await cont.click();
      else if (await sim.isVisible()) await sim.click();
      else if (await choice.isVisible()) await choice.click();
    }
    await expect(page.getByTestId('preview-outcome')).toBeVisible();
    await page.screenshot(shot('missao-preview'));
    await page.getByRole('button', { name: 'Fechar' }).first().click();
    // nenhuma chamada de rede foi feita pela pré-visualização
    expect(db.requests.length).toBe(before);
  });

  test('transição de status só aparece com permissão; salvar alterações pendentes bloqueia a transição', async ({ page }) => {
    await openAs(page, 'INSTRUTOR', '/admin/missoes/m02-reconhecer-estrutura');
    // INSTRUTOR tem missions:edit mas não missions:publish: só enviaria para revisão técnica
    await expect(page.getByRole('button', { name: 'Enviar para revisão técnica' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprovar' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Publicar' })).toHaveCount(0);
    await page.getByLabel(/^Descrição\*?$/).fill('Descrição alterada');
    await expect(page.getByRole('button', { name: 'Enviar para revisão técnica' })).toBeDisabled();
  });

  test('SUPERVISOR consulta mas não edita (controles de edição ocultos)', async ({ page }) => {
    await openAs(page, 'SUPERVISOR', '/admin/missoes/m01-boas-vindas');
    await expect(page.getByText('não editá-las')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Adicionar opção' })).toHaveCount(0);
    await expect(page.getByLabel(/^Nome\*?$/)).toBeDisabled();
  });
});
