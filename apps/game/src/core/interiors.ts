import { TILE_SIZE } from '@energia/game-core';
import type { RegionId } from '@energia/shared';
import { type CollisionMap } from './collision';
import type { Candidate, Rect } from './interaction';

export type InteriorKind =
  | 'treinamento'
  | 'biblioteca'
  | 'base'
  | 'consultorio'
  | 'supervisao'
  | 'garagem'
  | 'almox'
  | 'casa_comando'
  | 'casa'
  | 'loja'
  | 'galpao'
  | 'escritorio';

export type InteriorFloor = 'wood' | 'parquet' | 'tile' | 'concrete' | 'grid' | 'checker';

export type InteriorPropKind =
  | 'desk'
  | 'desk_pc'
  | 'table_wide'
  | 'bookshelf'
  | 'rack_materials'
  | 'rack_epi'
  | 'whiteboard'
  | 'board_missions'
  | 'board_diagram'
  | 'panel_scada'
  | 'panel_electric'
  | 'workbench'
  | 'counter'
  | 'locker'
  | 'cabinet'
  | 'sofa'
  | 'plant'
  | 'cooler'
  | 'rug'
  | 'crate'
  | 'shelf_store'
  | 'exam_bed'
  | 'med_cabinet'
  | 'scale_med'
  | 'board_health'
  | 'food_table';

export interface InteriorProp {
  id: string;
  kind: InteriorPropKind;
  tx: number;
  ty: number;
  tw: number;
  th: number;
  solid: boolean;
  label?: string;
  verb?: string;
  action?: string;
  info?: string;
}

export interface InteriorSpec {
  buildingId: string;
  regionId: RegionId;
  label: string;
  kind: InteriorKind;
  subtitle: string;
  floor: InteriorFloor;
  wallColor: string;
  accentColor: string;
  tilesW: number;
  tilesH: number;
  doorTileX: number;
  spawn: { x: number; y: number };
  exitZone: Rect;
  props: InteriorProp[];
}

const HOUSE_WALLS = ['#dcd3c4', '#d4d9dc', '#ded5c1', '#cbd7d2', '#d9cfe0', '#cde0dc'];

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveInteriorKind(buildingId: string): InteriorKind {
  if (buildingId === 'treinamento') return 'treinamento';
  if (buildingId === 'biblioteca') return 'biblioteca';
  if (buildingId === 'base') return 'base';
  if (buildingId === 'consultorio') return 'consultorio';
  if (buildingId === 'supervisao') return 'supervisao';
  if (buildingId === 'garagem') return 'garagem';
  if (buildingId === 'almox') return 'almox';
  if (buildingId === 'casa_comando') return 'casa_comando';
  if (buildingId.startsWith('casa')) return 'casa';
  if (buildingId.startsWith('predio_')) {
    if (buildingId.includes('Mercado') || buildingId.includes('Loja')) return 'loja';
    if (buildingId.includes('Galp')) return 'galpao';
    return 'escritorio';
  }
  return 'escritorio';
}

function makeRoomBase(
  regionId: RegionId,
  buildingId: string,
  label: string,
  kind: InteriorKind,
  opts: {
    subtitle: string;
    floor: InteriorFloor;
    wallColor: string;
    accentColor: string;
    tilesW: number;
    tilesH: number;
    props: InteriorProp[];
  },
): InteriorSpec {
  const doorTileX = Math.floor(opts.tilesW / 2) - 1;
  const doorY = (opts.tilesH - 1) * TILE_SIZE;
  return {
    buildingId,
    regionId,
    label,
    kind,
    subtitle: opts.subtitle,
    floor: opts.floor,
    wallColor: opts.wallColor,
    accentColor: opts.accentColor,
    tilesW: opts.tilesW,
    tilesH: opts.tilesH,
    doorTileX,
    spawn: {
      x: (doorTileX + 1) * TILE_SIZE,
      y: doorY - 16,
    },
    exitZone: {
      x: doorTileX * TILE_SIZE + 4,
      y: doorY - 2,
      w: TILE_SIZE * 2 - 8,
      h: TILE_SIZE + 2,
    },
    props: opts.props,
  };
}

