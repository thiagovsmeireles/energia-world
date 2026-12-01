import type { RegionId } from '@energia/shared';
import { MapBuilder, type TiledMap } from './mapBuilder';
import { TILE } from './tiles';

export interface RegionMeta {
  id: RegionId;
  name: string;
  subtitle: string;
  ambient: 'dia' | 'chuva' | 'industrial' | 'cidade';
  musicMood: 'vila' | 'rede' | 'campo' | 'subestacao' | 'cidade';
  minimapColor: string;
}

export const REGIONS: RegionMeta[] = [
  { id: 'vila', name: 'Vila Energia', subtitle: 'Região 1 — Base da Construtora Energia', ambient: 'dia', musicMood: 'vila', minimapColor: '#5fa35a' },
  { id: 'rede', name: 'Rede de Distribuição', subtitle: 'Região 2 — Estruturas e equipamentos', ambient: 'dia', musicMood: 'rede', minimapColor: '#4d8f55' },
  { id: 'campo', name: 'Campo Operacional', subtitle: 'Região 3 — Equipes, frota e ocorrências', ambient: 'chuva', musicMood: 'campo', minimapColor: '#3e7a4a' },
  { id: 'subestacao', name: 'Subestação', subtitle: 'Região 4 — Proteção e manobra (demonstrativo)', ambient: 'industrial', musicMood: 'subestacao', minimapColor: '#6b6f6a' },
  { id: 'cidade', name: 'Cidade em Expansão', subtitle: 'Região 5 — Obras e novas redes', ambient: 'cidade', musicMood: 'cidade', minimapColor: '#7d8a7a' },
];

const W = 56, H = 40;

function lampsAlongRow(b: MapBuilder, y: number, x0: number, x1: number, step = 8) {
  for (let x = x0; x <= x1; x += step) b.addObject('lamp', 'poste_iluminacao', x, y);
}

