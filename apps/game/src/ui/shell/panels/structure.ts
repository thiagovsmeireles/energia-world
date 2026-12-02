import { findStructureGuide, type StructureComponent, type StructureModel } from '@energia/knowledge';
import { Modal, button, el, toast } from '../dom';
import { renderGameStructurePreviewSvg, renderStructureBlueprintSvg } from '../technicalDrawings';
import { openLibrary } from './library';

/** Rótulos das páginas do visualizador técnico. */
type PageId = 'explicacao' | 'materiais' | 'desenhos' | 'criatividade';

const PAGES: { id: PageId; label: string; icon: string }[] = [
  { id: 'explicacao', label: 'Modelo & Função', icon: '📐' },
  { id: 'materiais', label: 'Materiais', icon: '🧰' },
  { id: 'desenhos', label: 'Prancha Técnica', icon: '📋' },
  { id: 'criatividade', label: 'Inspeção Segura', icon: '🦺' },
];

export interface StructureViewerOptions {
  /** Documento aberto ao clicar em "estudar". */
  onDoc?: (docId: string) => void;
}

/** Visualização vetorial exata da estrutura ET-01 em vez do diagrama genérico antigo. */
function diagram(): HTMLElement {
  const guide = findStructureGuide('doc-est-et');
  if (!guide) return el('div', { class: 'ew-empty', text: 'Modelo técnico indisponível.' });
  const grid = el('div', { class: 'ew-codex-visual-grid' });
  grid.append(
    el('div', { class: 'ew-codex-blueprint' }, renderStructureBlueprintSvg(guide)),
    el(
      'div',
      { class: 'ew-codex-game-preview' },
      renderGameStructurePreviewSvg(guide),
      el(
        'div',
        { class: 'ew-codex-game-caption' },
        el('strong', { text: `Modelo Exato em Campo · ${guide.code}` }),
        el('p', { text: 'Transformador trifásico 13,8 kV → 220/127 V com dupla cruzeta, 3 chaves fusíveis Base C, para-raios ZnO e aterramento.' }),
      ),
    ),
  );
  return grid;
}

function explanationPage(model: StructureModel): HTMLElement {
  const wrap = el('div', { class: 'ew-form' });
  wrap.append(diagram(), el('p', { text: model.description }));
  const grid = el('div', { class: 'ew-component-grid' });
  for (const c of model.components) {
    const card = el('article', { class: 'ew-component' });
    card.dataset.component = c.id;
    card.append(
      el('h4', { text: c.name }),
      el('p', { class: 'ew-small ew-muted', text: `${c.identification} · ${c.materialCode}` }),
      el('p', { text: c.application }),
    );
    grid.append(card);
  }
  wrap.append(el('h3', { class: 'ew-section-title', text: 'Para que serve cada parte' }), grid);
  return wrap;
}

function materialsPage(model: StructureModel, opts: StructureViewerOptions): HTMLElement {
  const wrap = el('div', { class: 'ew-form' });
  wrap.append(
    el('p', {
      class: 'ew-small ew-muted',
      text: 'Especificação técnica dos componentes principais da Estação Transformadora ET-01 (padrão 13,8 kV / NBR 15688).',
    }),
  );
  const table = el('div', { class: 'ew-component-grid' });
  for (const c of model.components) {
    const card = el('article', { class: 'ew-component' });
    card.append(
      el('h4', { text: `${c.name} · ${c.materialCode}` }),
      el('p', { text: c.identification }),
      el('p', { class: 'ew-small ew-muted', text: c.application }),
    );
    const docs = el('div', { class: 'ew-doc-tags' });
    for (const docId of c.relatedDocs ?? []) {
      docs.append(
        button(`📄 ${docId.replace(/^doc-/, '').replace(/-/g, ' ')}`, () => {
          if (opts.onDoc) opts.onDoc(docId);
          else openLibrary(document.getElementById('ui-root') ?? document.body, { initialDocId: docId });
        }, { class: 'ew-btn--ghost ew-btn--small' }),
      );
    }
    if (docs.childElementCount) card.append(docs);
    table.append(card);
  }
  wrap.append(el('h3', { class: 'ew-section-title', text: 'Materiais da estrutura' }), table);
  return wrap;
}

function drawingsPage(model: StructureModel): HTMLElement {
  const wrap = el('div', { class: 'ew-form' });
  wrap.append(
    el('p', { class: 'ew-small ew-muted', text: 'Vista técnica exata da estrutura ET-01 em 13,8 kV e seus componentes normatizados.' }),
    diagram(),
  );
  const sheet = el('div', { class: 'ew-drawing' });
  const titleBlock = el('div', { class: 'title-block' });
  titleBlock.append(
    el('strong', { text: model.name }),
    el('span', { text: 'Modelo Exato · Padrão ABNT NBR 15688 / Equatorial' }),
  );
  sheet.append(titleBlock);
  for (const c of model.components) {
    const row = el('p');
    row.append(el('strong', { text: `${c.name}: ` }), document.createTextNode(c.drawing));
    sheet.append(row);
  }
  wrap.append(el('h3', { class: 'ew-section-title', text: 'Prancha de desenho' }), sheet);
  wrap.append(
    el('p', {
      class: 'ew-small ew-muted',
      text: 'Em um projeto real, medidas, cotas e simbologia seguem a norma e o padrão da concessionária. Aqui o objetivo é apenas reconhecer as peças.',
    }),
  );
  return wrap;
}

/**
 * Página criativa: uma atividade curta de observação, sem XP e sem validar conteúdo
 * técnico. A resposta certa é sempre a postura de segurança (parar e consultar).
 */
