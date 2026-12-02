import type { DocSummary } from '@energia/contracts';
import {
  CATEGORIES,
  EQUATORIAL_GUIDES,
  MATERIALS_CATALOG,
  MATERIAL_GROUPS,
  MT_STRUCTURE_GUIDES,
  SEED_DOCS,
  STRUCTURE_FAMILIES,
  VOLTAGE_LESSONS,
  findEquatorialGuide,
  findMaterialGuide,
  findStructureGuide,
  findVoltageLesson,
  isEquatorialDocId,
  isMaterialDocId,
  isStructureDocId,
  isVoltageDocId,
  searchDocs,
  type CategoryId,
  type EquatorialFieldPoint,
  type EquatorialGuide,
  type EquatorialQuickCheck,
  type KnowledgeDoc,
  type MaterialGroup,
  type MaterialGuide,
  type StructureFamily,
  type StructureGuide,
  type VoltageLesson,
} from '@energia/knowledge';
import { DEMO_CONTENT_SEAL } from '@energia/shared';
import { ApiClientError, api } from '../../../net/api';
import { Modal, button, clearNode, el, toast } from '../dom';
import { pixelIcon } from '../pixelIcons';
import { shellState } from '../state';
import {
  renderGameStructurePreviewSvg,
  renderMaterialSvg,
  renderStructureBlueprintSvg,
  renderVoltageDiagramSvg,
} from '../technicalDrawings';

export interface LibraryOptions {
  initialDocId?: string;
  initialCategory?: CategoryId;
  /** Chamado quando um documento é marcado como estudado (usado pelo rastreador de missões). */
  onDocRead?: (docId: string, title: string) => void;
  onClose?: () => void;
}

type CollectionId = 'estruturas' | 'materiais' | 'tensao' | 'equatorial' | 'all' | 'read';
type ReaderTab = 'resumo' | 'pontos' | 'jogo' | 'checagem';

const READ_STORAGE_KEY = 'energia.library.read.v1';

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

