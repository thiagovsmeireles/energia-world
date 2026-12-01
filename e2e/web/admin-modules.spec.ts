import { API } from '@energia/contracts';
import { expect, test } from '@playwright/test';
import { openAs, shot } from './support/helpers';
import { callsTo } from './support/mockApi';

test.describe('Usuários e equipes', () => {
  test('GESTOR lista usuários com nível/XP, cria usuário e valida o formulário', async ({ page }) => {
    const db = await openAs(page, 'GESTOR', '/admin/usuarios');
    await expect(page.getByRole('heading', { name: 'Usuários e colaboradores' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /Nível/ })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /XP/ })).toBeVisible();
    // GESTOR tem users:view mas não users:manage: sem ações de edição
    await expect(page.getByRole('button', { name: 'Novo usuário' })).toHaveCount(0);
    await page.screenshot(shot('usuarios-gestor'));
    expect(callsTo(db, API.admin.users).filter((r) => r.method === 'POST')).toHaveLength(0);
  });

  test('ADMIN cria usuário, filtra por perfil e anonimiza com confirmação LGPD', async ({ page }) => {
    const db = await openAs(page, 'ADMIN', '/admin/usuarios');
    await page.getByRole('button', { name: 'Novo usuário' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByRole('button', { name: 'Criar usuário' }).click();
    await expect(dlg.getByText('Informe um e-mail válido.')).toBeVisible();
    await expect(dlg.getByText('Informe o nome completo (mín. 3 caracteres).')).toBeVisible();
    await dlg.getByLabel(/^Nome completo/).fill('Carla Dias (sintético)');
    await dlg.getByLabel(/^E-mail/).fill('carla.dias@energia.demo');
    await dlg.getByLabel(/^Apelido/).fill('carla.d');
    await dlg.getByLabel(/^Senha inicial/).fill('Energia@2026');
    await dlg.getByRole('button', { name: 'Criar usuário' }).click();
    await expect(page.getByText('Usuário criado.')).toBeVisible();
    await expect(page.getByRole('cell', { name: /^Carla Dias/ })).toBeVisible();
    expect(db.users.some((u) => u.email === 'carla.dias@energia.demo')).toBe(true);

    await page.getByLabel('Perfil').first().selectOption('INSTRUTOR');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.getByLabel('Perfil').first().selectOption('');

    await page.getByRole('button', { name: 'Anonimizar Carla Dias (sintético)' }).click();
    const confirm = page.getByRole('dialog');
    await expect(confirm).toContainText('irreversível');
    await expect(confirm).toContainText('LGPD');
    await page.screenshot(shot('usuarios-anonimizar'));
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    expect(callsTo(db, '/api/admin/users/').filter((r) => r.path.endsWith('/anonymize'))).toHaveLength(0);

    await page.getByRole('button', { name: 'Anonimizar Carla Dias (sintético)' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Anonimizar definitivamente' }).click();
    await expect(page.getByText('Dados pessoais anonimizados')).toBeVisible();
    await expect(page.getByRole('cell', { name: /^Usuário anonimizado/ })).toBeVisible();
  });

  test('colunas de nível e XP somem quando a API não as devolve', async ({ page }) => {
    const db = await openAs(page, 'SUPERVISOR', '/admin');
    await page.route('http://127.0.0.1:3333/api/admin/users*', async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': 'http://127.0.0.1:3000', 'access-control-allow-headers': 'authorization,content-type,accept', 'access-control-allow-methods': 'GET' } });
      const rows = db.users.map((u) => ({ ...u, createdAt: '2026-10-01T00:00:00.000Z', lastSeenAt: null, level: null, xp: null, muted: false }));
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': 'http://127.0.0.1:3000' }, body: JSON.stringify(rows) });
    });
    await page.goto('/admin/usuarios');
    await expect(page.getByRole('heading', { name: 'Usuários e colaboradores' })).toBeVisible();
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /Nível/ })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: /^XP/ })).toHaveCount(0);
  });

  test('ADMIN cria equipe e edita os membros', async ({ page }) => {
    const db = await openAs(page, 'ADMIN', '/admin/equipes');
    await page.getByRole('button', { name: 'Nova equipe' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByRole('button', { name: 'Salvar' }).click();
    await expect(dlg.getByText(/Informe o nome da equipe/)).toBeVisible();
    await dlg.getByLabel(/^Nome da equipe/).fill('Equipe Cidade 1');
    await dlg.getByLabel(/^Trilha/).selectOption('LINHA_MORTA');
    await dlg.getByLabel(/^Cor de identificação/).fill('#abc');
    await dlg.getByRole('button', { name: 'Salvar' }).click();
    await expect(dlg.getByText('Use uma cor no formato #RRGGBB.')).toBeVisible();
    await dlg.getByLabel(/^Cor de identificação/).fill('#C98E00');
    await dlg.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Equipe criada.')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Equipe Cidade 1', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Editar Equipe Cidade 1' }).click();
    await page.getByRole('dialog').getByLabel(/Bruno Lima/).check();
    await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Equipe atualizada.')).toBeVisible();
    expect(db.teams.find((t) => t.name === 'Equipe Cidade 1')?.members).toEqual(['u-bruno']);
  });
});