function buildVila(): TiledMap {
  const b = new MapBuilder(W, H, 101);
  b.scatterGround(TILE.GRASS_DARK, 260).scatterGround(TILE.FLOWERS, 70);
  b.borderTrees([{ side: 'e', from: 18, to: 21 }, { side: 's', from: 26, to: 29 }]);
  b.roadH(19, 2, 55);
  b.roadV(27, 21, 39);
  // Praça central com chafariz e Central de Missões
  b.rect(20, 9, 16, 8, TILE.PLAZA).reserve(20, 9, 16, 9);
  b.rect(26, 11, 4, 3, TILE.WATER);
  for (let x = 26; x < 30; x++) for (let y = 11; y < 14; y++) b.setObstacle(x, y, TILE.WATER_BLOCK);
  b.rect(27, 14, 2, 4, TILE.SIDEWALK);
  b.addObject('interact', 'central_missoes', 22, 13, 2, 2, { label: 'Central de Missões', sprite: 'quadro_missoes', action: 'missoes' });
  b.addObject('poi', 'central_missoes', 20, 12, 6, 5, { label: 'Central de Missões' });
  // Edifícios (norte)
  b.building('base', 'Base Operacional', 4, 3, 10, 6, { roof: '#0B3C5D', action: 'base' });
  b.building('consultorio', 'Consultório Médico', 16, 3, 8, 6, { roof: '#2E8B7A', wall: '#eef4f2', action: 'consultorio' });
  b.rect(19, 9, 2, 2, TILE.SIDEWALK).reserve(19, 9, 2, 2);
  b.building('treinamento', 'Centro de Treinamento', 37, 3, 8, 6, { roof: '#2BB673', action: 'treinamento' });
  b.building('biblioteca', 'Biblioteca Técnica', 47, 3, 7, 6, { roof: '#6B4FA0', action: 'biblioteca' });
  for (const x of [9, 41, 50]) b.rect(x, 11, 1, 7, TILE.SIDEWALK).reserve(x, 11, 1, 7);
  b.rect(4, 11, 4, 4, TILE.CONCRETE).reserve(4, 11, 4, 4);
  b.addObject('vehicle', 'moto_apoio', 5, 12, 2, 2, { vehicleId: 'moto_apoio' });
  b.rect(11, 11, 5, 4, TILE.CONCRETE).reserve(11, 11, 5, 4);
  b.addObject('vehicle', 'van_tecnica', 12, 12, 2, 3, { vehicleId: 'van_tecnica' });
  // Edifícios (sul)
  b.building('supervisao', 'Sala de Supervisão', 5, 24, 8, 6, { roof: '#B03A2E', action: 'supervisao' });
  b.rect(14, 25, 5, 5, TILE.CONCRETE).reserve(14, 25, 5, 5);
  b.rect(19, 26, 8, 3, TILE.CONCRETE).reserve(19, 26, 8, 3);
  b.addObject('vehicle', 'cesto', 15, 26, 2, 3, { vehicleId: 'cesto' });
  b.building('garagem', 'Garagem', 33, 23, 11, 6, { roof: '#5B6770', wall: '#c9c4ba', action: 'garagem' });
  b.building('almox', 'Almoxarifado', 46, 23, 8, 6, { roof: '#E0A800', action: 'almox' });
  b.rect(29, 32, 2, 3, TILE.CONCRETE).reserve(29, 32, 2, 3);
  b.rect(30, 31, 16, 6, TILE.CONCRETE).reserve(30, 31, 16, 6);
  b.addObject('vehicle', 'caminhonete', 31, 32, 2, 3, { vehicleId: 'caminhonete' });
  b.addObject('vehicle', 'supervisao', 35, 32, 2, 3, { vehicleId: 'supervisao' });
  b.addObject('vehicle', 'fiscalizacao', 39, 32, 2, 3, { vehicleId: 'fiscalizacao' });
  b.addObject('vehicle', 'caminhonete_4x4', 43, 32, 2, 3, { vehicleId: 'caminhonete_4x4' });
  b.addObject('interact', 'bancada_almox', 51, 30, 2, 1, { label: 'Bancada de conferência', sprite: 'bancada', action: 'conferencia' });
  for (const x of [9, 50]) b.rect(x, 22, 1, 2, TILE.SIDEWALK);
  b.rect(9, 31, 1, 2, TILE.SIDEWALK);
  // Postes de instrução na Vila (para inspeção e manutenção prática logo no início)
  b.reserve(16, 15, 1, 2).addObject('pole', 'poste', 16, 16, 1, 1, {
    line: 'treino', kind: 'normal', poleCode: 'VL-01', structureCode: 'N1',
    voltage: 'MT 13,8 kV (Treino)', circuit: 'Treino Vila', poleSpec: 'DT 11m / 300 daN',
    defectId: 'isolador_trincado',
    notes: 'Poste didático em frente ao Centro/Praça para praticar inspeção e manutenção.',
  });
  b.reserve(35, 15, 1, 2).addObject('pole', 'poste', 35, 16, 1, 1, {
    line: 'treino', kind: 'normal', poleCode: 'VL-02', structureCode: 'U1',
    voltage: 'MT 13,8 kV (Mono Topo)', circuit: 'Treino Rural U1', poleSpec: 'DT 11m / 300 daN',
    defectId: 'alca_frouxa_rural',
    notes: 'Estrutura monofásica sem cruzeta (pino direto no topo).',
  });
  b.reserve(44, 15, 1, 2).addObject('pole', 'poste', 44, 16, 1, 1, {
    line: 'treino', kind: 'trafo', poleCode: 'VL-03', structureCode: 'ET',
    voltage: 'MT 13,8 kV → 220/127 V', circuit: 'Alimentador Base', poleSpec: 'DT 11m / 600 daN',
    notes: 'Estação transformadora didática da Vila Energia.',
  });
  // Entrada
  b.addObject('spawn', 'default', 5, 19);
  b.addObject('spawn', 'leste', 52, 19);
  b.addObject('spawn', 'sul', 27, 36);
  b.addObject('decor', 'placa_entrada', 3, 16, 2, 1, { sprite: 'placa', label: 'ENERGIA WORLD — Ponto de Entrada' });
  b.addObject('poi', 'entrada', 2, 17, 5, 5, { label: 'Ponto de Entrada' });
  b.addObject('portal', 'rede', 55, 18, 1, 4, { to: 'rede', spawn: 'oeste', label: 'Rede de Distribuição →' });
  b.addObject('portal', 'campo', 26, 39, 4, 1, { to: 'campo', spawn: 'norte', label: 'Campo Operacional ↓' });
  lampsAlongRow(b, 17, 6, 54, 8);
  b.scatter(TILE.TREE, 45).scatter(TILE.HEDGE, 12).scatter(TILE.ROCK, 6);
  return b.toTiled('Vila Energia', { regiao: 'vila' });
}