function docBadge(
  doc: DocSummary,
  eqGuide?: EquatorialGuide,
  strGuide?: StructureGuide,
  matGuide?: MaterialGuide,
  voltLesson?: VoltageLesson,
): { label: string; tone: 'nt' | 'et' | 'game' } {
  if (strGuide) return { label: strGuide.code, tone: 'nt' };
  if (matGuide) return { label: 'PEÇA', tone: 'et' };
  if (voltLesson) return { label: voltLesson.code, tone: 'et' };
  if (eqGuide) {
    const shortCode = eqGuide.code.replace(/\.EQTL$/i, '');
    return { label: shortCode, tone: eqGuide.kind === 'NT' ? 'nt' : 'et' };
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

function inferCollectionForDoc(docId?: string, initialCategory?: CategoryId): CollectionId {
  if (docId) {
    if (isStructureDocId(docId)) return 'estruturas';
    if (isMaterialDocId(docId)) return 'materiais';
    if (isVoltageDocId(docId)) return 'tensao';
    if (isEquatorialDocId(docId)) return 'equatorial';
    return 'all';
  }
  if (initialCategory === 'estruturas') return 'estruturas';
  if (initialCategory === 'materiais') return 'materiais';
  if (initialCategory === 'eletrotecnica') return 'tensao';
  if (initialCategory) return 'all';
  return 'estruturas';
}

function getTabsForDoc(
  strGuide?: StructureGuide,
  matGuide?: MaterialGuide,
  voltLesson?: VoltageLesson,
): { id: ReaderTab; label: string }[] {
  if (strGuide) {
    return [
      { id: 'resumo', label: 'Prancha & Jogo' },
      { id: 'pontos', label: 'Materiais' },
      { id: 'jogo', label: 'Montagem' },
      { id: 'checagem', label: 'Checagem' },
    ];
  }
  if (matGuide) {
    return [
      { id: 'resumo', label: 'Desenho & Função' },
      { id: 'pontos', label: 'Onde é Usado' },
      { id: 'jogo', label: 'Inspeção' },
      { id: 'checagem', label: 'Checagem' },
    ];
  }
  if (voltLesson) {
    return [
      { id: 'resumo', label: 'Diagrama & Teoria' },
      { id: 'pontos', label: 'Na Prática' },
      { id: 'jogo', label: 'Segurança' },
      { id: 'checagem', label: 'Checagem' },
    ];
  }
  return [
    { id: 'resumo', label: 'Resumo' },
    { id: 'pontos', label: 'Pontos-Chave' },
    { id: 'jogo', label: 'No Jogo' },
    { id: 'checagem', label: 'Checagem' },
  ];
}

/** Codex Técnico do ENERGIA WORLD: estruturas MT/BT, materiais com desenhos, tensão elétrica e normas Equatorial. */
export function openLibrary(root: HTMLElement, options: LibraryOptions = {}): Modal {
  const modal = new Modal(root, {
    title: 'Biblioteca técnica',
    eyebrow: 'Codex de campo · Estruturas, Materiais, Tensão & Normas',
    subtitle: 'Desenhos técnicos, listas de materiais, guias de montagem, teoria de tensão elétrica e normas Equatorial.',
    wide: true,
    className: 'ew-modal--codex',
    autoFocus: 'close',
    onClose: options.onClose,
  });

  const readIds = loadReadSet();
  const detailCache = new Map<string, KnowledgeDoc>(SEED_DOCS.map((d) => [d.id, d]));
  const checkedPoints = new Map<string, Set<number>>();
  const quizAnswers = new Map<string, number>();

  let collection: CollectionId = inferCollectionForDoc(options.initialDocId, options.initialCategory);
  let category: CategoryId | null = options.initialCategory ?? null;
  let structureFamily: StructureFamily | null = null;
  let materialGroup: MaterialGroup | null = null;
  let query = '';
  let loading = false;
  let error: string | null = null;
  let allDocs: DocSummary[] = searchDocs(SEED_DOCS, '').map(toSummary);

  const strOrder = new Map<string, number>(MT_STRUCTURE_GUIDES.map((s, i) => [s.docId, i]));

  const docsInCollection = (docs: DocSummary[], col: CollectionId): DocSummary[] => {
    if (col === 'estruturas') {
      return docs
        .filter((d) => isStructureDocId(d.id))
        .sort((a, b) => (strOrder.get(a.id) ?? 999) - (strOrder.get(b.id) ?? 999));
    }
    if (col === 'materiais') return docs.filter((d) => isMaterialDocId(d.id));
    if (col === 'tensao') return docs.filter((d) => isVoltageDocId(d.id));
    if (col === 'equatorial') return docs.filter((d) => isEquatorialDocId(d.id));
    if (col === 'read') return docs.filter((d) => readIds.has(d.id));
    return docs;
  };

  let selectedId: string | null =
    options.initialDocId ??
    docsInCollection(allDocs, collection)[0]?.id ??
    SEED_DOCS[0]?.id ??
    null;
  let activeTab: ReaderTab = 'resumo';
  let shelfCollapsed = false;
  let mobilePane: 'reader' | 'catalog' = 'reader';

  const openZoomLightbox = (svg: SVGSVGElement, title: string, caption: string) => {
    const overlay = el('div', { class: 'ew-codex-lightbox', role: 'dialog', ariaLabel: title });
    const closeBtn = button('✕ Fechar', () => overlay.remove(), { class: 'ew-btn--primary ew-btn--small' });
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('class', 'ew-codex-zoom-svg');
    const card = el(
      'div',
      { class: 'ew-codex-lightbox-card' },
      el('div', { class: 'ew-codex-lightbox-head' }, el('strong', { text: title }), closeBtn),
      el('div', { class: 'ew-codex-lightbox-stage' }, clone),
      el('p', { class: 'ew-codex-lightbox-cap', text: caption }),
    );
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) overlay.remove();
    });
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        overlay.remove();
        window.removeEventListener('keydown', onKey, true);
      }
    };
    window.addEventListener('keydown', onKey, true);
    overlay.append(card);
    root.append(overlay);
  };

  const makeZoomable = (box: HTMLElement, svg: SVGSVGElement, title: string, caption: string) => {
    box.classList.add('ew-codex-zoomable');
    const zoomBtn = el('button', {
      class: 'ew-codex-zoom-btn',
      type: 'button',
      text: '🔍 Ampliar',
      ariaLabel: `Ampliar ${title}`,
    });
    zoomBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      openZoomLightbox(svg, title, caption);
    });
    svg.addEventListener('click', () => openZoomLightbox(svg, title, caption));
    box.append(zoomBtn);
  };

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
    ariaLabel: 'Buscar estruturas, materiais, tensão ou normas',
  }) as HTMLInputElement;
  search.placeholder = 'Buscar N1, U1, B3, CE1, isolador, lei de ohm ou NT.00006…';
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
    text: 'Material educativo estruturado — execução em campo segue projeto aprovado, norma vigente e habilitação NR-10/NR-35.',
  });
  modal.footer.append(footNote, button('Fechar', () => modal.close(), { class: 'ew-btn--primary ew-btn--small' }));

  const updateMeter = () => {
    const eqTotal = EQUATORIAL_GUIDES.length;
    const eqDone = EQUATORIAL_GUIDES.filter((g) => readIds.has(g.docId)).length;
    const totalStudy =
      MT_STRUCTURE_GUIDES.length + MATERIALS_CATALOG.length + VOLTAGE_LESSONS.length + EQUATORIAL_GUIDES.length;
    const doneStudy = [...readIds].length;
    const pct = totalStudy ? Math.min(100, Math.round((doneStudy / totalStudy) * 100)) : 0;
    meterLabel.textContent = `${doneStudy} estudados · EQTL ${eqDone}/${eqTotal}`;
    meterFill.style.width = `${pct}%`;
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

    const label =
      findStructureGuide(doc.id)?.code ??
      findMaterialGuide(doc.id)?.shortName ??
      findVoltageLesson(doc.id)?.code ??
      findEquatorialGuide(doc.id)?.code ??
      doc.title;
    options.onDocRead?.(doc.id, doc.title);
    toast(`Registrado como estudado: ${label}`, 'success');
    render();
  };

  const selectDoc = async (docId: string, initialTab: ReaderTab = 'resumo') => {
    selectedId = docId;
    activeTab = initialTab;
    mobilePane = 'reader';
    render();
    if (
      shellState.authenticated &&
      !isEquatorialDocId(docId) &&
      !isStructureDocId(docId) &&
      !isMaterialDocId(docId) &&
      !isVoltageDocId(docId)
    ) {
      try {
        const fresh = await api.doc(docId);
        detailCache.set(docId, fresh);
        if (selectedId === docId) render();
      } catch {
        /* mantém versão em cache local */
      }
    }
  };

  const jumpToGuide = (docId: string, col: CollectionId, tab: ReaderTab = 'resumo') => {
    collection = col;
    category = null;
    structureFamily = null;
    materialGroup = null;
    if (search.value.length > 0) {
      search.value = '';
      query = '';
      allDocs = searchDocs(SEED_DOCS, '').map(toSummary);
    }
    void selectDoc(docId, tab);
  };

  const load = async (value = query) => {
    query = value.trim();
    error = null;
    if (!shellState.authenticated) {
      allDocs = searchDocs(SEED_DOCS, query).map(toSummary);
      loading = false;
      const visible = query ? allDocs : docsInCollection(allDocs, collection);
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

  const renderBar = (filteredCount: number) => {
    clearNode(barHost);
    const cols = el('div', { class: 'ew-codex-collections', role: 'group', ariaLabel: 'Módulos da biblioteca' });

    const defs: { id: CollectionId; label: string; icon: 'bolt' | 'book' | 'check' | 'shop' | 'library' | 'list'; count: number }[] = [
      { id: 'estruturas', label: 'Estruturas MT/BT', icon: 'library', count: MT_STRUCTURE_GUIDES.length },
      { id: 'materiais', label: 'Materiais', icon: 'shop', count: MATERIALS_CATALOG.length },
      { id: 'tensao', label: 'Tensão & Elétrica', icon: 'bolt', count: VOLTAGE_LESSONS.length },
      { id: 'equatorial', label: 'Normas Equatorial', icon: 'book', count: EQUATORIAL_GUIDES.length },
      { id: 'all', label: 'Acervo Geral', icon: 'list', count: SEED_DOCS.length },
      { id: 'read', label: 'Estudados', icon: 'check', count: [...readIds].length },
    ];

    for (const def of defs) {
      const btn = el(
        'button',
        { class: 'ew-codex-col-btn', type: 'button', dataset: { collection: def.id } },
        pixelIcon(def.icon, 14),
        document.createTextNode(def.label),
        el('span', { class: 'ew-codex-col-count', text: String(def.count) }),
      );
      btn.setAttribute('aria-pressed', String(!query && collection === def.id));
      btn.addEventListener('click', () => {
        collection = def.id;
        category = null;
        structureFamily = null;
        materialGroup = null;
        if (search.value.length > 0) {
          search.value = '';
          query = '';
          allDocs = searchDocs(SEED_DOCS, '').map(toSummary);
        }
        const nextList = docsInCollection(allDocs, collection);
        if (!nextList.some((d) => d.id === selectedId)) {
          selectedId = nextList[0]?.id ?? null;
        }
        activeTab = 'resumo';
        mobilePane = 'reader';
        render();
      });
      cols.append(btn);
    }

    clearBtn.hidden = search.value.length === 0;
    countBadge.textContent = query
      ? `${filteredCount} ${filteredCount === 1 ? 'resultado' : 'resultados'}`
      : `${filteredCount} ${filteredCount === 1 ? 'item' : 'itens'}`;

    const searchWrap = el(
      'div',
      { class: 'ew-codex-search-wrap' },
      el('span', { class: 'ew-codex-search-icon', ariaHidden: 'true' }, pixelIcon('search', 14)),
      search,
      clearBtn,
    );

    barHost.append(cols, searchWrap, countBadge);
  };

  const renderChecklistBlock = (
    docId: string,
    titleHint: string,
    items: { title: string; detail: string }[],
  ): HTMLElement => {
    let checked = checkedPoints.get(docId);
    if (!checked) {
      checked = new Set<number>();
      checkedPoints.set(docId, checked);
    }
    const bar = el(
      'div',
      { class: 'ew-codex-checklist-bar' },
      el('span', { text: titleHint }),
      el('strong', { text: `${checked.size}/${items.length} conferidos` }),
    );
    const grid = el('div', { class: 'ew-codex-field-grid' });
    items.forEach((fp, idx) => {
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
    return el('div', { class: 'ew-codex-checklist-wrap' }, bar, grid);
  };

  const renderQuizBlock = (doc: KnowledgeDoc, check: EquatorialQuickCheck, studied: boolean): HTMLElement => {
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
        button(
          'Refazer checagem',
          () => {
            quizAnswers.delete(doc.id);
            render();
          },
          { class: 'ew-btn--ghost ew-btn--small' },
        ),
      );
      if (chosen.correct && !studied) {
        actions.append(
          button('✓ Marcar como estudada', () => void markAsRead(doc), { class: 'ew-btn--green ew-btn--small' }),
        );
      }
      quizBox.append(fb, actions);
    }

    return quizBox;
  };

  const renderReader = (visibleDocs: DocSummary[]) => {
    const reader = el('section', { class: 'ew-codex-reader', ariaLabel: 'Leitura técnica selecionada' });
    const currentId = visibleDocs.some((d) => d.id === selectedId) ? selectedId : (visibleDocs[0]?.id ?? null);
    selectedId = currentId;

    if (!currentId) {
      reader.append(
        el('div', {
          class: 'ew-empty',
          text: collection === 'read'
            ? 'Nenhum conteúdo marcado como estudado ainda. Abra qualquer estrutura, peça, lição ou norma e clique em "Marcar como estudada".'
            : 'Nenhum conteúdo corresponde ao filtro atual. Limpe a busca ou troque o filtro.',
        }),
      );
      return reader;
    }

    const doc = detailCache.get(currentId);
    if (!doc) {
      reader.append(el('div', { class: 'ew-empty', text: 'Carregando documento técnico…' }));
      if (shellState.authenticated) {
        void api
          .doc(currentId)
          .then((loaded) => {
            detailCache.set(currentId, loaded);
            render();
          })
          .catch(() => undefined);
      }
      return reader;
    }

    const eqGuide = findEquatorialGuide(doc.id);
    const strGuide = findStructureGuide(doc.id);
    const matGuide = findMaterialGuide(doc.id);
    const voltLesson = findVoltageLesson(doc.id);
    const studied = readIds.has(doc.id);
    const badge = docBadge(toSummary(doc), eqGuide, strGuide, matGuide, voltLesson);
    const regionHint =
      strGuide?.regionHint ??
      voltLesson?.regionHint ??
      eqGuide?.regionHint ??
      CATEGORY_REGION_HINTS[doc.category] ??
      'ENERGIA WORLD';

    const docHead = el('header', { class: 'ew-codex-doc-head' });
    const meta = el('div', { class: 'ew-codex-doc-meta' });
    const tagsRow = el('div', { class: 'ew-codex-doc-tags' });
    const toggleBtn = el('button', {
      class: 'ew-codex-toggle-btn',
      type: 'button',
      text: shelfCollapsed ? '☰ Mostrar catálogo' : '☰ Expandir leitura',
    });
    toggleBtn.addEventListener('click', () => {
      shelfCollapsed = !shelfCollapsed;
      render();
    });
    const backBtn = el('button', {
      class: 'ew-codex-back-btn',
      type: 'button',
      text: `← Catálogo (${visibleDocs.length})`,
    });
    backBtn.addEventListener('click', () => {
      mobilePane = 'catalog';
      render();
    });
    const codeLabel =
      strGuide?.code ??
      matGuide?.code ??
      voltLesson?.code ??
      eqGuide?.code ??
      categoryLabel(doc.category).toUpperCase();

    tagsRow.append(
      toggleBtn,
      backBtn,
      el('span', { class: 'ew-codex-code', text: codeLabel }),
      el('span', { class: 'ew-codex-region-chip', text: regionHint }),
    );
    if (strGuide) {
      tagsRow.append(el('span', { class: 'ew-codex-badge ew-codex-badge--nt', text: strGuide.familyLabel }));
    } else if (matGuide) {
      const grpLabel = MATERIAL_GROUPS.find((g) => g.id === matGuide.group)?.label ?? matGuide.group;
      tagsRow.append(el('span', { class: 'ew-codex-badge ew-codex-badge--et', text: grpLabel }));
    } else if (voltLesson) {
      tagsRow.append(el('span', { class: 'ew-codex-badge ew-codex-badge--et', text: 'Eletrotécnica Aplicada' }));
    } else if (eqGuide) {
      tagsRow.append(
        el('span', {
          class: `ew-codex-badge ew-codex-badge--${badge.tone}`,
          text: eqGuide.kind === 'NT' ? 'Norma Técnica' : 'Especificação Técnica',
        }),
      );
    }

    const headingTitle = strGuide?.title ?? matGuide?.name ?? voltLesson?.title ?? eqGuide?.shortTitle ?? doc.title;
    const subScope =
      strGuide?.role ??
      matGuide?.summary ??
      voltLesson?.subtitle ??
      (eqGuide ? `${eqGuide.scope} · ${categoryLabel(doc.category)}` : doc.summary);

    meta.append(
      tagsRow,
      el('h3', { class: 'ew-codex-doc-title', text: headingTitle }),
      el('p', { class: 'ew-codex-doc-scope', text: subScope }),
    );

    const studyBtn = button(
      studied ? '✓ Estudada' : '✓ Marcar como estudada',
      () => void markAsRead(doc),
      { class: `ew-codex-study-btn ew-btn--small ${studied ? 'ew-btn--green' : 'ew-btn--primary'}` },
    );
    docHead.append(meta, studyBtn);

    const tabDefs = getTabsForDoc(strGuide, matGuide, voltLesson);
    if (!tabDefs.some((t) => t.id === activeTab)) activeTab = 'resumo';

    const tabs = el('div', { class: 'ew-codex-tabs', role: 'tablist', ariaLabel: 'Seções do conteúdo técnico' });
    for (const tab of tabDefs) {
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

    // ===================== 1. LEITOR DE ESTRUTURAS MT/BT =====================
    if (strGuide) {
      if (activeTab === 'resumo') {
        const visualGrid = el('div', { class: 'ew-codex-visual-grid' });
        const bpSvg = renderStructureBlueprintSvg(strGuide);
        const bpCap = 'Prancha esquemática normatizada — balões numerados correspondem à aba Materiais. Toque para ampliar.';
        const bpWrap = el(
          'div',
          { class: 'ew-codex-blueprint' },
          bpSvg,
          el('p', { class: 'ew-codex-visual-cap', text: bpCap }),
        );
        makeZoomable(bpWrap, bpSvg, `Prancha Técnica · ${strGuide.code}`, bpCap);

        const gameSvg = renderGameStructurePreviewSvg(strGuide);
        const gameWrap = el(
          'div',
          { class: 'ew-codex-game-preview' },
          gameSvg,
          el('div', { class: 'ew-codex-game-caption' }, el('strong', { text: `Modelo Exato em Campo · ${strGuide.code}` }), el('p', { text: strGuide.gameVisual })),
        );
        makeZoomable(gameWrap, gameSvg, `Modelo Exato em Campo · ${strGuide.code}`, strGuide.gameVisual);
        visualGrid.append(bpWrap, gameWrap);

        const hero = el(
          'div',
          { class: 'ew-codex-hero' },
          el('div', { class: 'ew-codex-hero-label', text: `Função Técnica · ${strGuide.code}` }),
          el('p', { text: strGuide.summary }),
        );

        const specs = el(
          'div',
          { class: 'ew-codex-specs' },
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Classe de Tensão' }), el('strong', { text: strGuide.voltageClass })),
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Quando Utilizar' }), el('strong', { text: strGuide.whenToUse })),
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Esforço Mecânico' }), el('strong', { text: strGuide.mechanicalEffort })),
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Norma Base' }), el('strong', { text: strGuide.normRef })),
        );
        stage.append(visualGrid, hero, specs);
      } else if (activeTab === 'pontos') {
        stage.append(
          el(
            'div',
            { class: 'ew-codex-hero' },
            el('div', { class: 'ew-codex-hero-label', text: `Lista de Materiais & Desenho das Peças · ${strGuide.code}` }),
            el('p', { text: 'Cada balão numérico na prancha técnica identifica o componente abaixo. Toque em "Ver peça" para abrir o catálogo detalhado do material.' }),
          ),
        );

        const matGrid = el('div', { class: 'ew-codex-mat-grid' });
        for (const item of strGuide.materials) {
          const mat = findMaterialGuide(item.materialId);
          if (!mat) continue;
          const card = el('div', { class: 'ew-codex-mat-card' });
          const thumb = el('div', { class: 'ew-codex-mat-thumb' }, renderMaterialSvg(mat.drawingKind, 'thumb'));
          const info = el('div', { class: 'ew-codex-mat-info' });
          info.append(
            el(
              'div',
              { class: 'ew-codex-mat-top' },
              el('span', { class: 'ew-codex-num', text: String(item.calloutNum).padStart(2, '0') }),
              el('strong', { text: mat.shortName }),
              el('span', { class: 'ew-codex-qty-pill', text: item.qtyHint }),
            ),
            el('p', { text: item.roleInStructure }),
            el(
              'div',
              { class: 'ew-codex-mat-foot' },
              el('span', { class: 'ew-code', text: mat.code }),
              button('Ver peça →', () => jumpToGuide(mat.docId, 'materiais'), { class: 'ew-codex-link-btn' }),
            ),
          );
          card.append(thumb, info);
          matGrid.append(card);
        }
        stage.append(matGrid);
      } else if (activeTab === 'jogo') {
        stage.append(
          el(
            'div',
            { class: 'ew-codex-hero' },
            el('div', { class: 'ew-codex-hero-label', text: `Sequência Didática de Montagem · ${strGuide.code}` }),
            el('p', { text: 'Ordem lógica de montagem da estrutura para compreensão de projeto e inspeção (em campo real seguir ordem de serviço e procedimentos autorizados).' }),
          ),
        );

        const stepsWrap = el('div', { class: 'ew-codex-highlights' });
        for (const st of strGuide.assemblySteps) {
          const content = el(
            'div',
            { class: 'ew-codex-step-body' },
            el('h4', { text: st.title }),
            el('p', { text: st.detail }),
          );
          if (st.safetyNote) {
            content.append(el('div', { class: 'ew-codex-safety-pill', text: `⚠ Segurança: ${st.safetyNote}` }));
          }
          stepsWrap.append(
            el(
              'div',
              { class: 'ew-codex-assembly-step' },
              el('span', { class: 'ew-codex-num', text: String(st.step).padStart(2, '0') }),
              content,
            ),
          );
        }
        stage.append(
          stepsWrap,
          renderChecklistBlock(doc.id, 'Conferência final de inspeção em campo:', strGuide.fieldInspection),
        );
      } else {
        stage.append(renderQuizBlock(doc, strGuide.check, studied));
      }
    }

    // ===================== 2. LEITOR DE MATERIAIS =====================
    else if (matGuide) {
      if (activeTab === 'resumo') {
        const matSvg = renderMaterialSvg(matGuide.drawingKind, 'large');
        const matDrawBox = el('div', { class: 'ew-codex-mat-drawing-box' }, matSvg);
        makeZoomable(matDrawBox, matSvg, `${matGuide.shortName} · ${matGuide.code}`, matGuide.summary);
        const matHero = el(
          'div',
          { class: 'ew-codex-mat-stage' },
          matDrawBox,
          el(
            'div',
            { class: 'ew-codex-hero' },
            el('div', { class: 'ew-codex-hero-label', text: `Função do Material · ${matGuide.code}` }),
            el('p', { text: matGuide.functionDesc }),
          ),
        );

        const specs = el('div', { class: 'ew-codex-specs' });
        for (const sp of matGuide.technicalSpecs) {
          specs.append(el('div', { class: 'ew-codex-spec' }, el('span', { text: sp.label }), el('strong', { text: sp.value })));
        }

        const gameBox = el(
          'div',
          { class: 'ew-codex-highlight' },
          el('span', { class: 'ew-codex-num', text: 'JOGO' }),
          el('p', { text: matGuide.gameRepresentation }),
        );
        stage.append(matHero, specs, gameBox);
      } else if (activeTab === 'pontos') {
        stage.append(
          el(
            'div',
            { class: 'ew-codex-hero' },
            el('div', { class: 'ew-codex-hero-label', text: 'Estruturas que utilizam este material' }),
            el('p', { text: 'Toque em qualquer código abaixo para abrir a prancha técnica da estrutura e ver onde esta peça se encaixa.' }),
          ),
        );
        const linksBox = el('div', { class: 'ew-card' }, el('h3', { text: `Aplicação direta em ${matGuide.whereUsed.length} estrutura(s)` }));
        const linksRow = el('div', { class: 'ew-codex-links' });
        for (const code of matGuide.whereUsed) {
          const target = findStructureGuide(code);
          if (!target) continue;
          linksRow.append(
            el(
              'button',
              { class: 'ew-codex-link-btn', type: 'button', text: `↗ ${target.shortTitle}` },
            ),
          );
          const btn = linksRow.lastElementChild as HTMLButtonElement;
          btn.addEventListener('click', () => jumpToGuide(target.docId, 'estruturas'));
        }
        linksBox.append(linksRow);
        stage.append(linksBox);
      } else if (activeTab === 'jogo') {
        stage.append(
          renderChecklistBlock(doc.id, 'Checklist de conferência no almoxarifado e antes da montagem:', matGuide.inspectionChecklist),
        );
      } else {
        stage.append(renderQuizBlock(doc, matGuide.check, studied));
      }
    }

    // ===================== 3. LEITOR DE TENSÃO & ELETROTÉCNICA =====================
    else if (voltLesson) {
      if (activeTab === 'resumo') {
        const voltSvg = renderVoltageDiagramSvg(voltLesson.diagramKind);
        const diagramBox = el(
          'div',
          { class: 'ew-codex-voltage-diagram' },
          voltSvg,
        );
        makeZoomable(diagramBox, voltSvg, `${voltLesson.code} · ${voltLesson.title}`, voltLesson.subtitle);
        const hero = el(
          'div',
          { class: 'ew-codex-hero' },
          el('div', { class: 'ew-codex-hero-label', text: `${voltLesson.code} · Visão Geral` }),
          el('p', { text: voltLesson.summary }),
        );

        const conceptsWrap = el('div', { class: 'ew-codex-highlights' });
        voltLesson.concepts.forEach((c, idx) => {
          const body = el('div', { class: 'ew-codex-step-body' });
          const titleRow = el('div', { class: 'ew-codex-concept-head' }, el('h4', { text: c.term }));
          if (c.formula) titleRow.append(el('span', { class: 'ew-codex-formula', text: c.formula }));
          body.append(titleRow, el('p', { text: c.explanation }));
          conceptsWrap.append(
            el(
              'div',
              { class: 'ew-codex-assembly-step' },
              el('span', { class: 'ew-codex-num', text: String(idx + 1).padStart(2, '0') }),
              body,
            ),
          );
        });
        stage.append(diagramBox, hero, conceptsWrap);
      } else if (activeTab === 'pontos') {
        stage.append(
          el(
            'div',
            { class: 'ew-codex-hero' },
            el('div', { class: 'ew-codex-hero-label', text: 'Aplicação Real nas Redes de Distribuição' }),
            el('p', { text: 'Veja como esse conceito elétrico explica o comportamento diário dos alimentadores, transformadores e cabos.' }),
          ),
        );
        const exList = el('div', { class: 'ew-codex-highlights' });
        voltLesson.practicalExamples.forEach((ex, idx) => {
          exList.append(
            el(
              'div',
              { class: 'ew-codex-assembly-step' },
              el('span', { class: 'ew-codex-num', text: `EX${idx + 1}` }),
              el('div', { class: 'ew-codex-step-body' }, el('h4', { text: ex.title }), el('p', { text: ex.scenario })),
            ),
          );
        });
        stage.append(exList);
      } else if (activeTab === 'jogo') {
        stage.append(
          renderChecklistBlock(doc.id, 'Pontos críticos de segurança ligados a esta grandeza elétrica:', voltLesson.safetyChecklist),
        );
      } else {
        stage.append(renderQuizBlock(doc, voltLesson.check, studied));
      }
    }

    // ===================== 4. LEITOR EQUATORIAL & ACERVO GERAL =====================
    else {
      const paragraphs = cleanBodyParagraphs(doc.body);
      if (activeTab === 'resumo') {
        const hero = el(
          'div',
          { class: 'ew-codex-hero' },
          el('div', { class: 'ew-codex-hero-label', text: eqGuide ? `Resumo Executivo · ${eqGuide.code}` : 'Resumo Conceitual' }),
          el('p', { text: doc.summary }),
        );

        const specs = el(
          'div',
          { class: 'ew-codex-specs' },
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Código / Categoria' }), el('strong', { text: eqGuide ? `${eqGuide.code} (${categoryLabel(doc.category)})` : categoryLabel(doc.category) })),
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Escopo de Aplicação' }), el('strong', { text: eqGuide?.scope ?? 'Material educativo da plataforma' })),
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Onde ver no jogo' }), el('strong', { text: regionHint })),
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Origem do Conteúdo' }), el('strong', { text: eqGuide ? 'Grupo Equatorial Energia (Resumo Público)' : 'Acervo Demonstrativo ENERGIA WORLD' })),
        );

        const points = eqGuide ? eqGuide.highlights : paragraphs;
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
        const fieldPoints = eqGuide ? eqGuide.fieldPoints : deriveGenericFieldPoints(doc, paragraphs);
        stage.append(renderChecklistBlock(doc.id, 'Toque nos cartões para revisar os pontos-chave desta referência:', fieldPoints));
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
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Materiais Relacionados' }), el('strong', { text: doc.relatedMaterials.length ? doc.relatedMaterials.join(' · ') : 'Consulta conceitual geral' })),
          el('div', { class: 'ew-codex-spec' }, el('span', { text: 'Missões Vinculadas' }), el('strong', { text: doc.relatedMissions.length ? doc.relatedMissions.map((m) => m.replace(/-/g, ' ')).join(' · ') : 'Exploração livre' })),
        );
        stage.append(specs);

        const refIds = (eqGuide?.relatedDocs ?? []).filter((id) => detailCache.has(id) && id !== doc.id);
        if (refIds.length) {
          const linksBox = el('div', { class: 'ew-card' }, el('h3', { text: 'Documentos conectados para comparar' }));
          const linksRow = el('div', { class: 'ew-codex-links' });
          for (const refId of refIds) {
            const targetDoc = detailCache.get(refId)!;
            const targetGuide = findEquatorialGuide(refId);
            const label = targetGuide ? `${targetGuide.code} · ${targetGuide.shortTitle}` : targetDoc.title;
            const btn = el('button', { class: 'ew-codex-link-btn', type: 'button', text: `↗ ${label}` });
            btn.addEventListener('click', () => jumpToGuide(refId, isEquatorialDocId(refId) ? 'equatorial' : 'all'));
            linksRow.append(btn);
          }
          linksBox.append(linksRow);
          stage.append(linksBox);
        }
      } else {
        const check = eqGuide ? eqGuide.check : deriveGenericCheck(doc);
        stage.append(renderQuizBlock(doc, check, studied));
      }
    }

    stage.append(
      el(
        'footer',
        { class: 'ew-codex-source' },
        el('strong', { text: 'Referência: ' }),
        document.createTextNode(strGuide?.source ?? matGuide?.source ?? voltLesson?.source ?? doc.source),
      ),
    );

    reader.append(docHead, tabs, stage);
    return reader;
  };

  const render = () => {
    updateMeter();

    // Quando há texto de busca, pesquisa em TODO o acervo; senão filtra pela coleção ativa.
    const collectionDocs = query ? allDocs : docsInCollection(allDocs, collection);
    let visibleDocs = collectionDocs;

    if (!query) {
      if (collection === 'estruturas' && structureFamily) {
        visibleDocs = collectionDocs.filter((d) => findStructureGuide(d.id)?.family === structureFamily);
      } else if (collection === 'materiais' && materialGroup) {
        visibleDocs = collectionDocs.filter((d) => findMaterialGuide(d.id)?.group === materialGroup);
      } else if ((collection === 'equatorial' || collection === 'all' || collection === 'read') && category) {
        visibleDocs = collectionDocs.filter((d) => d.category === category);
      }
    } else if (category) {
      visibleDocs = collectionDocs.filter((d) => d.category === category);
    }

    renderBar(visibleDocs.length);
    clearNode(bodyHost);

    // Coluna esquerda: sub-filtros do módulo + lista de cards.
    const shelf = el('aside', { class: 'ew-codex-shelf', ariaLabel: 'Índice de estudos' });
    const catsWrap = el('div', { class: 'ew-codex-cats', role: 'group', ariaLabel: 'Filtrar subgrupo' });

    if (!query && collection === 'estruturas') {
      const allChip = el('button', { class: 'ew-codex-chip', type: 'button', text: `Todas (${collectionDocs.length})` });
      allChip.setAttribute('aria-pressed', String(structureFamily === null));
      allChip.addEventListener('click', () => {
        structureFamily = null;
        render();
      });
      catsWrap.append(allChip);

      for (const fam of STRUCTURE_FAMILIES) {
        const n = collectionDocs.filter((d) => findStructureGuide(d.id)?.family === fam.id).length;
        const chip = el('button', {
          class: 'ew-codex-chip',
          type: 'button',
          text: `${fam.shortLabel} (${n})`,
          dataset: { family: fam.id },
        });
        chip.setAttribute('aria-pressed', String(structureFamily === fam.id));
        chip.addEventListener('click', () => {
          structureFamily = structureFamily === fam.id ? null : fam.id;
          render();
        });
        catsWrap.append(chip);
      }
    } else if (!query && collection === 'materiais') {
      const allChip = el('button', { class: 'ew-codex-chip', type: 'button', text: `Todos (${collectionDocs.length})` });
      allChip.setAttribute('aria-pressed', String(materialGroup === null));
      allChip.addEventListener('click', () => {
        materialGroup = null;
        render();
      });
      catsWrap.append(allChip);

      for (const grp of MATERIAL_GROUPS) {
        const n = collectionDocs.filter((d) => findMaterialGuide(d.id)?.group === grp.id).length;
        const chip = el('button', {
          class: 'ew-codex-chip',
          type: 'button',
          text: `${grp.label} (${n})`,
          dataset: { group: grp.id },
        });
        chip.setAttribute('aria-pressed', String(materialGroup === grp.id));
        chip.addEventListener('click', () => {
          materialGroup = materialGroup === grp.id ? null : grp.id;
          render();
        });
        catsWrap.append(chip);
      }
    } else if (!query && collection === 'tensao') {
      catsWrap.append(
        el('span', { class: 'ew-codex-chip-note', text: 'Trilha sequencial: do básico (Ohm) à NR-10 (Zonas de Risco).' }),
      );
    } else {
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
        const eqGuide = findEquatorialGuide(doc.id);
        const strGuide = findStructureGuide(doc.id);
        const matGuide = findMaterialGuide(doc.id);
        const voltLesson = findVoltageLesson(doc.id);
        const badge = docBadge(doc, eqGuide, strGuide, matGuide, voltLesson);
        const done = readIds.has(doc.id);
        const active = (visibleDocs.some((d) => d.id === selectedId) ? selectedId : visibleDocs[0]?.id) === doc.id;

        const top = el(
          'div',
          { class: 'ew-codex-item-top' },
          el('span', { class: `ew-codex-badge ew-codex-badge--${badge.tone}`, text: badge.label }),
        );
        if (done) top.append(el('span', { class: 'ew-codex-done-pill', text: '✓ Estudada' }));

        const itemTitle =
          strGuide?.shortTitle ??
          matGuide?.shortName ??
          (voltLesson ? `${voltLesson.title}` : eqGuide ? eqGuide.shortTitle : doc.title);
        const itemScope =
          strGuide?.role ??
          matGuide?.code ??
          voltLesson?.subtitle ??
          (eqGuide ? eqGuide.scope : doc.summary);

        const itemContent = el(
          'div',
          { class: 'ew-codex-item-text' },
          top,
          el('span', { class: 'ew-codex-item-title', text: itemTitle }),
          el('span', { class: 'ew-codex-item-scope', text: itemScope }),
        );

        const item = el('button', { class: 'ew-codex-item', type: 'button', dataset: { docId: doc.id } });
        if (matGuide) {
          item.classList.add('ew-codex-item--with-thumb');
          item.append(renderMaterialSvg(matGuide.drawingKind, 'thumb'), itemContent);
        } else {
          item.append(itemContent);
        }
        item.setAttribute('aria-pressed', String(active));
        item.addEventListener('click', () => void selectDoc(doc.id));
        list.append(item);
      }
    }

    shelf.append(catsWrap, list);
    bodyHost.classList.toggle('is-shelf-collapsed', shelfCollapsed);
    bodyHost.dataset.mobilePane = mobilePane;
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