test.describe('Documentos, treinamentos e avaliações', () => {
  test('lista os arquivos da biblioteca e baixa com autenticação', async ({ page }) => {
    const db = await openAs(page, 'INSTRUTOR', '/admin');
    db.docs[2]!.attachments.push({ id: 'f-seed', kind: 'pdf', filename: 'norma-demo.pdf', url: '/api/library/files/f-seed', sizeBytes: 2048 });
    await page.goto('/admin/documentos');
    await expect(page.getByRole('cell', { name: 'norma-demo.pdf' })).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar' }).click()]);
    expect(download.suggestedFilename()).toBe('norma-demo.pdf');
  });

  test('treinamentos: valida, cria, edita e desativa', async ({ page }) => {
    const db = await openAs(page, 'INSTRUTOR', '/admin/treinamentos');
    await expect(page.getByText('Integração: segurança na rede')).toBeVisible();
    await page.getByRole('button', { name: 'Novo treinamento' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByRole('button', { name: 'Salvar' }).click();
    await expect(dlg.getByText('Informe o título (mín. 3 caracteres).')).toBeVisible();
    await expect(dlg.getByText('Selecione ao menos uma missão ou um documento.')).toBeVisible();
    await expect(dlg.getByText('Atribua o treinamento a ao menos uma equipe.')).toBeVisible();
    await dlg.getByLabel(/^Título/).fill('Reciclagem de segurança (demonstrativa)');
    await dlg.getByLabel('Boas-vindas à Vila Energia').check();
    await dlg.getByLabel('Equipe Linha Morta 1').check();
    await dlg.getByLabel(/^Prazo/).fill('2027-03-31');
    await page.screenshot(shot('treinamento-form'));
    await dlg.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Treinamento criado.')).toBeVisible();
    const created = db.trainings.find((t) => t.title.startsWith('Reciclagem'));
    expect(created?.teamIds).toEqual(['t-linha-morta']);
    expect(created?.dueAt).toBe('2027-04-01T02:59:59.000Z');

    const row = page.getByRole('row', { name: /Reciclagem/ });
    await row.getByRole('button', { name: 'Desativar' }).click();
    await expect(page.getByText('Treinamento desativado.')).toBeVisible();
    expect(db.trainings.find((t) => t.title.startsWith('Reciclagem'))?.active).toBe(false);
  });

  test('avaliações por missão mostram "—" sem amostra', async ({ page }) => {
    await openAs(page, 'SUPERVISOR', '/admin/avaliacoes');
    await expect(page.getByRole('heading', { name: 'Avaliações' })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(4);
    await expect(page.locator('tbody tr').nth(3)).toContainText('—');
  });
});

test.describe('Indicadores', () => {
  test('aba individual só existe com indicators:individual e exibe aviso de auditoria', async ({ page }) => {
    const db = await openAs(page, 'GESTOR', '/admin/indicadores');
    await expect(page.getByText('Conclusão por missão')).toBeVisible();
    expect(callsTo(db, API.admin.indicatorsUsers)).toHaveLength(0); // não consulta até abrir a aba
    await page.screenshot(shot('indicadores-agregados'));
    await page.getByRole('tab', { name: 'Individual' }).click();
    await expect(page.getByTestId('audit-notice')).toContainText('Acesso auditado');
    await expect(page.getByRole('cell', { name: /Colaborador Demo/ })).toBeVisible();
    expect(callsTo(db, API.admin.indicatorsUsers)).toHaveLength(1);
    await page.screenshot(shot('indicadores-individual'));
  });

  test('TST não vê a aba individual e a API de dados individuais nunca é chamada', async ({ page }) => {
    const db = await openAs(page, 'TECNICO_SEGURANCA', '/admin/indicadores');
    await expect(page.getByText('Conclusão por missão')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Individual' })).toHaveCount(0);
    expect(callsTo(db, API.admin.indicatorsUsers)).toHaveLength(0);
  });
});

test.describe('Denúncias e moderação', () => {
  test('TST resolve denúncia procedente com silenciamento', async ({ page }) => {
    const db = await openAs(page, 'TECNICO_SEGURANCA', '/admin/denuncias');
    await expect(page.getByText('Linguagem ofensiva no chat')).toBeVisible();
    await expect(page.getByRole('tab', { name: /Aberta/ })).toContainText('1');
    await page.screenshot(shot('denuncias-lista'));
    await page.getByRole('button', { name: /Resolver denúncia/ }).click();
    const dlg = page.getByRole('dialog');
    await expect(dlg).toContainText('trecho capturado pelo servidor');
    await dlg.getByLabel('Nota interna (opcional)').fill('Confirmado no trecho.');
    await dlg.getByLabel('Silenciar o denunciado no chat').check();
    await dlg.getByLabel('Duração do silenciamento').selectOption('1440');
    await page.screenshot(shot('denuncias-resolver'));
    await dlg.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(page.getByText('Decisão registrada.')).toBeVisible();
    const resolve = db.requests.find((r) => r.path.endsWith('/resolve'));
    expect(resolve?.body).toEqual({ status: 'PROCEDENTE', note: 'Confirmado no trecho.', sanction: { type: 'mute', minutes: 1440 } });
    expect(db.reports.find((r) => r.id === 'r-1')?.status).toBe('PROCEDENTE');
    await expect(page.getByRole('tab', { name: /Aberta/ })).toContainText('0');
  });

  test('improcedente não envia silenciamento; GESTOR só visualiza', async ({ page }) => {
    const db = await openAs(page, 'TECNICO_SEGURANCA', '/admin/denuncias');
    await page.getByRole('button', { name: /Resolver denúncia/ }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel('Decisão').selectOption('IMPROCEDENTE');
    await expect(dlg.getByLabel('Silenciar o denunciado no chat')).toHaveCount(0);
    await dlg.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(page.getByText('Decisão registrada.')).toBeVisible();
    expect(db.requests.find((r) => r.path.endsWith('/resolve'))?.body).toEqual({ status: 'IMPROCEDENTE' });

    await openAs(page, 'GESTOR', '/admin/denuncias');
    await expect(page.getByRole('heading', { name: 'Denúncias' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Resolver denúncia/ })).toHaveCount(0);
  });

  test('moderação: aplica e remove silenciamento (perfil sem lista de usuários informa o identificador)', async ({ page }) => {
    const db = await openAs(page, 'TECNICO_SEGURANCA', '/admin/moderacao');
    await expect(page.getByRole('cell', { name: 'bruno.l', exact: true })).toBeVisible();
    await page.screenshot(shot('moderacao'));
    await page.getByRole('button', { name: 'Aplicar silenciamento' }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByRole('button', { name: 'Aplicar silenciamento' }).click();
    await expect(dlg.getByText('Selecione o usuário.')).toBeVisible();
    await expect(dlg.getByText(/Descreva o motivo/)).toBeVisible();
    await dlg.getByLabel(/^Identificador do usuário/).fill('u-ana');
    await dlg.getByLabel(/^Motivo/).fill('Spam repetido no chat global');
    await dlg.getByRole('button', { name: 'Aplicar silenciamento' }).click();
    await expect(page.getByText('Silenciamento aplicado.')).toBeVisible();
    expect(db.sanctions.some((s) => s.userId === 'u-ana')).toBe(true);

    await page.getByRole('button', { name: 'Remover silenciamento de bruno.l' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remover silenciamento' }).click();
    await expect(page.getByText('Silenciamento removido.')).toBeVisible();
    expect(db.sanctions.some((s) => s.userId === 'u-bruno')).toBe(false);
  });
});

test.describe('Configurações e auditoria', () => {
  test('ADMIN valida e salva configurações', async ({ page }) => {
    const db = await openAs(page, 'ADMIN', '/admin/configuracoes');
    await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salvar configurações' })).toBeDisabled();
    await page.getByLabel('Denúncias encerradas (dias)').fill('0');
    await page.getByRole('button', { name: 'Salvar configurações' }).click();
    await expect(page.getByText('Informe um inteiro entre 1 e 3650 dias.')).toBeVisible();
    await page.getByLabel('Denúncias encerradas (dias)').fill('90');
    await page.getByLabel('Permitir auto-cadastro de jogadores (sem convite da gestão)').check();
    await page.getByLabel('Mensagem exibida aos jogadores').fill('Manutenção programada às 22h.');
    await page.screenshot(shot('configuracoes'));
    await page.getByRole('button', { name: 'Salvar configurações' }).click();
    await expect(page.getByText('Configurações salvas.')).toBeVisible();
    expect(db.settings).toMatchObject({ allowSelfSignup: true, reportRetentionDays: 90, maintenanceMessage: 'Manutenção programada às 22h.' });
  });

  test('auditoria filtra por ação e é negada ao INSTRUTOR', async ({ page }) => {
    const db = await openAs(page, 'ADMIN', '/admin/auditoria');
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await page.getByLabel('Ação').fill('library.transition');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('library.transition');
    expect(callsTo(db, API.admin.audit).some((r) => r.path.includes('action=library.transition'))).toBe(true);
    await page.screenshot(shot('auditoria'));
    await openAs(page, 'INSTRUTOR', '/admin/auditoria');
    await expect(page.getByRole('heading', { name: 'Acesso negado' })).toBeVisible();
  });
});