export function buildInteriorSpec(regionId: RegionId, buildingId: string, label: string): InteriorSpec {
  const kind = resolveInteriorKind(buildingId);

  switch (kind) {
    case 'treinamento':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Centro demonstrativo das trilhas Linha Viva e Linha Morta',
        floor: 'wood',
        wallColor: '#ddd3be',
        accentColor: '#2BB673',
        tilesW: 16,
        tilesH: 12,
        props: [
          {
            id: 'quadro_trilhas',
            kind: 'whiteboard',
            tx: 6,
            ty: 1,
            tw: 4,
            th: 1,
            solid: false,
            label: 'Quadro Técnico de Trilhas',
            verb: 'Consultar',
            action: 'treinamento',
            info: 'Conteúdo demonstrativo: as trilhas Linha Viva e Linha Morta organizam estudos e simulações. Não substituem treinamento formal nem habilitação profissional.',
          },
          {
            id: 'painel_epi',
            kind: 'rack_epi',
            tx: 1,
            ty: 2,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Expositor de EPIs (Demonstrativo)',
            verb: 'Inspecionar',
            action: 'epi',
            info: 'Capacetes, luvas isolantes e óculos de proteção ilustrados para estudo. Inspeções reais seguem os procedimentos aprovados pela empresa.',
          },
          {
            id: 'estante_apostilas',
            kind: 'bookshelf',
            tx: 13,
            ty: 2,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Apostilas de Treinamento',
            verb: 'Consultar',
            action: 'biblioteca',
            info: 'Material didático introdutório sobre eletrotécnica e segurança operacional. Consulte a Biblioteca Técnica para acessar os documentos completos.',
          },
          {
            id: 'mesa_instrutora',
            kind: 'desk_pc',
            tx: 7,
            ty: 3,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Mesa da Instrutora Ana',
            verb: 'Examinar',
            action: 'treinamento',
            info: 'Terminal de acompanhamento das atividades da turma e recomendações de estudo.',
          },
          { id: 'tapete_treino', kind: 'rug', tx: 4, ty: 5, tw: 8, th: 4, solid: false },
          { id: 'carteira_1', kind: 'desk', tx: 3, ty: 5, tw: 2, th: 1, solid: true, label: 'Bancada de Estudo 1', info: 'Posto de estudo individual para leitura de ordens de serviço.' },
          { id: 'carteira_2', kind: 'desk', tx: 11, ty: 5, tw: 2, th: 1, solid: true, label: 'Bancada de Estudo 2', info: 'Posto de estudo individual para revisão de riscos em campo.' },
          { id: 'carteira_3', kind: 'desk', tx: 3, ty: 8, tw: 2, th: 1, solid: true, label: 'Bancada de Estudo 3', info: 'Posto de estudo de simbologia e diagramas unifilares.' },
          { id: 'carteira_4', kind: 'desk', tx: 11, ty: 8, tw: 2, th: 1, solid: true, label: 'Bancada de Estudo 4', info: 'Posto de planejamento em equipe antes da saída a campo.' },
          { id: 'planta_t1', kind: 'plant', tx: 1, ty: 9, tw: 1, th: 1, solid: true },
          { id: 'bebedouro_t', kind: 'cooler', tx: 14, ty: 9, tw: 1, th: 1, solid: true, label: 'Bebedouro', info: 'Hidratação e pausa antes das práticas.' },
        ],
      });

    case 'biblioteca':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Central de Conhecimento Energia — acervo demonstrativo',
        floor: 'parquet',
        wallColor: '#dcd2c2',
        accentColor: '#6B4FA0',
        tilesW: 16,
        tilesH: 12,
        props: [
          {
            id: 'estante_redes',
            kind: 'bookshelf',
            tx: 1,
            ty: 2,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Acervo: Redes Elétricas',
            verb: 'Consultar',
            action: 'biblioteca',
            info: 'Documentos demonstrativos de postes, cruzetas, isoladores e configurações de distribuição.',
          },
          {
            id: 'estante_seguranca',
            kind: 'bookshelf',
            tx: 5,
            ty: 2,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Acervo: Segurança do Trabalho',
            verb: 'Consultar',
            action: 'biblioteca',
            info: 'Materiais introdutórios sobre controle de riscos, EPIs e direito de recusa (conteúdo demonstrativo).',
          },
          {
            id: 'estante_projetos',
            kind: 'bookshelf',
            tx: 9,
            ty: 2,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Acervo: Projetos e Diagramas',
            verb: 'Consultar',
            action: 'biblioteca',
            info: 'Referências de leitura de pranchas, simbologia e diagramas unifilares fictícios.',
          },
          {
            id: 'estante_eletrotecnica',
            kind: 'bookshelf',
            tx: 13,
            ty: 2,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Acervo: Eletrotécnica',
            verb: 'Consultar',
            action: 'biblioteca',
            info: 'Fundamentos de circuitos, transformadores e sistemas de proteção.',
          },
          { id: 'tapete_bib', kind: 'rug', tx: 4, ty: 5, tw: 8, th: 4, solid: false },
          {
            id: 'terminal_bib',
            kind: 'desk_pc',
            tx: 2,
            ty: 6,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Terminal de Pesquisa (Biblioteca)',
            verb: 'Abrir',
            action: 'biblioteca',
            info: 'Use a tecla B ou o terminal para pesquisar documentos, tags e versões aprovadas.',
          },
          {
            id: 'mesa_desenhos',
            kind: 'table_wide',
            tx: 6,
            ty: 5,
            tw: 4,
            th: 2,
            solid: true,
            label: 'Mesa de Desenhos Técnicos',
            verb: 'Examinar',
            action: 'diagrama',
            info: 'Pranchas demonstrativas de estruturas de rede para estudo comparado.',
          },
          {
            id: 'balcao_bib',
            kind: 'counter',
            tx: 12,
            ty: 6,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Balcão de Atendimento',
            info: 'Controle de versões e procedência técnica: todo material oficial exige responsável técnico designado.',
          },
          { id: 'planta_b1', kind: 'plant', tx: 1, ty: 9, tw: 1, th: 1, solid: true },
          { id: 'planta_b2', kind: 'plant', tx: 14, ty: 9, tw: 1, th: 1, solid: true },
        ],
      });

    case 'base':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Coordenação das equipes operacionais da Vila Energia',
        floor: 'tile',
        wallColor: '#d0d8de',
        accentColor: '#0B3C5D',
        tilesW: 18,
        tilesH: 12,
        props: [
          {
            id: 'quadro_os',
            kind: 'board_missions',
            tx: 7,
            ty: 1,
            tw: 4,
            th: 1,
            solid: false,
            label: 'Quadro de Ordens de Serviço',
            verb: 'Consultar',
            action: 'missoes',
            info: 'Painel demonstrativo de ordens de serviço, regiões ativas e prioridades das equipes.',
          },
          {
            id: 'armarios_lv',
            kind: 'locker',
            tx: 1,
            ty: 2,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Armários — Equipe Linha Viva',
            verb: 'Examinar',
            info: 'Setor da trilha de sistemas energizados. O uso real exige qualificação e autorização formal.',
          },
          {
            id: 'armarios_lm',
            kind: 'locker',
            tx: 14,
            ty: 2,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Armários — Equipe Linha Morta',
            verb: 'Examinar',
            info: 'Setor da trilha de planejamento, desenergização e controle de riscos.',
          },
          { id: 'tapete_base', kind: 'rug', tx: 5, ty: 4, tw: 8, th: 4, solid: false },
          {
            id: 'mesa_briefing',
            kind: 'table_wide',
            tx: 7,
            ty: 5,
            tw: 4,
            th: 2,
            solid: true,
            label: 'Mesa de Briefing da Equipe',
            verb: 'Examinar',
            info: 'Ponto de alinhamento diário antes da saída para a Rede de Distribuição e Campo Operacional.',
          },
          {
            id: 'central_radio',
            kind: 'desk_pc',
            tx: 2,
            ty: 6,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Central de Rádio e Despacho',
            verb: 'Usar',
            action: 'base',
            info: 'Comunicação entre Base Operacional e equipes em campo (simulação).',
          },
          { id: 'sofa_base', kind: 'sofa', tx: 13, ty: 6, tw: 3, th: 1, solid: true, label: 'Área de Descanso' },
          {
            id: 'mesa_refeitorio',
            kind: 'food_table',
            tx: 13,
            ty: 8,
            tw: 3,
            th: 2,
            solid: true,
            label: 'Copa e Refeitório',
            verb: 'Comer',
            action: 'refeitorio',
            info: 'Faça uma pausa para se alimentar, beber água e reabastecer os lanches da mochila.',
          },
          {
            id: 'bebedouro_base',
            kind: 'cooler',
            tx: 16,
            ty: 9,
            tw: 1,
            th: 1,
            solid: true,
            label: 'Bebedouro',
            verb: 'Hidratar',
            action: 'hidratar',
            info: 'Água fresca disponível para manter a hidratação da equipe.',
          },
          { id: 'planta_base', kind: 'plant', tx: 1, ty: 9, tw: 1, th: 1, solid: true },
        ],
      });

    case 'consultorio':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Medicina do Trabalho — atendimento com a Dra. Bel',
        floor: 'tile',
        wallColor: '#e1f0ec',
        accentColor: '#2BB673',
        tilesW: 14,
        tilesH: 10,
        props: [
          {
            id: 'mural_pcmso',
            kind: 'board_health',
            tx: 2,
            ty: 1,
            tw: 3,
            th: 1,
            solid: false,
            label: 'Mural PCMSO e Saúde Ocupacional',
            verb: 'Ler',
            action: 'info',
            info: 'Programa de Controle Médico de Saúde Ocupacional (PCMSO): prevenção, acompanhamento periódico, pausas e hidratação.',
          },
          {
            id: 'mesa_bel',
            kind: 'desk_pc',
            tx: 6,
            ty: 2,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Mesa de Atendimento da Dra. Bel',
            verb: 'Consultar',
            action: 'consulta_bel',
            info: 'Atendimento ocupacional com a Dra. Bel: check-up, hidratação e reposição de primeiros socorros.',
          },
          {
            id: 'armario_med',
            kind: 'med_cabinet',
            tx: 10,
            ty: 2,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Armário de Primeiros Socorros',
            verb: 'Usar',
            action: 'primeiros_socorros',
            info: 'Kit de primeiros socorros e curativos do consultório médico.',
          },
          { id: 'tapete_clinica', kind: 'rug', tx: 4, ty: 4, tw: 6, th: 4, solid: false },
          {
            id: 'maca_atendimento',
            kind: 'exam_bed',
            tx: 1,
            ty: 4,
            tw: 2,
            th: 3,
            solid: true,
            label: 'Maca de Repouso',
            verb: 'Descansar',
            action: 'descansar',
            info: 'Repouso rápido para recuperar o bem-estar físico após ocorrências ou desgaste em campo.',
          },
          {
            id: 'balanca_med',
            kind: 'scale_med',
            tx: 11,
            ty: 4,
            tw: 1,
            th: 1,
            solid: true,
            label: 'Balança e Aferidor de Sinais',
            verb: 'Checar',
            action: 'checkup',
            info: 'Verificação educativa de pressão arterial, hidratação e prontidão para o trabalho.',
          },
          {
            id: 'bebedouro_clinica',
            kind: 'cooler',
            tx: 12,
            ty: 7,
            tw: 1,
            th: 1,
            solid: true,
            label: 'Bebedouro do Consultório',
            verb: 'Beber',
            action: 'hidratar',
            info: 'Água gelada para reposição hídrica rápida.',
          },
          { id: 'sofa_clinica', kind: 'sofa', tx: 1, ty: 8, tw: 3, th: 1, solid: true, label: 'Sala de Espera' },
          { id: 'planta_c1', kind: 'plant', tx: 12, ty: 2, tw: 1, th: 1, solid: true },
          { id: 'planta_c2', kind: 'plant', tx: 11, ty: 8, tw: 1, th: 1, solid: true },
        ],
      });

    case 'supervisao':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Acompanhamento técnico e indicadores de aprendizagem',
        floor: 'tile',
        wallColor: '#d7d5d0',
        accentColor: '#B03A2E',
        tilesW: 14,
        tilesH: 11,
        props: [
          {
            id: 'painel_indicadores',
            kind: 'panel_scada',
            tx: 5,
            ty: 1,
            tw: 4,
            th: 1,
            solid: false,
            label: 'Painel de Indicadores (Portal)',
            verb: 'Consultar',
            action: 'supervisao',
            info: 'Indicadores de aprendizagem agregados são gerenciados no Portal Administrativo com controle de acesso por perfil (RBAC).',
          },
          {
            id: 'arquivo_auditoria',
            kind: 'cabinet',
            tx: 1,
            ty: 2,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Arquivo de Treinamentos',
            verb: 'Examinar',
            info: 'Registros históricos de trilhas e conteúdos revisados pela supervisão.',
          },
          {
            id: 'quadro_escalas',
            kind: 'whiteboard',
            tx: 10,
            ty: 1,
            tw: 3,
            th: 1,
            solid: false,
            label: 'Quadro de Planejamento',
            verb: 'Ler',
            info: 'Cronograma ilustrativo de missões cooperativas e simulações em equipe.',
          },
          { id: 'tapete_sup', kind: 'rug', tx: 4, ty: 4, tw: 6, th: 4, solid: false },
          {
            id: 'mesa_supervisora',
            kind: 'desk_pc',
            tx: 5,
            ty: 5,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Estação da Supervisora Helena',
            verb: 'Examinar',
            action: 'supervisao',
            info: 'Acompanhamento de desempenho educativo e recomendações da equipe.',
          },
          { id: 'sofa_sup', kind: 'sofa', tx: 10, ty: 6, tw: 3, th: 1, solid: true, label: 'Cadeiras de Reunião' },
          { id: 'planta_sup', kind: 'plant', tx: 1, ty: 8, tw: 1, th: 1, solid: true },
        ],
      });

    case 'garagem':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Manutenção preventiva e apoio à frota operacional',
        floor: 'concrete',
        wallColor: '#c8cdd0',
        accentColor: '#5B6770',
        tilesW: 18,
        tilesH: 12,
        props: [
          {
            id: 'bancada_oficina',
            kind: 'workbench',
            tx: 2,
            ty: 2,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Bancada de Ferramentas',
            verb: 'Inspecionar',
            action: 'garagem',
            info: 'Ferramentas de inspeção visual de frota. Caminhões reais exigem checklist pré-operação oficial.',
          },
          {
            id: 'quadro_oficina',
            kind: 'panel_electric',
            tx: 8,
            ty: 1,
            tw: 2,
            th: 1,
            solid: false,
            label: 'Quadro Elétrico da Garagem',
            verb: 'Inspecionar',
            info: 'Alimentação das tomadas e iluminação da oficina (ilustrativo).',
          },
          {
            id: 'prateleira_sinalizacao',
            kind: 'rack_materials',
            tx: 13,
            ty: 2,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Sinalização Viária e Cones',
            verb: 'Examinar',
            info: 'Cones e barreiras para isolamento de área em campo.',
          },
          {
            id: 'balcao_frota',
            kind: 'counter',
            tx: 2,
            ty: 6,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Controle de Frota',
            verb: 'Consultar',
            action: 'garagem',
            info: 'Os veículos estacionados no pátio externo permitem simulação simplificada de direção com a tecla E.',
          },
          { id: 'caixas_garagem_1', kind: 'crate', tx: 13, ty: 6, tw: 2, th: 1, solid: true, label: 'Caixas de Peças' },
          { id: 'caixas_garagem_2', kind: 'crate', tx: 15, ty: 8, tw: 2, th: 1, solid: true, label: 'Pallets de Apoio' },
          {
            id: 'epi_garagem',
            kind: 'rack_epi',
            tx: 11,
            ty: 2,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Armário de EPI da Oficina',
            verb: 'Examinar',
            info: 'Proteção ocular, auditiva e luvas para serviços de manutenção.',
          },
        ],
      });

    case 'almox':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Materiais, ferramentas e equipamentos de proteção',
        floor: 'concrete',
        wallColor: '#dad4c0',
        accentColor: '#E0A800',
        tilesW: 16,
        tilesH: 12,
        props: [
          {
            id: 'prateleira_isoladores',
            kind: 'rack_materials',
            tx: 2,
            ty: 2,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Prateleira: Isoladores e Ferragens',
            verb: 'Inspecionar',
            action: 'almox',
            info: 'Estoque demonstrativo de isoladores, cruzetas e ferragens (códigos fictícios).',
          },
          {
            id: 'prateleira_condutores',
            kind: 'rack_materials',
            tx: 10,
            ty: 2,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Prateleira: Condutores e Conectores',
            verb: 'Inspecionar',
            action: 'almox',
            info: 'Carretéis ilustrativos e conectores identificados para estudo.',
          },
          {
            id: 'estante_epi_almox',
            kind: 'rack_epi',
            tx: 2,
            ty: 5,
            tw: 3,
            th: 1,
            solid: true,
            label: 'Estante de EPIs e Kit Inicial',
            verb: 'Examinar',
            action: 'almox',
            info: 'Capacetes, luvas isolantes e óculos de segurança. Confira sempre o estado de conservação antes de usar.',
          },
          {
            id: 'balcao_conferencia',
            kind: 'counter',
            tx: 10,
            ty: 5,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Bancada de Conferência Interna',
            verb: 'Conferir',
            action: 'conferencia',
            info: 'Separação de materiais conforme a ordem de serviço antes do deslocamento.',
          },
          {
            id: 'terminal_estoque',
            kind: 'desk_pc',
            tx: 12,
            ty: 8,
            tw: 2,
            th: 1,
            solid: true,
            label: 'Terminal do Almoxarife Jorge',
            verb: 'Consultar',
            action: 'almox',
            info: 'Registro demonstrativo de entrada e saída de materiais.',
          },
          { id: 'caixas_almox', kind: 'crate', tx: 2, ty: 8, tw: 2, th: 1, solid: true, label: 'Lote de Cones e Fitas' },
        ],
      });

    case 'casa_comando':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Sala de comando e proteção da Subestação (demonstrativo)',
        floor: 'grid',
        wallColor: '#c3ccd1',
        accentColor: '#4a5560',
        tilesW: 16,
        tilesH: 12,
        props: [
          {
            id: 'scada_se_1',
            kind: 'panel_scada',
            tx: 2,
            ty: 2,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Painel de Supervisão SCADA (Fictício)',
            verb: 'Consultar',
            action: 'painel',
            info: 'Simulação ilustrativa de supervisão e comando de disjuntores. Valores exibidos são fictícios.',
          },
          {
            id: 'diagrama_unifilar',
            kind: 'board_diagram',
            tx: 7,
            ty: 1,
            tw: 3,
            th: 1,
            solid: false,
            label: 'Diagrama Unifilar (Demonstrativo)',
            verb: 'Consultar',
            action: 'diagrama',
            info: 'Representação conceitual de barramentos, transformadores e seccionadoras. Não usar em manobras reais.',
          },
          {
            id: 'paineis_reles',
            kind: 'panel_electric',
            tx: 11,
            ty: 2,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Cubículos de Relés de Proteção',
            verb: 'Inspecionar',
            action: 'painel',
            info: 'Relés de sobrecorrente e proteção diferencial detectam faltas e comandam a abertura dos disjuntores.',
          },
          { id: 'tapete_se', kind: 'rug', tx: 5, ty: 5, tw: 6, th: 3, solid: false },
          {
            id: 'mesa_operador_se',
            kind: 'desk_pc',
            tx: 6,
            ty: 5,
            tw: 4,
            th: 1,
            solid: true,
            label: 'Console do Operador',
            verb: 'Examinar',
            action: 'painel',
            info: 'Estação de leitura de alarmes e registro de ocorrências simuladas.',
          },
          { id: 'arquivo_se', kind: 'cabinet', tx: 2, ty: 7, tw: 2, th: 1, solid: true, label: 'Manuais Técnicos da Subestação' },
          { id: 'epi_se', kind: 'rack_epi', tx: 12, ty: 7, tw: 2, th: 1, solid: true, label: 'Armário de EPI/EPC (Ilustrativo)' },
        ],
      });

    case 'casa':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Residência atendida pelo ramal de distribuição',
        floor: 'wood',
        wallColor: HOUSE_WALLS[hashStr(buildingId) % HOUSE_WALLS.length]!,
        accentColor: '#9c4a3a',
        tilesW: 12,
        tilesH: 10,
        props: [
          {
            id: 'qdc_residencia',
            kind: 'panel_electric',
            tx: 3,
            ty: 1,
            tw: 1,
            th: 1,
            solid: false,
            label: 'Quadro de Distribuição (QDC)',
            verb: 'Inspecionar',
            info: 'Ponto interno de entrada após o ramal de ligação e medidor (ambiente demonstrativo).',
          },
          { id: 'estante_casa', kind: 'bookshelf', tx: 8, ty: 2, tw: 2, th: 1, solid: true, label: 'Estante da Sala' },
          { id: 'balcao_casa', kind: 'counter', tx: 1, ty: 2, tw: 3, th: 1, solid: true, label: 'Bancada da Cozinha' },
          { id: 'tapete_casa', kind: 'rug', tx: 3, ty: 4, tw: 6, th: 3, solid: false },
          { id: 'mesa_casa', kind: 'table_wide', tx: 4, ty: 4, tw: 2, th: 2, solid: true, label: 'Mesa de Jantar' },
          { id: 'sofa_casa', kind: 'sofa', tx: 8, ty: 5, tw: 3, th: 1, solid: true, label: 'Sofá da Sala' },
          { id: 'planta_casa', kind: 'plant', tx: 1, ty: 7, tw: 1, th: 1, solid: true },
        ],
      });

    case 'loja':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Estabelecimento comercial na Cidade em Expansão',
        floor: 'checker',
        wallColor: '#ded7cb',
        accentColor: '#8a3b2e',
        tilesW: 14,
        tilesH: 11,
        props: [
          {
            id: 'qdc_loja',
            kind: 'panel_electric',
            tx: 2,
            ty: 1,
            tw: 1,
            th: 1,
            solid: false,
            label: 'Quadro Elétrico Comercial',
            verb: 'Inspecionar',
            info: 'Entrada de energia comercial atendida pela nova rede em construção.',
          },
          { id: 'gondola_1', kind: 'shelf_store', tx: 2, ty: 3, tw: 3, th: 1, solid: true, label: 'Prateleira de Produtos' },
          { id: 'gondola_2', kind: 'shelf_store', tx: 9, ty: 3, tw: 3, th: 1, solid: true, label: 'Prateleira de Produtos' },
          { id: 'balcao_loja', kind: 'counter', tx: 5, ty: 2, tw: 4, th: 1, solid: true, label: 'Balcão de Atendimento' },
          { id: 'tapete_loja', kind: 'rug', tx: 4, ty: 6, tw: 6, th: 2, solid: false },
          { id: 'planta_loja', kind: 'plant', tx: 1, ty: 8, tw: 1, th: 1, solid: true },
          { id: 'caixas_loja', kind: 'crate', tx: 11, ty: 7, tw: 2, th: 1, solid: true, label: 'Estoque' },
        ],
      });

    case 'galpao':
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Galpão logístico e apoio às obras urbanas',
        floor: 'concrete',
        wallColor: '#c9ced1',
        accentColor: '#4a4a4a',
        tilesW: 14,
        tilesH: 11,
        props: [
          {
            id: 'qdc_galpao',
            kind: 'panel_electric',
            tx: 6,
            ty: 1,
            tw: 2,
            th: 1,
            solid: false,
            label: 'Quadro de Força do Galpão',
            verb: 'Inspecionar',
            info: 'Painel demonstrativo de distribuição interna para área logística.',
          },
          { id: 'rack_galpao_1', kind: 'rack_materials', tx: 1, ty: 2, tw: 4, th: 1, solid: true, label: 'Porta-pallets' },
          { id: 'bancada_galpao', kind: 'workbench', tx: 9, ty: 2, tw: 4, th: 1, solid: true, label: 'Bancada de Apoio' },
          { id: 'caixas_galpao_1', kind: 'crate', tx: 2, ty: 6, tw: 2, th: 1, solid: true, label: 'Materiais da Obra' },
          { id: 'caixas_galpao_2', kind: 'crate', tx: 10, ty: 6, tw: 2, th: 1, solid: true, label: 'Equipamentos Embalados' },
        ],
      });

    case 'escritorio':
    default:
      return makeRoomBase(regionId, buildingId, label, kind, {
        subtitle: 'Ambiente predial conectado à infraestrutura da cidade',
        floor: 'tile',
        wallColor: '#d6dde2',
        accentColor: '#2e5a8a',
        tilesW: 14,
        tilesH: 11,
        props: [
          {
            id: 'qdc_predial',
            kind: 'panel_electric',
            tx: 2,
            ty: 1,
            tw: 1,
            th: 1,
            solid: false,
            label: 'Quadro de Medição Predial',
            verb: 'Inspecionar',
            info: 'Instalação predial ilustrativa conectada à rede urbana.',
          },
          { id: 'quadro_predial', kind: 'whiteboard', tx: 6, ty: 1, tw: 3, th: 1, solid: false, label: 'Avisos do Edifício' },
          { id: 'recepcao_predio', kind: 'counter', tx: 5, ty: 3, tw: 4, th: 1, solid: true, label: 'Recepção' },
          { id: 'mesa_pc_predio', kind: 'desk_pc', tx: 1, ty: 4, tw: 2, th: 1, solid: true, label: 'Estação de Trabalho' },
          { id: 'arquivo_predio', kind: 'cabinet', tx: 11, ty: 2, tw: 2, th: 1, solid: true, label: 'Arquivo' },
          { id: 'tapete_predio', kind: 'rug', tx: 4, ty: 5, tw: 6, th: 3, solid: false },
          { id: 'sofa_predio', kind: 'sofa', tx: 10, ty: 6, tw: 3, th: 1, solid: true, label: 'Sala de Espera' },
          { id: 'planta_predio', kind: 'plant', tx: 1, ty: 8, tw: 1, th: 1, solid: true },
        ],
      });
  }
}