function buildRede(): TiledMap {
  const b = new MapBuilder(W, H, 202);
  b.scatterGround(TILE.GRASS_DARK, 300).scatterGround(TILE.FLOWERS, 40);
  b.borderTrees([{ side: 'w', from: 18, to: 21 }, { side: 'e', from: 18, to: 21 }]);
  b.roadH(19, 0, 55);
  // Linha tronco variando estruturas reais da NBR 15688 / Equatorial (N1, N2, N3, N4, B1, M1, CE1, ET)
  const trunkConfigs: { x: number; code: string; kind: 'normal' | 'trafo'; line: string; voltage: string; defect?: string; notes?: string }[] = [
    { x: 4, code: 'N3', kind: 'normal', line: 'tronco', voltage: 'MT 13,8 kV', notes: 'Chegada terminal com dupla cruzeta e 3 cadeias de ancoragem.' },
    { x: 10, code: 'N1', kind: 'normal', line: 'tronco', voltage: 'MT 13,8 kV', defect: 'isolador_trincado', notes: 'Tangente convencional simétrica com 3 isoladores de pino.' },
    { x: 16, code: 'B1', kind: 'normal', line: 'tronco', voltage: 'MT 13,8 kV', notes: 'Beco: cruzeta totalmente deslocada para afastar fases das residências.' },
    { x: 22, code: 'M1', kind: 'normal', line: 'tronco', voltage: 'MT 13,8 kV', notes: 'Meio-Beco: deslocamento parcial intermediário entre N1 e B1.' },
    { x: 28, code: 'ET', kind: 'trafo', line: 'tronco', voltage: 'MT 13,8 kV → 220/127 V', defect: 'elo_fusivel_rompido', notes: 'Estação transformadora com chaves fusíveis Base C e para-raios.' },
    { x: 34, code: 'N2', kind: 'normal', line: 'tronco', voltage: 'MT 13,8 kV', notes: 'Dupla cruzeta de passagem com 6 isoladores de pino (ângulo leve).' },
    { x: 40, code: 'N4', kind: 'normal', line: 'tronco', voltage: 'MT 13,8 kV', defect: 'conector_ponto_quente', notes: 'Ancoragem dupla com 6 cadeias opostas e jumpers inferiores.' },
    { x: 46, code: 'CE1', kind: 'normal', line: 'tronco', voltage: 'MT Compacta 13,8 kV', defect: 'espacador_deslocado', notes: 'Rede aérea compacta protegida com cabo mensageiro e espaçadores.' },
    { x: 52, code: 'CE3', kind: 'normal', line: 'tronco', voltage: 'MT Compacta 13,8 kV', notes: 'Fim de linha compacto antes da saída para Subestação.' },
  ];
  trunkConfigs.forEach((cfg, idx) => {
    b.reserve(cfg.x, 15, 1, 2);
    b.addObject('pole', 'poste', cfg.x, 16, 1, 1, {
      line: cfg.line,
      kind: cfg.kind,
      poleCode: `MT-${String(idx + 1).padStart(2, '0')}`,
      structureCode: cfg.code,
      voltage: cfg.voltage,
      circuit: 'AL-01 Tronco Principal',
      poleSpec: cfg.kind === 'trafo' || cfg.code.endsWith('3') || cfg.code.endsWith('4') ? 'DT 11m / 600 daN' : 'DT 11m / 300 daN',
      ...(cfg.defect ? { defectId: cfg.defect } : {}),
      ...(cfg.notes ? { notes: cfg.notes } : {}),
    });
  });
  // Estrutura demonstrativa inspecionável
  b.reserve(26, 11, 5, 6);
  b.addObject('structure', 'estrutura-demo-a', 27, 12, 3, 4, { label: 'Estrutura Demonstrativa A', structureId: 'estrutura-demo-a' });
  b.addObject('poi', 'estrutura_a', 24, 11, 9, 7, { label: 'Estrutura A' });
  // Ramal para residências (Baixa Tensão Multiplexada SI1 / SI3)
  [24, 29, 34].forEach((y, i) => {
    const code = y === 34 ? 'SI3' : 'SI1';
    b.reserve(20, y, 1, 1);
    b.addObject('pole', 'poste', 20, y, 1, 1, {
      line: 'ramal',
      kind: 'normal',
      poleCode: `BT-0${i + 1}`,
      structureCode: code,
      voltage: 'BT 220/127 V',
      circuit: 'Circuito BT-02 Residencial',
      poleSpec: 'DT 9m / 150 daN',
      ...(y === 34 ? { defectId: 'neutro_bt_terminal' } : {}),
      notes: code === 'SI3' ? 'Fim de linha secundária multiplexada com aterramento do neutro.' : 'Passagem BT multiplexada em pinça no neutro mensageiro.',
    });
  });
  b.path([[21, 22], [21, 36]], TILE.SIDEWALK, 1);
  const houses: [number, number, string][] = [[24, 24, '#9c4a3a'], [31, 24, '#3a6e9c'], [38, 24, '#6e8f3a'], [24, 31, '#9c7a3a'], [31, 31, '#7a3a9c'], [38, 31, '#3a9c8a']];
  houses.forEach(([x, y, roof], i) => {
    b.building(`casa${i + 1}`, `Residência ${i + 1}`, x, y, 5, 4, { roof, poi: false });
    b.addObject('decor', 'ramal', x, y, 1, 1, { sprite: 'ramal', fromX: 20, fromY: i < 3 ? 24 : 29 });
  });
  b.addObject('interact', 'placa_config', 10, 13, 1, 1, { label: 'Configurações de rede', sprite: 'placa', action: 'info', info: 'Neste trecho, as estruturas são ilustrativas. As configurações reais (convencional, compacta, isolada etc.) seguem os padrões da concessionária e o projeto aprovado. Consulte a Biblioteca: "Visão geral de uma rede de distribuição".', doc: 'doc-rede-visao-geral' });
  b.rect(9, 23, 10, 5, TILE.GRAVEL).reserve(9, 23, 10, 5);
  b.addObject('vehicle', 'caminhonete_4x4', 10, 24, 2, 3, { vehicleId: 'caminhonete_4x4' });
  b.addObject('vehicle', 'cesto', 15, 24, 2, 3, { vehicleId: 'cesto' });
  b.addObject('spawn', 'oeste', 3, 19);
  b.addObject('spawn', 'leste', 52, 19);
  b.addObject('portal', 'vila', 0, 18, 1, 4, { to: 'vila', spawn: 'leste', label: '← Vila Energia' });
  b.addObject('portal', 'subestacao', 55, 18, 1, 4, { to: 'subestacao', spawn: 'oeste', label: 'Subestação →' });
  lampsAlongRow(b, 22, 8, 52, 10);
  b.scatter(TILE.TREE, 60).scatter(TILE.PINE, 20).scatter(TILE.ROCK, 10);
  return b.toTiled('Rede de Distribuição', { regiao: 'rede' });
}