function creativePage(model: StructureModel): HTMLElement {
  const wrap = el('div', { class: 'ew-form' });
  wrap.append(
    el('p', {
      class: 'ew-small ew-muted',
      text: 'Atividade de demonstração — não concede XP nem moedas. Serve para conversar com a equipe sobre o que observar em campo.',
    }),
  );

  const question = el('div', { class: 'ew-objective' });
  question.append(
    el('h4', { text: 'Cenário' }),
    el('p', {
      text: `Você chegou para inspecionar ${model.name} e percebeu uma peça fora do lugar. O que faz primeiro?`,
    }),
  );
  wrap.append(question);

  const choices = el('div', { class: 'ew-choice-list' });
  const options: { text: string; correct: boolean; feedback: string }[] = [
    {
      text: 'Sinalizo a área, não toco em nada e registro a observação para a equipe responsável.',
      correct: true,
      feedback: 'Isso. Observar, isolar o risco e registrar é o começo de qualquer inspeção segura.',
    },
    {
      text: 'Tento recolocar a peça no lugar para adiantar o serviço.',
      correct: false,
      feedback: 'Não. Sem avaliação e autorização, mexer na estrutura pode criar um risco maior.',
    },
    {
      text: 'Sigo a inspeção e anoto depois, se sobrar tempo.',
      correct: false,
      feedback: 'Não. Um risco identificado precisa ser comunicado antes de continuar.',
    },
  ];
  const feedback = el('div', { class: 'ew-feedback', hidden: true });
  for (const o of options) {
    const b = el('button', { class: 'ew-choice', type: 'button', text: o.text });
    b.addEventListener('click', () => {
      for (const other of choices.querySelectorAll('button')) other.disabled = true;
      feedback.hidden = false;
      feedback.className = o.correct ? 'ew-feedback' : 'ew-feedback ew-feedback--bad';
      feedback.replaceChildren(el('strong', { text: o.correct ? 'Boa escolha' : 'Atenção' }), el('p', { text: o.feedback }));
    });
    choices.append(b);
  }
  wrap.append(choices, feedback);

  const extra = el('div', { class: 'ew-card' });
  extra.append(
    el('h3', { text: 'Ideias para explorar no mundo' }),
    el('p', { text: 'Procure outras estruturas com “?” na Vila e compare os componentes. Cada uma tem uma página de desenho e uma lista de materiais.' }),
    el('p', { class: 'ew-small ew-muted', text: 'Encontrou algo estranho? Use o chat (Espaço) e chame alguém da sua equipe.' }),
  );
  wrap.append(extra);
  return wrap;
}

/**
 * Visualizador técnico de estruturas: 4 páginas navegáveis (explicação, materiais,
 * desenhos e uma atividade criativa). Os dados vêm do modelo compartilhado; nenhum
 * parâmetro elétrico real é inventado aqui.
 */
export function openStructure(
  root: HTMLElement,
  model: StructureModel,
  opts: StructureViewerOptions = {},
): Modal {
  const modal = new Modal(root, {
    title: 'Estação Transformadora ET-01 · 13,8 kV → 220/127 V',
    eyebrow: 'Modelo técnico normatizado · NBR 15688 / Equatorial',
    subtitle: 'Especificação elétrica, lista de materiais, prancha vetorial e inspeção de campo.',
    wide: true,
    className: 'ew-modal--structure',
  });

  let page: PageId = 'explicacao';
  const tabs = el('div', { class: 'ew-tabs', role: 'tablist', ariaLabel: 'Páginas da estrutura' });
  const panel = el('div', { role: 'tabpanel' });

  const render = () => {
    for (const b of tabs.querySelectorAll<HTMLButtonElement>('button')) {
      b.setAttribute('aria-selected', String(b.dataset.page === page));
    }
    const content =
      page === 'explicacao'
        ? explanationPage(model)
        : page === 'materiais'
          ? materialsPage(model, opts)
          : page === 'desenhos'
            ? drawingsPage(model)
            : creativePage(model);
    panel.replaceChildren(content);
  };

  for (const p of PAGES) {
    const b = el('button', { class: 'ew-tab', type: 'button', role: 'tab', text: `${p.icon} ${p.label}` });
    b.dataset.page = p.id;
    b.addEventListener('click', () => {
      page = p.id;
      render();
    });
    tabs.append(b);
  }

  modal.body.append(tabs, panel);
  modal.footer.append(
    button('Abrir Biblioteca', () => {
      modal.close();
      openLibrary(root, { initialDocId: model.components[0]?.relatedDocs?.[0] });
    }, { class: 'ew-btn--ghost' }),
    button('Fechar', () => modal.close(), { class: 'ew-btn--primary' }),
  );
  render();
  return modal;
}

/** Atalho para o visualizador a partir de um id vindo do mundo. */
export function openStructureById(
  root: HTMLElement,
  structureId: string,
  models: StructureModel[],
  label?: string,
  opts?: StructureViewerOptions,
): Modal | null {
  const model = models.find((m) => m.id === structureId);
  if (!model) {
    toast(`Estrutura "${label ?? structureId}" ainda não tem conteúdo publicado.`, 'warn');
    return null;
  }
  return openStructure(root, model, opts);
}

// Reexport para quem precisa montar a lista sem depender do painel da biblioteca.
export function structureLabel(model: StructureModel): string {
  return model.name;
}

// Mantém o tipo de componente referenciado no bundle do visualizador.
export type { StructureComponent };