export function propCollisionRect(p: InteriorProp): Rect {
  const x = p.tx * TILE_SIZE + 2;
  const w = Math.max(8, p.tw * TILE_SIZE - 4);
  const fullH = p.th * TILE_SIZE;
  // Perspectiva 3/4: deixa os primeiros pixels do topo sem colisão para profundidade natural
  const insetTop = p.th > 1 ? 10 : 6;
  const h = Math.max(12, fullH - insetTop - 2);
  return { x, y: p.ty * TILE_SIZE + insetTop, w, h };
}

export function buildInteriorCollision(spec: InteriorSpec): CollisionMap {
  const widthPx = spec.tilesW * TILE_SIZE;
  const heightPx = spec.tilesH * TILE_SIZE;
  const doorLeftX = spec.doorTileX * TILE_SIZE;
  const doorRightX = (spec.doorTileX + 2) * TILE_SIZE;
  const southWallY = (spec.tilesH - 1) * TILE_SIZE;

  const rects: Rect[] = [
    // Parede norte (2 tiles = 64px)
    { x: 0, y: 0, w: widthPx, h: TILE_SIZE * 2 },
    // Paredes laterais (16px de espessura visual)
    { x: 0, y: 0, w: 16, h: heightPx },
    { x: widthPx - 16, y: 0, w: 16, h: heightPx },
    // Parede sul com abertura da porta
    { x: 0, y: southWallY, w: doorLeftX, h: TILE_SIZE },
    { x: doorRightX, y: southWallY, w: widthPx - doorRightX, h: TILE_SIZE },
    // Limite no rodapé do vão da porta (evita escapar antes do trigger de saída)
    { x: doorLeftX, y: heightPx - 4, w: TILE_SIZE * 2, h: 4 },
  ];

  for (const p of spec.props) {
    if (!p.solid) continue;
    rects.push(propCollisionRect(p));
  }

  const isTileSolid = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= spec.tilesW || ty >= spec.tilesH) return true;
    if (ty <= 1) return true;
    if (ty === spec.tilesH - 1 && (tx < spec.doorTileX || tx > spec.doorTileX + 1)) return true;
    return false;
  };

  return {
    widthPx,
    heightPx,
    rects,
    isTileSolid,
    isBlocked(r: Rect) {
      if (r.x < 0 || r.y < 0 || r.x + r.w > widthPx || r.y + r.h > heightPx) return true;
      for (const o of rects) {
        if (r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y) return true;
      }
      return false;
    },
  };
}

export function buildInteriorCandidates(spec: InteriorSpec): Candidate[] {
  const list: Candidate[] = [];
  for (const p of spec.props) {
    if (!p.label) continue;
    const rect: Rect = {
      x: p.tx * TILE_SIZE,
      y: p.ty * TILE_SIZE,
      w: p.tw * TILE_SIZE,
      h: p.th * TILE_SIZE,
    };
    list.push({
      kind: 'object',
      id: p.id,
      label: p.label,
      verb: p.verb ?? 'Examinar',
      x: rect.x + rect.w / 2,
      y: rect.y + rect.h / 2,
      rect,
      radius: 36,
      priority: 1,
    });
  }

  list.push({
    kind: 'building',
    id: 'exit',
    label: spec.label,
    verb: 'Sair de',
    x: (spec.doorTileX + 1) * TILE_SIZE,
    y: (spec.tilesH - 1) * TILE_SIZE + 8,
    rect: spec.exitZone,
    radius: 20,
    priority: 4,
  });

  return list;
}