function buildCampo(): TiledMap {
  const b = new MapBuilder(W, H, 303, TILE.GRASS_DARK);
  b.scatterGround(TILE.GRASS, 400, TILE.GRASS_DARK).scatterGround(TILE.DIRT, 60, TILE.GRASS_DARK);
  b.borderTrees([{ side: 'n', from: 26, to: 29 }, { side: 'e', from: 18, to: 21 }], TILE.PINE);
  b.roadV(27, 0, 18);
  b.roadH(19, 25, 55);
  b.path([[28, 21], [28, 33], [12, 33], [12, 24]], TILE.DIRT, 2);
  b.path([[10, 22], [10, 14]], TILE.DIRT, 2);
  // Pátio de veículos
  b.rect(31, 4, 21, 12, TILE.GRAVEL).reserve(31, 4, 21, 12);
  b.addObject('vehicle', 'linha_viva', 34, 6, 2, 3, { vehicleId: 'linha_viva' });
  b.addObject('vehicle', 'linha_morta', 38, 6, 2, 3, { vehicleId: 'linha_morta' });
  b.addObject('vehicle', 'cesto', 42, 6, 2, 3, { vehicleId: 'cesto' });
  b.addObject('vehicle', 'guindauto', 46, 6, 2, 3, { vehicleId: 'guindauto' });
  b.addObject('vehicle', 'caminhao_munck', 34, 11, 2, 3, { vehicleId: 'caminhao_munck' });
  b.addObject('vehicle', 'caminhonete_4x4', 40, 11, 2, 3, { vehicleId: 'caminhonete_4x4' });
  b.addObject('vehicle', 'moto_apoio', 46, 11, 2, 2, { vehicleId: 'moto_apoio' });
  b.addObject('interact', 'veh_lv', 34, 9, 2, 1, { label: 'Caminhão de Linha Viva', sprite: 'none', action: 'veiculo_info', info: 'Caminhão de Linha Viva (ilustrativo). Equipamentos específicos de trabalho em rede energizada só são utilizados por equipes qualificadas e autorizadas.' });
  // Ocorrência simulada (Ramal Monofásico Rural U1 / U3)
  b.reserve(6, 6, 10, 8);
  b.addObject('pole', 'poste', 7, 8, 1, 1, {
    line: 'ocorrencia', kind: 'normal', poleCode: 'RM-01', structureCode: 'U1',
    voltage: 'MT 13,8 kV (Mono Topo)', circuit: 'RM-01 Rural Oeste', poleSpec: 'DT 10m / 300 daN',
    defectId: 'alca_frouxa_rural', notes: 'Ramal monofásico sem cruzeta com pino de topo.',
  });
  b.addObject('pole', 'poste', 14, 8, 1, 1, {
    line: 'ocorrencia', kind: 'normal', poleCode: 'RM-02', structureCode: 'U3',
    voltage: 'MT 13,8 kV (Mono Terminal)', circuit: 'RM-01 Rural Oeste', poleSpec: 'DT 10m / 300 daN',
    notes: 'Terminal monofásico no topo com cadeia polimérica.',
  });
  b.addObject('decor', 'cabo_caido', 9, 10, 4, 2, { sprite: 'cabo_caido' });
  b.addObject('poi', 'ocorrencia', 5, 6, 11, 9, { label: 'Ocorrência após temporal' });
  // Estrutura 12 (fim da estrada leste)
  b.reserve(49, 13, 5, 5);
  b.addObject('pole', 'poste', 51, 15, 1, 1, {
    line: 'e12', kind: 'trafo', poleCode: 'CP-12', structureCode: 'ET',
    voltage: 'MT 13,8 kV → 380/220 V', circuit: 'AL-02 Rural Leste', poleSpec: 'DT 12m / 600 daN',
    defectId: 'aterramento_rompido', notes: 'Posto transformador de campo (Estrutura 12) com aterramento a verificar.',
  });
  b.addObject('poi', 'estrutura12', 47, 12, 7, 6, { label: 'Estrutura 12' });
  // Poste danificado
  b.reserve(13, 26, 3, 3);
  b.addObject('decor', 'poste_danificado', 14, 27, 1, 1, { sprite: 'poste_inclinado' });
  b.addObject('poi', 'poste_danificado', 10, 24, 8, 7, { label: 'Poste danificado' });
  // Equipes de trabalho (decor animado)
  b.addObject('decor', 'equipe', 20, 30, 1, 1, { sprite: 'trabalhador', label: 'Equipe de manutenção (ilustrativa)' });
  b.addObject('decor', 'equipe', 22, 29, 1, 1, { sprite: 'trabalhador', label: 'Equipe de manutenção (ilustrativa)' });
  b.addObject('decor', 'cones', 18, 28, 1, 1, { sprite: 'cone' });
  for (const [x, y] of [[17, 29], [19, 27], [24, 31]]) b.setObstacle(x, y, TILE.CONE);
  b.addObject('spawn', 'norte', 27, 3);
  b.addObject('spawn', 'leste', 52, 20);
  b.addObject('portal', 'vila', 26, 0, 4, 1, { to: 'vila', spawn: 'sul', label: '↑ Vila Energia' });
  b.addObject('portal', 'cidade', 55, 18, 1, 4, { to: 'cidade', spawn: 'oeste', label: 'Cidade em Expansão →' });
  b.scatter(TILE.PINE, 70).scatter(TILE.TREE, 30).scatter(TILE.ROCK, 18);
  return b.toTiled('Campo Operacional', { regiao: 'campo', clima: 'chuva' });
}

