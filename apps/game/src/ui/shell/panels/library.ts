import type { DocSummary } from '@energia/contracts';
import {
  CATEGORIES,
  EQUATORIAL_GUIDES,
  SEED_DOCS,
  findEquatorialGuide,
  isEquatorialDocId,
  searchDocs,
  type CategoryId,
  type EquatorialFieldPoint,
  type EquatorialGuide,
  type EquatorialQuickCheck,
  type KnowledgeDoc,
} from '@energia/knowledge';
import { DEMO_CONTENT_SEAL } from '@energia/shared';
import { ApiClientError, api } from '../../../net/api';
import { Modal, button, clearNode, el, toast } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { shellState } from '../state';

export interface LibraryOptions {
  initialDocId?: string;
  initialCategory?: CategoryId;
  /** Chamado quando um documento é marcado como estudado (usado pelo rastreador de missões). */
  onDocRead?: (docId: string, title: string) => void;
  onClose?: () => void;
}

type CollectionId = 'equatorial' | 'all' | 'read';
type ReaderTab = 'resumo' | 'pontos' | 'jogo' | 'checagem';

const READ_STORAGE_KEY = 'energia.library.read.v1';

const READER_TABS: { id: ReaderTab; label: string }[] = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'pontos', label: 'Pontos-Chave' },
  { id: 'jogo', label: 'No Jogo' },
  { id: 'checagem', label: 'Checagem' },
];

const CATEGORY_REGION_HINTS: Record<CategoryId, string> = {
  redes: 'Região 2 · Rede de Distribuição',
  estruturas: 'Região 2 · Rede de Distribuição',
  materiais: 'Região 1 · Vila Energia (Almoxarifado)',
  equipamentos: 'Região 2 e Região 4 · Rede e Subestação',
  eletrotecnica: 'Região 1 · Centro de Treinamento',
  seguranca: 'Região 3 · Campo Operacional',
  procedimentos: 'Região 1 · Sala de Supervisão',
  projetos: 'Região 5 · Cidade em Expansão',
  desenhos: 'Região 1 · Biblioteca Técnica',
  diagramas: 'Região 4 · Subestação',
  veiculos: 'Região 1 · Garagem e Pátio',
  ferramentas: 'Região 1 · Almoxarifado',
  treinamentos: 'Região 1 · Centro de Treinamento',
};

function toSummary(d: KnowledgeDoc): DocSummary {
  return {
    id: d.id,
    category: d.category,
    title: d.title,
    summary: d.summary,
    tags: d.tags,
    status: d.status,
    version: d.version,
    demo: d.demo,
    source: d.source,
    technicalOwner: d.technicalOwner,
    approvedAt: d.approvedAt,
    reviewDueAt: d.reviewDueAt,
    updatedAt: d.updatedAt,
    relatedMissions: d.relatedMissions,
    attachmentCount: d.attachments.length,
  };
}

function loadReadSet(): Set<string> {
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadSet(ids: Set<string>) {
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    /* armazenamento local indisponível */
  }
}

function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

function docBadge(doc: DocSummary, guide?: EquatorialGuide): { label: string; tone: 'nt' | 'et' | 'game' } {
  if (guide) {
    const shortCode = guide.code.replace(/\.EQTL$/i, '');
    return { label: shortCode, tone: guide.kind === 'NT' ? 'nt' : 'et' };
  }
  return { label: categoryLabel(doc.category), tone: 'game' };
}

function cleanBodyParagraphs(body: string): string[] {
  return body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && p !== DEMO_CONTENT_SEAL);
}

function deriveGenericFieldPoints(doc: KnowledgeDoc, paragraphs: string[]): EquatorialFieldPoint[] {
  const first = paragraphs[0] ?? doc.summary;
  const second = paragraphs[1] ?? 'Confira a correspondência entre os elementos ilustrados no mapa e o objetivo da missão.';
  return [
    { title: 'Conceito central do guia', detail: first },
    { title: 'Aplicação segura na simulação', detail: second },
    {
      title: 'Consulta ao documento oficial',
      detail: 'Conteúdos do jogo apoiam a aprendizagem e devem sempre ser confrontados com as normas homologadas da empresa.',
    },
  ];
}