function buildSubestacao(): TiledMap {
  const b = new MapBuilder(W, H, 404);
  b.scatterGround(TILE.GRASS_DARK, 200);
  b.borderTrees([{ side: 'w', from: 18, to: 21 }]);
  b.roadH(19, 0, 15, false);
  b.rect(16, 6, 34, 28, TILE.GRAVEL).reserve(15, 5, 36, 30);
  b.fenceRect(15, 5, 36, 30, { side: 'w', at: 18, size: 4 });
  b.rect(16, 19, 12, 2, TILE.CONCRETE);
  b.building('casa_comando', 'Casa de Comando', 18, 7, 7, 5, { roof: '#4a5560', wall: '#bfc5c9', action: 'painel', poi: false });
  b.addObject('interact', 'painel_se', 20, 13, 2, 1, { label: 'Painel de comando (demonstrativo)', sprite: 'painel', action: 'painel' });
  b.addObject('interact', 'diagrama_se', 25, 16, 2, 1, { label: 'Diagrama unifilar (fictício)', sprite: 'quadro', action: 'diagrama' });
  b.addObject('decor', 'trafo_forca', 32, 8, 4, 4, { sprite: 'trafo_forca', label: 'Transformador de força (ilustrativo)', solid: true });
  b.addObject('decor', 'trafo_forca', 32, 24, 4, 4, { sprite: 'trafo_forca', label: 'Transformador de força (ilustrativo)', solid: true });
  for (const y of [9, 13, 23, 27]) b.addObject('decor', 'disjuntor', 40, y, 2, 2, { sprite: 'disjuntor', label: 'Disjuntor (ilustrativo)', solid: true });
  for (const y of [9, 13, 23, 27]) b.addObject('decor', 'seccionadora', 45, y, 2, 2, { sprite: 'seccionadora', label: 'Chave seccionadora (ilustrativa)', solid: true });
  b.addObject('decor', 'barramento', 31, 17, 17, 1, { sprite: 'barramento' });
  b.addObject('interact', 'info_protecao', 29, 20, 1, 1, { label: 'Sistemas de proteção', sprite: 'placa', action: 'info', info: 'Sistemas de proteção detectam condições anormais e comandam a abertura de disjuntores. Os ajustes reais são definidos em estudos de proteção — o conteúdo aqui é conceitual e fictício.', doc: 'doc-diagrama-unifilar' });
  b.addObject('poi', 'subestacao', 16, 6, 34, 28, { label: 'Pátio da Subestação' });
  b.rect(5, 22, 9, 5, TILE.GRAVEL).reserve(5, 22, 9, 5);
  b.addObject('vehicle', 'van_tecnica', 6, 23, 2, 3, { vehicleId: 'van_tecnica' });
  b.addObject('vehicle', 'supervisao', 10, 23, 2, 3, { vehicleId: 'supervisao' });
  b.addObject('spawn', 'oeste', 3, 19);
  b.addObject('portal', 'rede', 0, 18, 1, 4, { to: 'rede', spawn: 'leste', label: '← Rede de Distribuição' });
  for (const [x, y] of [[17, 6], [17, 33], [49, 6], [49, 33], [17, 22]]) b.addObject('lamp', 'refletor', x, y);
  b.scatter(TILE.TREE, 40).scatter(TILE.ROCK, 10);
  return b.toTiled('Subestação', { regiao: 'subestacao' });
}