function deriveGenericCheck(doc: KnowledgeDoc): EquatorialQuickCheck {
  return {
    question: `Ao aplicar o tema "${doc.title}" durante uma atividade real ou simulada, qual conduta está alinhada ao ENERGIA WORLD?`,
    options: [
      {
        text: 'Confirmar o escopo no material de referência aprovado e comunicar qualquer divergência antes de agir.',
        correct: true,
        feedback: 'Correto! Conferência prévia, comunicação clara e respeito às normas aprovadas guiam todas as trilhas.',
      },
      {
        text: 'Presumir medidas ou parâmetros elétricos não informados para ganhar tempo.',
        correct: false,
        feedback: 'Não. Nunca improvisar nem assumir parâmetros técnicos sem documentação oficial vigente.',
      },
      {
        text: 'Ignorar a inspeção visual dos componentes quando houver pressa.',
        correct: false,
        feedback: 'Pressa e atalhos nunca são seguros; a verificação prévia faz parte do planejamento.',
      },
    ],
  };
}

/** Codex Técnico do ENERGIA WORLD: busca instantânea, abas interativas e normas da Equatorial Energia. */
export function openLibrary(root: HTMLElement, options: LibraryOptions = {}): Modal {
  const modal = new Modal(root, {
    title: 'Biblioteca técnica',
    eyebrow: 'Codex de campo · Equatorial & Acervo',
    subtitle: 'Normas resumidas, pontos-chave de inspeção e checagem rápida para suas missões.',
    wide: true,
    className: 'ew-modal--codex',
    autoFocus: 'close',
    onClose: options.onClose,
  });

  const readIds = loadReadSet();
  const detailCache = new Map<string, KnowledgeDoc>(SEED_DOCS.map((d) => [d.id, d]));
  const checkedPoints = new Map<string, Set<number>>();
  const quizAnswers = new Map<string, number>();

  let collection: CollectionId = options.initialDocId
    ? isEquatorialDocId(options.initialDocId)
      ? 'equatorial'
      : 'all'
    : options.initialCategory
      ? 'all'
      : 'equatorial';

  let category: CategoryId | null = options.initialCategory ?? null;
  let query = '';
  let loading = false;
  let error: string | null = null;
  let allDocs: DocSummary[] = searchDocs(SEED_DOCS, '').map(toSummary);
  let selectedId: string | null =
    options.initialDocId ??
    allDocs.find((d) => (collection === 'equatorial' ? isEquatorialDocId(d.id) : true))?.id ??
    SEED_DOCS[0]?.id ??
    null;
  let activeTab: ReaderTab = 'resumo';

  // Medidor de progresso no cabeçalho do Codex.
  const head = modal.element.querySelector<HTMLElement>('.ew-modal-head');
  const meterLabel = el('span', { class: 'ew-codex-meter-label' });
  const meterFill = el('i');
  const meterBar = el('div', { class: 'ew-codex-meter-bar' }, meterFill);
  const meter = el('div', { class: 'ew-codex-meter' }, meterLabel, meterBar);
  if (head) {
    const titleEl = head.querySelector('.ew-modal-title');
    const subEl = head.querySelector('.ew-modal-sub');
    const eyeEl = head.querySelector('.ew-eyebrow');
    const main = el('div', { class: 'ew-codex-head-main' }, eyeEl, titleEl, subEl);
    const row = el('div', { class: 'ew-codex-head-row' }, main, meter);
    const closeBtn = head.querySelector('.ew-modal-close');
    clearNode(head);
    head.append(row);
    if (closeBtn) head.append(closeBtn);
  }

  const search = el('input', {
    class: 'ew-codex-search',
    type: 'search',
    ariaLabel: 'Buscar normas, equipamentos ou palavras-chave',
  }) as HTMLInputElement;
  search.placeholder = 'Buscar norma (ex: NT.00006), tema ou material…';
  search.autocomplete = 'off';

  const clearBtn = el('button', {
    class: 'ew-codex-clear',
    type: 'button',
    text: '×',
    ariaLabel: 'Limpar busca',
    title: 'Limpar busca',
  });
  const countBadge = el('span', { class: 'ew-codex-result-count' });

  const bodyHost = el('div', { class: 'ew-codex-grid' });
  const barHost = el('div', { class: 'ew-codex-bar' });
  modal.body.append(barHost, bodyHost);

  const footNote = el('span', {
    class: 'ew-codex-foot-note',
    text: 'Material educativo resumido — não substitui revisão oficial vigente das normas Equatorial nem habilitação técnica.',
  });
  modal.footer.append(footNote, button('Fechar', () => modal.close(), { class: 'ew-btn--primary ew-btn--small' }));

  const updateMeter = () => {
    const eqTotal = EQUATORIAL_GUIDES.length;
    const eqDone = EQUATORIAL_GUIDES.filter((g) => readIds.has(g.docId)).length;
    const pct = eqTotal ? Math.round((eqDone / eqTotal) * 100) : 0;
    meterLabel.textContent = `EQTL ${eqDone}/${eqTotal} estudadas`;
    meterFill.style.width = `${pct}%`;
  };

  const applyCollection = (docs: DocSummary[], col: CollectionId): DocSummary[] => {
    if (col === 'equatorial') return docs.filter((d) => isEquatorialDocId(d.id));
    if (col === 'read') return docs.filter((d) => readIds.has(d.id));
    return docs;
  };

  const markAsRead = async (doc: KnowledgeDoc) => {
    readIds.add(doc.id);
    saveReadSet(readIds);
    updateMeter();

    if (shellState.authenticated) {
      try {
        const result = await api.readDoc(doc.id);
        shellState.setProgress(result.progress);
      } catch (e) {
        if (e instanceof ApiClientError && e.status !== 0) {
          toast(e.message, 'warn');
        }
      }
    }

    options.onDocRead?.(doc.id, doc.title);
    toast(`Norma registrada como estudada: ${findEquatorialGuide(doc.id)?.code ?? doc.title}`, 'success');
    render();
  };

  const selectDoc = async (docId: string) => {
    selectedId = docId;
    activeTab = 'resumo';
    render();
    if (shellState.authenticated && !isEquatorialDocId(docId)) {
      try {
        const fresh = await api.doc(docId);
        detailCache.set(docId, fresh);
        if (selectedId === docId) render();
      } catch {
        /* mantém versão em cache local */
      }
    }
  };

  const load = async (value = query) => {
    query = value.trim();
    error = null;
    if (!shellState.authenticated) {
      allDocs = searchDocs(SEED_DOCS, query).map(toSummary);
      loading = false;
      const visible = applyCollection(allDocs, collection);
      if (visible.length && !visible.some((d) => d.id === selectedId)) {
        selectedId = visible[0]!.id;
      }
      render();
      return;
    }

    loading = true;
    render();
    try {
      allDocs = await api.docs({ q: query || undefined });
    } catch {
      allDocs = searchDocs(SEED_DOCS, query).map(toSummary);
    }
    loading = false;
    render();
  };

  const renderBar = (unfilteredCollection: DocSummary[], filteredCount: number) => {
    clearNode(barHost);
    const cols = el('div', { class: 'ew-codex-collections', role: 'group', ariaLabel: 'Coleções da biblioteca' });

    const eqCount = allDocs.filter((d) => isEquatorialDocId(d.id)).length;
    const readCount = allDocs.filter((d) => readIds.has(d.id)).length;

    const defs: { id: CollectionId; label: string; icon: 'bolt' | 'book' | 'check'; count: number }[] = [
      { id: 'equatorial', label: 'Normas Equatorial', icon: 'bolt', count: eqCount },
      { id: 'all', label: 'Todo o Acervo', icon: 'book', count: allDocs.length },
      { id: 'read', label: 'Estudados', icon: 'check', count: readCount },
    ];

    for (const def of defs) {
      const btn = el(
        'button',
        { class: 'ew-codex-col-btn', type: 'button', dataset: { collection: def.id } },
        pixelIcon(def.icon, 14),
        document.createTextNode(def.label),
        el('span', { class: 'ew-codex-col-count', text: String(def.count) }),
      );
      btn.setAttribute('aria-pressed', String(collection === def.id));
      btn.addEventListener('click', () => {
        collection = def.id;
        category = null;
        const nextList = applyCollection(allDocs, collection);
        if (!nextList.some((d) => d.id === selectedId)) {
          selectedId = nextList[0]?.id ?? null;
        }
        render();
      });
      cols.append(btn);
    }

    clearBtn.hidden = search.value.length === 0;
    countBadge.textContent = `${filteredCount} ${filteredCount === 1 ? 'item' : 'itens'}`;

    const searchWrap = el(
      'div',
      { class: 'ew-codex-search-wrap' },
      el('span', { class: 'ew-codex-search-icon', ariaHidden: 'true' }, pixelIcon('search', 14)),
      search,
      clearBtn,
    );

    barHost.append(cols, searchWrap, countBadge);
    void unfilteredCollection;
  };

  const renderReader = (visibleDocs: DocSummary[]) => {
    const reader = el('section', { class: 'ew-codex-reader', ariaLabel: 'Leitura da norma selecionada' });
    const currentId = visibleDocs.some((d) => d.id === selectedId) ? selectedId : (visibleDocs[0]?.id ?? null);
    selectedId = currentId;

    if (!currentId) {
      reader.append(
        el('div', {
          class: 'ew-empty',
          text: collection === 'read'
            ? 'Nenhuma norma marcada como estudada ainda. Abra uma norma da Equatorial e clique em "Marcar como estudada".'
            : 'Nenhum documento corresponde ao filtro atual. Limpe a busca ou troque a categoria.',
        }),
      );
      return reader;
    }

    const doc = detailCache.get(currentId);
    if (!doc) {
      reader.append(el('div', { class: 'ew-empty', text: 'Carregando documento técnico…' }));
      if (shellState.authenticated) {
        void api.doc(currentId).then((loaded) => {
          detailCache.set(currentId, loaded);
          render();
        }).catch(() => undefined);
      }
      return reader;
    }

    const guide = findEquatorialGuide(doc.id);
    const studied = readIds.has(doc.id);
    const badge = docBadge(toSummary(doc), guide);
    const regionHint = guide?.regionHint ?? CATEGORY_REGION_HINTS[doc.category] ?? 'ENERGIA WORLD';

    const docHead = el('header', { class: 'ew-codex-doc-head' });
    const meta = el('div', { class: 'ew-codex-doc-meta' });
    const tagsRow = el('div', { class: 'ew-codex-doc-tags' });
    tagsRow.append(
      el('span', { class: 'ew-codex-code', text: guide ? guide.code : categoryLabel(doc.category).toUpperCase() }),
      el('span', { class: 'ew-codex-region-chip', text: regionHint }),
    );
    if (guide) {
      tagsRow.append(el('span', { class: `ew-codex-badge ew-codex-badge--${badge.tone}`, text: guide.kind === 'NT' ? 'Norma Técnica' : 'Especificação Técnica' }));
    }

    meta.append(
      tagsRow,
      el('h3', { class: 'ew-codex-doc-title', text: guide ? guide.shortTitle : doc.title }),
      el('p', { class: 'ew-codex-doc-scope', text: guide ? `${guide.scope} · ${categoryLabel(doc.category)}` : doc.summary }),
    );

    const studyBtn = button(
      studied ? '✓ Estudada' : '✓ Marcar como estudada',
      () => void markAsRead(doc),
      { class: `ew-codex-study-btn ew-btn--small ${studied ? 'ew-btn--green' : 'ew-btn--primary'}` },
    );
    docHead.append(meta, studyBtn);

    const tabs = el('div', { class: 'ew-codex-tabs', role: 'tablist', ariaLabel: 'Seções do documento' });
    for (const tab of READER_TABS) {
      const tb = el('button', {
        class: 'ew-codex-tab',
        type: 'button',
        role: 'tab',
        text: tab.label,
        dataset: { tab: tab.id },
      });
      tb.setAttribute('aria-selected', String(activeTab === tab.id));
      tb.addEventListener('click', () => {
        activeTab = tab.id;
        render();
      });
      tabs.append(tb);
    }

    const stage = el('div', { class: 'ew-codex-stage', role: 'tabpanel' });
    const paragraphs = cleanBodyParagraphs(doc.body);

    if (activeTab === 'resumo') {
      const hero = el(
        'div',
        { class: 'ew-codex-hero' },
        el('div', { class: 'ew-codex-hero-label', text: guide ? `Resumo Executivo · ${guide.code}` : 'Resumo Conceitual' }),
        el('p', { text: doc.summary }),
      );

      const specs = el(
        'div',
        { class: 'ew-codex-specs' },
        el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Código / Categoria' }), el('strong', { text: guide ? `${guide.code} (${categoryLabel(doc.category)})` : categoryLabel(doc.category) })),
        el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Escopo de Aplicação' }), el('strong', { text: guide?.scope ?? 'Material educativo da plataforma' })),
        el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Onde ver no jogo' }), el('strong', { text: regionHint })),
        el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Origem do Conteúdo' }), el('strong', { text: guide ? 'Grupo Equatorial Energia (Resumo Público)' : 'Acervo Demonstrativo ENERGIA WORLD' })),
      );

      const points = guide ? guide.highlights : paragraphs;
      const list = el('div', { class: 'ew-codex-highlights' });
      points.forEach((pt, idx) => {
        list.append(
          el(
            'div',
            { class: 'ew-codex-highlight' },
            el('span', { class: 'ew-codex-num', text: String(idx + 1).padStart(2, '0') }),
            el('p', { text: pt }),
          ),
        );
      });

      stage.append(hero, specs, list);
    } else if (activeTab === 'pontos') {
      const fieldPoints = guide ? guide.fieldPoints : deriveGenericFieldPoints(doc, paragraphs);
      let checked = checkedPoints.get(doc.id);
      if (!checked) {
        checked = new Set<number>();
        checkedPoints.set(doc.id, checked);
      }

      const bar = el(
        'div',
        { class: 'ew-codex-checklist-bar' },
        el('span', { text: 'Toque nos cartões para revisar os pontos-chave desta referência:' }),
        el('strong', { text: `${checked.size}/${fieldPoints.length} conferidos` }),
      );

      const grid = el('div', { class: 'ew-codex-field-grid' });
      fieldPoints.forEach((fp, idx) => {
        const isDone = checked!.has(idx);
        const card = el(
          'button',
          { class: 'ew-codex-field-card', type: 'button', dataset: { fieldPoint: String(idx) } },
          el('span', { class: 'ew-codex-checkbox', text: isDone ? '✓' : '' }),
          el('div', {}, el('h4', { text: fp.title }), el('p', { text: fp.detail })),
        );
        card.setAttribute('aria-pressed', String(isDone));
        card.addEventListener('click', () => {
          if (checked!.has(idx)) checked!.delete(idx);
          else checked!.add(idx);
          render();
        });
        grid.append(card);
      });

      stage.append(bar, grid);
    } else if (activeTab === 'jogo') {
      const mapCard = el(
        'div',
        { class: 'ew-codex-hero' },
        el('div', { class: 'ew-codex-hero-label', text: 'Conexão com o Mapa do ENERGIA WORLD' }),
        el('p', { text: `Explore ${regionHint} para observar estruturas, materiais ou procedimentos ligados a este tema.` }),
      );
      stage.append(mapCard);

      const specs = el('div', { class: 'ew-codex-specs' });
      specs.append(
        el(
          'div',
          { class: 'ew-codex-spec' },
          el('span', { text: 'Materiais Relacionados' }),
          el('strong', { text: doc.relatedMaterials.length ? doc.relatedMaterials.join(' · ') : 'Consulta conceitual geral' }),
        ),
        el(
          'div',
          { class: 'ew-codex-spec' },
          el('span', { text: 'Missões Vinculadas' }),
          el('strong', { text: doc.relatedMissions.length ? doc.relatedMissions.map((m) => m.replace(/-/g, ' ')).join(' · ') : 'Exploração livre' }),
        ),
      );
      stage.append(specs);

      const refIds = (guide?.relatedDocs ?? []).filter((id) => detailCache.has(id) && id !== doc.id);
      if (refIds.length) {
        const linksBox = el('div', { class: 'ew-card' }, el('h3', { text: 'Documentos conectados para comparar' }));
        const linksRow = el('div', { class: 'ew-codex-links' });
        for (const refId of refIds) {
          const targetDoc = detailCache.get(refId)!;
          const targetGuide = findEquatorialGuide(refId);
          const label = targetGuide ? `${targetGuide.code} · ${targetGuide.shortTitle}` : targetDoc.title;
          const btn = el('button', { class: 'ew-codex-link-btn', type: 'button', text: `↗ ${label}` });
          btn.addEventListener('click', () => {
            collection = isEquatorialDocId(refId) ? 'equatorial' : 'all';
            category = null;
            void selectDoc(refId);
          });
          linksRow.append(btn);
        }
        linksBox.append(linksRow);
        stage.append(linksBox);
      }

      if (doc.tags.length) {
        const tagCard = el('div', { class: 'ew-card' }, el('h3', { text: 'Etiquetas de busca rápida' }));
        const tagRow = el('div', { class: 'ew-doc-tags' });
        for (const t of doc.tags) tagRow.append(el('span', { class: 'ew-tag', text: t }));
        tagCard.append(tagRow);
        stage.append(tagCard);
      }
    } else {
      const check = guide ? guide.check : deriveGenericCheck(doc);
      const chosenIdx = quizAnswers.get(doc.id);
      const quizBox = el('div', { class: 'ew-codex-quiz-box' });
      quizBox.append(
        el('div', { class: 'ew-codex-hero-label', text: 'Checagem Rápida de Compreensão (Sem XP)' }),
        el('p', { class: 'ew-codex-quiz-q', text: check.question }),
      );

      const choices = el('div', { class: 'ew-choice-list' });
      check.options.forEach((opt, idx) => {
        const b = el('button', { class: 'ew-choice', type: 'button', text: opt.text });
        if (chosenIdx !== undefined) {
          b.disabled = true;
          if (chosenIdx === idx) {
            b.style.borderColor = opt.correct ? 'var(--ew-green)' : 'var(--ew-red)';
            b.style.background = opt.correct ? 'rgba(43,182,115,.14)' : 'rgba(229,72,77,.14)';
          }
        }
        b.addEventListener('click', () => {
          quizAnswers.set(doc.id, idx);
          render();
        });
        choices.append(b);
      });
      quizBox.append(choices);

      if (chosenIdx !== undefined && check.options[chosenIdx]) {
        const chosen = check.options[chosenIdx]!;
        const fb = el(
          'div',
          { class: chosen.correct ? 'ew-feedback' : 'ew-feedback ew-feedback--bad' },
          el('strong', { text: chosen.correct ? 'Boa leitura!' : 'Atenção ao conceito' }),
          el('p', { text: chosen.feedback }),
        );
        const actions = el('div', { class: 'ew-codex-links' });
        actions.append(
          button('Refazer checagem', () => {
            quizAnswers.delete(doc.id);
            render();
          }, { class: 'ew-btn--ghost ew-btn--small' }),
        );
        if (chosen.correct && !studied) {
          actions.append(
            button('✓ Marcar norma como estudada', () => void markAsRead(doc), { class: 'ew-btn--green ew-btn--small' }),
          );
        }
        quizBox.append(fb, actions);
      }

      stage.append(quizBox);
    }

    stage.append(
      el(
        'footer',
        { class: 'ew-codex-source' },
        el('strong', { text: 'Referência: ' }),
        document.createTextNode(doc.source),
      ),
    );

    reader.append(docHead, tabs, stage);
    return reader;
  };

  const render = () => {
    updateMeter();
    const collectionDocs = applyCollection(allDocs, collection);
    const visibleDocs = category ? collectionDocs.filter((d) => d.category === category) : collectionDocs;

    renderBar(collectionDocs, visibleDocs.length);
    clearNode(bodyHost);

    // Coluna esquerda: chips de categoria + lista de normas/documentos.
    const shelf = el('aside', { class: 'ew-codex-shelf', ariaLabel: 'Índice de documentos' });
    const catsWrap = el('div', { class: 'ew-codex-cats', role: 'group', ariaLabel: 'Filtrar por categoria' });

    const countByCat = new Map<CategoryId, number>();
    for (const d of collectionDocs) {
      countByCat.set(d.category as CategoryId, (countByCat.get(d.category as CategoryId) ?? 0) + 1);
    }

    const allChip = el('button', { class: 'ew-codex-chip', type: 'button', text: `Todas (${collectionDocs.length})` });
    allChip.setAttribute('aria-pressed', String(category === null));
    allChip.addEventListener('click', () => {
      category = null;
      render();
    });
    catsWrap.append(allChip);

    for (const cat of CATEGORIES) {
      const n = countByCat.get(cat.id) ?? 0;
      if (n === 0 && category !== cat.id) continue;
      const chip = el('button', { class: 'ew-codex-chip', type: 'button', text: `${cat.label} (${n})` });
      chip.setAttribute('aria-pressed', String(category === cat.id));
      chip.addEventListener('click', () => {
        category = category === cat.id ? null : cat.id;
        render();
      });
      catsWrap.append(chip);
    }

    const list = el('div', { class: 'ew-codex-list' });
    if (loading) {
      list.append(el('p', { class: 'ew-empty', text: 'Consultando acervo…' }));
    } else if (error) {
      list.append(el('p', { class: 'ew-form-error', text: error }));
    } else if (!visibleDocs.length) {
      list.append(el('p', { class: 'ew-empty', text: 'Nenhum título encontrado para esse filtro.' }));
    } else {
      for (const doc of visibleDocs) {
        const guide = findEquatorialGuide(doc.id);
        const badge = docBadge(doc, guide);
        const done = readIds.has(doc.id);
        const active = (visibleDocs.some((d) => d.id === selectedId) ? selectedId : visibleDocs[0]?.id) === doc.id;

        const top = el('div', { class: 'ew-codex-item-top' }, el('span', { class: `ew-codex-badge ew-codex-badge--${badge.tone}`, text: badge.label }));
        if (done) top.append(el('span', { class: 'ew-codex-done-pill', text: '✓ Estudada' }));

        const item = el(
          'button',
          { class: 'ew-codex-item', type: 'button', dataset: { docId: doc.id } },
          top,
          el('span', { class: 'ew-codex-item-title', text: guide ? guide.shortTitle : doc.title }),
          el('span', { class: 'ew-codex-item-scope', text: guide ? guide.scope : doc.summary }),
        );
        item.setAttribute('aria-pressed', String(active));
        item.addEventListener('click', () => void selectDoc(doc.id));
        list.append(item);
      }
    }

    shelf.append(catsWrap, list);
    bodyHost.append(shelf, renderReader(visibleDocs));
  };

  let searchTimer: number | null = null;
  search.addEventListener('input', () => {
    clearBtn.hidden = search.value.length === 0;
    if (searchTimer !== null) window.clearTimeout(searchTimer);
    if (!shellState.authenticated) {
      void load(search.value);
      return;
    }
    searchTimer = window.setTimeout(() => void load(search.value), 120);
  });
  search.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && search.value.length > 0) {
      ev.preventDefault();
      ev.stopPropagation();
      search.value = '';
      void load('');
    }
  });
  clearBtn.addEventListener('click', () => {
    search.value = '';
    search.focus();
    void load('');
  });

  render();
  void load('');
  if (options.initialDocId && shellState.authenticated && !detailCache.has(options.initialDocId)) {
    void selectDoc(options.initialDocId);
  }
  return modal;
}