function buildCidade(): TiledMap {
  const b = new MapBuilder(W, H, 505);
  b.borderTrees([{ side: 'w', from: 18, to: 21 }]);
  b.rect(2, 2, 52, 36, TILE.CONCRETE);
  b.roadH(19, 0, 53);
  b.roadV(14, 2, 18);
  b.roadV(42, 2, 18);
  b.roadV(42, 22, 37);
  const blocks: [number, number, number, number, string, string][] = [
    [3, 4, 9, 6, '#8a3b2e', 'Mercado'], [3, 11, 9, 5, '#2e5a8a', 'Escritórios'], [18, 3, 10, 6, '#5a8a2e', 'Escola'],
    [30, 3, 9, 6, '#8a6d2e', 'Prédio residencial'], [18, 11, 8, 5, '#6d2e8a', 'Clínica'], [46, 4, 7, 6, '#2e8a7a', 'Hotel'],
    [46, 23, 7, 6, '#8a2e5a', 'Loja'], [46, 31, 7, 5, '#4a4a4a', 'Galpão'], [3, 24, 9, 6, '#3a6e9c', 'Condomínio'],
  ];
  for (const [x, y, w, h, roof, label] of blocks) b.building(`predio_${label}`, label, x, y, w, h, { roof, poi: false });
  b.reserve(29, 11, 11, 5);
  b.addObject('vehicle', 'caminhao_munck', 30, 12, 2, 3, { vehicleId: 'caminhao_munck' });
  b.addObject('vehicle', 'moto_apoio', 36, 12, 2, 2, { vehicleId: 'moto_apoio' });
  // Obra
  b.rect(19, 24, 18, 12, TILE.SAND).reserve(18, 23, 20, 14);
  b.fenceRect(18, 23, 20, 14, { side: 'n', at: 26, size: 4 });
  b.addObject('interact', 'prancha_projeto', 21, 26, 2, 1, { label: 'Prancha do projeto PRJ-DEMO-003', sprite: 'prancha', action: 'projeto' });
  b.addObject('vehicle', 'trator_obra', 29, 25, 2, 3, { vehicleId: 'trator_obra' });
  for (const x of [24, 28, 32, 35]) b.addObject('decor', 'base_poste', x, x === 32 ? 31 : 29, 1, 1, { sprite: 'base_poste', label: 'Base de poste (obra)' });
  b.addObject('pole', 'poste', 24, 33, 1, 1, {
    line: 'nova', kind: 'normal', poleCode: 'CD-01', structureCode: 'CE1',
    voltage: 'MT Compacta 13,8 kV', circuit: 'AL-04 Expansão', poleSpec: 'DT 11m / 300 daN',
    defectId: 'espacador_deslocado', notes: 'Nova rede compacta protegida em expansão urbana.',
  });
  b.addObject('pole', 'poste', 28, 33, 1, 1, {
    line: 'nova', kind: 'normal', poleCode: 'CD-02', structureCode: 'ESTAI',
    voltage: 'MT 13,8 kV + Estai', circuit: 'AL-04 Expansão', poleSpec: 'DT 11m / 600 daN',
    notes: 'Ponto terminal estaiado equilibrando o fim do novo lance urbano.',
  });
  b.addObject('decor', 'betoneira', 33, 33, 2, 2, { sprite: 'betoneira', solid: true });
  for (const [x, y] of [[20, 34], [36, 25], [36, 34]]) b.setObstacle(x, y, TILE.CRATE);
  b.addObject('poi', 'obra', 18, 22, 20, 15, { label: 'Obra da nova rede' });
  b.addObject('spawn', 'oeste', 3, 20);
  b.addObject('portal', 'campo', 0, 18, 1, 4, { to: 'campo', spawn: 'leste', label: '← Campo Operacional' });
  lampsAlongRow(b, 17, 4, 52, 7);
  for (let x = 4; x < 52; x += 5) if (!b.isReserved(x, 22)) b.setObstacle(x, 22, TILE.TREE);
  return b.toTiled('Cidade em Expansão', { regiao: 'cidade' });
}

let cache: Record<RegionId, TiledMap> | null = null;

export function buildAllMaps(): Record<RegionId, TiledMap> {
  if (!cache) cache = { vila: buildVila(), rede: buildRede(), campo: buildCampo(), subestacao: buildSubestacao(), cidade: buildCidade() };
  return cache;
}

export function getRegionMeta(id: RegionId): RegionMeta {
  return REGIONS.find((r) => r.id === id)!;
}

/** Retorna as zonas POI de uma região (para validação server-side de ações "visit"). */
export function getPois(id: RegionId) {
  const map = buildAllMaps()[id];
  const og = map.layers.find((l) => l.type === 'objectgroup');
  return og && og.type === 'objectgroup' ? og.objects.filter((o) => o.type === 'poi') : [];
}
