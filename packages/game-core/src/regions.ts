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
  { id: 'vila', name: 'Vila Energia', subtitle: 'Região 1 — Base Operacional & Arena de Torneios', ambient: 'dia', musicMood: 'vila', minimapColor: '#5fa35a' },
  { id: 'rede', name: 'Rede de Distribuição', subtitle: 'Região 2 — Alimentadores, estruturas e equipamentos MT/BT', ambient: 'dia', musicMood: 'rede', minimapColor: '#4d8f55' },
  { id: 'campo', name: 'Campo Operacional', subtitle: 'Região 3 — Zona rural, ocorrências e frota pesada', ambient: 'chuva', musicMood: 'campo', minimapColor: '#3e7a4a' },
  { id: 'subestacao', name: 'Subestação', subtitle: 'Região 4 — Proteção, manobra e saídas de alimentadores', ambient: 'industrial', musicMood: 'subestacao', minimapColor: '#6b6f6a' },
  { id: 'cidade', name: 'Cidade em Expansão', subtitle: 'Região 5 — Expansão urbana e novas redes', ambient: 'cidade', musicMood: 'cidade', minimapColor: '#7d8a7a' },
];

/** Mapas 8× maiores em área (56×40 = 2.240 tiles → 160×112 = 17.920 tiles). */
export const REGION_WIDTH_TILES = 160;
export const REGION_HEIGHT_TILES = 112;
const W = REGION_WIDTH_TILES;
const H = REGION_HEIGHT_TILES;

interface PolePlacement {
  x: number;
  y?: number;
  code: string;
  poleCode: string;
  kind?: 'normal' | 'trafo';
  line: string;
  voltage: string;
  circuit: string;
  poleSpec?: string;
  defect?: string;
  notes: string;
}

function addDetailedPole(b: MapBuilder, cfg: PolePlacement, defaultY = 16) {
  const py = cfg.y ?? defaultY;
  const code = cfg.code;
  const kind = cfg.kind ?? (code === 'ET' ? 'trafo' : 'normal');
  const heavy = kind === 'trafo' || code === 'ESTAI' || code.endsWith('3') || code.endsWith('4');
  const poleSpec = cfg.poleSpec ?? (code.startsWith('SI') ? 'DT 9m / 150 daN' : heavy ? 'DT 11m / 600 daN' : 'DT 11m / 300 daN');
  b.reserve(cfg.x, py - 1, 1, 2);
  b.addObject('pole', 'poste', cfg.x, py, 1, 1, {
    line: cfg.line,
    kind,
    poleCode: cfg.poleCode,
    structureCode: code,
    voltage: cfg.voltage,
    circuit: cfg.circuit,
    poleSpec,
    ...(cfg.defect ? { defectId: cfg.defect } : {}),
    notes: cfg.notes,
  });
}

function lampsAlongRow(b: MapBuilder, y: number, x0: number, x1: number, step = 12) {
  for (let x = x0; x <= x1; x += step) b.addObject('lamp', 'poste_iluminacao', x, y);
}

function buildVila(): TiledMap {
  const b = new MapBuilder(W, H, 101);
  b.scatterGround(TILE.GRASS_DARK, 1250).scatterGround(TILE.FLOWERS, 240);
  b.borderTrees([{ side: 'e', from: 18, to: 21 }, { side: 's', from: 26, to: 29 }]);

  // Eixo principal Leste-Oeste até a saída para Rede (x=159) e Norte-Sul até o Campo (y=111)
  b.roadH(19, 2, W - 1);
  b.roadV(27, 21, H - 1);

  // Malha viária ampliada (circuito viário e pista da Arena de Torneios)
  b.roadH(58, 12, 146);
  b.roadH(92, 27, 146);
  b.roadV(86, 19, 94);
  b.roadV(138, 19, 94);

  // Praça central clássica com chafariz e Central de Missões
  b.rect(20, 9, 16, 8, TILE.PLAZA).reserve(20, 9, 16, 9);
  b.rect(26, 11, 4, 3, TILE.WATER);
  for (let x = 26; x < 30; x++) for (let y = 11; y < 14; y++) b.setObstacle(x, y, TILE.WATER_BLOCK);
  b.rect(27, 14, 2, 4, TILE.SIDEWALK);
  b.addObject('interact', 'central_missoes', 22, 13, 2, 2, { label: 'Central de Missões', sprite: 'quadro_missoes', action: 'missoes' });
  b.addObject('poi', 'central_missoes', 20, 12, 6, 5, { label: 'Central de Missões' });

  // Edifícios do distrito Noroeste (coordenadas clássicas preservadas)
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

  // Edifícios sul clássicos + conector da baia do caminhão Cesto até a avenida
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

  // Arena de Mini-Torneios Multiplayer (Setor Leste da Vila)
  b.rect(74, 4, 24, 14, TILE.PLAZA).reserve(74, 4, 24, 14);
  b.building('arena_torneios', 'Arena de Torneios', 81, 4, 10, 6, { roof: '#D9821F', wall: '#efe2c7', action: 'torneio', poi: false });
  b.addObject('interact', 'totem_torneio', 85, 13, 2, 2, { label: 'Arena de Mini-Torneios (12h–14h · 19h–21h)', sprite: 'quadro_missoes', action: 'torneio' });
  b.addObject('poi', 'arena_torneios', 74, 4, 24, 14, { label: 'Arena de Torneios' });
  b.rect(86, 17, 2, 2, TILE.SIDEWALK).reserve(86, 17, 2, 2);

  // Segundo pátio de frota e pista de treino operacional (Centro-Sul)
  b.rect(64, 64, 34, 12, TILE.CONCRETE).reserve(64, 64, 34, 12);
  b.rect(85, 60, 4, 4, TILE.CONCRETE).reserve(85, 60, 4, 4);
  b.addObject('vehicle', 'caminhao_munck', 68, 66, 2, 3, { vehicleId: 'caminhao_munck' });
  b.addObject('vehicle', 'linha_viva', 74, 66, 2, 3, { vehicleId: 'linha_viva' });
  b.addObject('vehicle', 'guindauto', 80, 66, 2, 3, { vehicleId: 'guindauto' });
  b.addObject('vehicle', 'caminhonete', 92, 66, 2, 3, { vehicleId: 'caminhonete' });
  b.addObject('poi', 'patio_sul_vila', 64, 64, 34, 12, { label: 'Pátio Sul & Pista de Treinamento' });

  // Parque de Treinamento de Estruturas na Vila (14 postes reais inspecionáveis)
  const vilaPoles: PolePlacement[] = [
    { x: 16, y: 16, poleCode: 'VL-01', code: 'N1', line: 'treino_vila', voltage: 'MT 13,8 kV', circuit: 'AL-00 Treino Vila', defect: 'isolador_trincado', notes: 'Poste tangente simétrico com 3 isoladores de pino (prática de troca).' },
    { x: 35, y: 16, poleCode: 'VL-02', code: 'U1', line: 'treino_vila', voltage: 'MT 13,8 kV (Mono Topo)', circuit: 'AL-00 Treino Rural', defect: 'alca_frouxa_rural', notes: 'Estrutura monofásica sem cruzeta com pino direto no topo.' },
    { x: 44, y: 16, poleCode: 'VL-03', code: 'ET', kind: 'trafo', line: 'treino_vila', voltage: 'MT 13,8 kV → 220/127 V', circuit: 'Alimentador Base', notes: 'Estação transformadora didática da Vila Energia.' },
    { x: 64, y: 16, poleCode: 'VL-04', code: 'N2', line: 'treino_vila', voltage: 'MT 13,8 kV', circuit: 'AL-00 Treino Vila', notes: 'Passagem com dupla cruzeta e 6 isoladores de pino.' },
    { x: 102, y: 16, poleCode: 'VL-05', code: 'CE1', line: 'treino_vila', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-00 Compacta', notes: 'Tangente protegida com braço C e espaçador losangular.' },
    { x: 114, y: 16, poleCode: 'VL-06', code: 'CE2', line: 'treino_vila', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-00 Compacta', defect: 'espacador_deslocado', notes: 'Ângulo médio compacto com duplo espaçador protegido.' },
    { x: 126, y: 16, poleCode: 'VL-07', code: 'CE4', line: 'treino_vila', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-00 Compacta', notes: 'Ancoragem dupla em rede compacta protegida.' },
    { x: 146, y: 16, poleCode: 'VL-08', code: 'N3', line: 'treino_vila', voltage: 'MT 13,8 kV', circuit: 'AL-00 Tronco Leste', notes: 'Fim de linha / transição antes do portal da Rede de Distribuição.' },
    { x: 42, y: 55, poleCode: 'VL-09', code: 'B1', line: 'sul_vila', voltage: 'MT 13,8 kV (Beco)', circuit: 'AL-00 Circuito Sul', notes: 'Cruzeta totalmente deslocada afastando fases das edificações.' },
    { x: 60, y: 55, poleCode: 'VL-10', code: 'M1', line: 'sul_vila', voltage: 'MT 13,8 kV (Meio-Beco)', circuit: 'AL-00 Circuito Sul', notes: 'Deslocamento intermediário em corredor viário estreito.' },
    { x: 98, y: 55, poleCode: 'VL-11', code: 'U2', line: 'sul_vila', voltage: 'MT 13,8 kV (Mono)', circuit: 'AL-00 Ramal Treino', notes: 'Ângulo leve monofásico rural em topo de poste.' },
    { x: 116, y: 55, poleCode: 'VL-12', code: 'U3', line: 'sul_vila', voltage: 'MT 13,8 kV (Mono)', circuit: 'AL-00 Ramal Treino', notes: 'Fim de linha monofásico no topo com cadeia polimérica.' },
    { x: 74, y: 89, poleCode: 'VL-13', code: 'SI1', line: 'bt_vila', voltage: 'BT 220/127 V', circuit: 'BT-01 Pátio Sul', notes: 'Passagem secundária multiplexada para iluminação do pátio.' },
    { x: 108, y: 89, poleCode: 'VL-14', code: 'ESTAI', line: 'sul_vila', voltage: 'MT 13,8 kV + Estai', circuit: 'AL-00 Circuito Sul', notes: 'Estai de âncora com isolador castanha e protetor amarelo.' },
  ];
  vilaPoles.forEach((p) => addDetailedPole(b, p));

  // Entrada, Spawns e Portais nas novas bordas (W=160, H=112)
  b.addObject('spawn', 'default', 5, 19);
  b.addObject('spawn', 'leste', W - 4, 19);
  b.addObject('spawn', 'sul', 27, H - 5);
  b.addObject('decor', 'placa_entrada', 3, 16, 2, 1, { sprite: 'placa', label: 'ENERGIA WORLD — Ponto de Entrada' });
  b.addObject('poi', 'entrada', 2, 17, 5, 5, { label: 'Ponto de Entrada' });
  b.addObject('portal', 'rede', W - 1, 18, 1, 4, { to: 'rede', spawn: 'oeste', label: 'Rede de Distribuição →' });
  b.addObject('portal', 'campo', 26, H - 1, 4, 1, { to: 'campo', spawn: 'norte', label: 'Campo Operacional ↓' });
  lampsAlongRow(b, 17, 6, W - 4, 12);
  lampsAlongRow(b, 56, 14, 144, 14);
  lampsAlongRow(b, 90, 30, 144, 14);
  b.scatter(TILE.TREE, 150).scatter(TILE.HEDGE, 30).scatter(TILE.ROCK, 16);
  return b.toTiled('Vila Energia', { regiao: 'vila' });
}

function buildRede(): TiledMap {
  const b = new MapBuilder(W, H, 202);
  b.scatterGround(TILE.GRASS_DARK, 1200).scatterGround(TILE.FLOWERS, 160);
  b.borderTrees([{ side: 'w', from: 18, to: 21 }, { side: 'e', from: 18, to: 21 }]);

  // Avenida tronco principal de ponta a ponta + anéis laterais
  b.roadH(19, 0, W - 1);
  b.roadH(56, 18, 146);
  b.roadH(92, 62, 146);
  b.roadV(62, 19, 94);
  b.roadV(114, 19, 94);

  // Alimentador principal MT-01..MT-24 cobrindo TODAS as estruturas reais da NBR 15688 / Equatorial
  const trunkConfigs: PolePlacement[] = [
    { x: 4, poleCode: 'MT-01', code: 'N3', line: 'tronco', voltage: 'MT 13,8 kV', circuit: 'AL-01 Tronco Principal', notes: 'Chegada terminal com dupla cruzeta e 3 cadeias de ancoragem.' },
    { x: 10, poleCode: 'MT-02', code: 'N1', line: 'tronco', voltage: 'MT 13,8 kV', circuit: 'AL-01 Tronco Principal', defect: 'isolador_trincado', notes: 'Tangente convencional simétrica com 3 isoladores de pino.' },
    { x: 16, poleCode: 'MT-03', code: 'B1', line: 'tronco', voltage: 'MT 13,8 kV', circuit: 'AL-01 Tronco Principal', notes: 'Beco: cruzeta totalmente deslocada para afastar fases das residências.' },
    { x: 22, poleCode: 'MT-04', code: 'M1', line: 'tronco', voltage: 'MT 13,8 kV', circuit: 'AL-01 Tronco Principal', notes: 'Meio-Beco: deslocamento parcial intermediário entre N1 e B1.' },
    { x: 28, poleCode: 'MT-05', code: 'ET', kind: 'trafo', line: 'tronco', voltage: 'MT 13,8 kV → 220/127 V', circuit: 'AL-01 Tronco Principal', defect: 'elo_fusivel_rompido', notes: 'Estação transformadora com chaves fusíveis Base C e para-raios.' },
    { x: 34, poleCode: 'MT-06', code: 'N2', line: 'tronco', voltage: 'MT 13,8 kV', circuit: 'AL-01 Tronco Principal', notes: 'Dupla cruzeta de passagem com 6 isoladores de pino (ângulo leve).' },
    { x: 40, poleCode: 'MT-07', code: 'N4', line: 'tronco', voltage: 'MT 13,8 kV', circuit: 'AL-01 Tronco Principal', defect: 'conector_ponto_quente', notes: 'Ancoragem dupla com 6 cadeias opostas e jumpers inferiores.' },
    { x: 46, poleCode: 'MT-08', code: 'CE1', line: 'tronco', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-01 Compacta', defect: 'espacador_deslocado', notes: 'Rede aérea compacta protegida com cabo mensageiro e espaçadores.' },
    { x: 52, poleCode: 'MT-09', code: 'CE3', line: 'tronco', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-01 Compacta', notes: 'Fim de linha compacto com terminação protegida.' },
    { x: 68, poleCode: 'MT-10', code: 'B2', line: 'tronco', voltage: 'MT 13,8 kV (Beco)', circuit: 'AL-02 Urbano Leste', notes: 'Beco duplo com 6 isoladores de pino em ângulo leve.' },
    { x: 76, poleCode: 'MT-11', code: 'B3', line: 'tronco', voltage: 'MT 13,8 kV (Beco)', circuit: 'AL-02 Urbano Leste', notes: 'Fim de linha em Beco com 3 cadeias de ancoragem deslocadas.' },
    { x: 84, poleCode: 'MT-12', code: 'B4', line: 'tronco', voltage: 'MT 13,8 kV (Beco)', circuit: 'AL-02 Urbano Leste', defect: 'conector_ponto_quente', notes: 'Ancoragem dupla deslocada B4 com jumpers inferiores.' },
    { x: 92, poleCode: 'MT-13', code: 'M2', line: 'tronco', voltage: 'MT 13,8 kV (Meio-Beco)', circuit: 'AL-02 Urbano Leste', notes: 'Dupla cruzeta Meio-Beco de passagem angular.' },
    { x: 100, poleCode: 'MT-14', code: 'M3', line: 'tronco', voltage: 'MT 13,8 kV (Meio-Beco)', circuit: 'AL-02 Urbano Leste', notes: 'Fim de linha Meio-Beco com 3 cadeias.' },
    { x: 108, poleCode: 'MT-15', code: 'M4', line: 'tronco', voltage: 'MT 13,8 kV (Meio-Beco)', circuit: 'AL-02 Urbano Leste', notes: 'Ancoragem dupla Meio-Beco para seccionamento de tronco.' },
    { x: 122, poleCode: 'MT-16', code: 'CE2', line: 'tronco', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-03 Compacta Leste', notes: 'Duplo espaçador losangular para deflexão média.' },
    { x: 130, poleCode: 'MT-17', code: 'CE4', line: 'tronco', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-03 Compacta Leste', notes: 'Ancoragem dupla em rede compacta protegida.' },
    { x: 138, poleCode: 'MT-18', code: 'ET', kind: 'trafo', line: 'tronco', voltage: 'MT 13,8 kV → 380/220 V', circuit: 'AL-03 Industrial', defect: 'aterramento_rompido', notes: 'Posto transformador trifásico industrial 112,5 kVA.' },
    { x: 146, poleCode: 'MT-19', code: 'U4', line: 'tronco', voltage: 'MT 13,8 kV (Mono)', circuit: 'AL-03 Derivação Rural', notes: 'Ancoragem dupla monofásica de topo U4.' },
    { x: 154, poleCode: 'MT-20', code: 'N4', line: 'tronco', voltage: 'MT 13,8 kV', circuit: 'AL-01 Alimentador SE', notes: 'Estrutura de seccionamento antes da chegada na Subestação.' },
    { x: 70, y: 53, poleCode: 'MT-21', code: 'U1', line: 'derivacao_rede', voltage: 'MT 13,8 kV (Mono)', circuit: 'Ramal Sul-01', defect: 'alca_frouxa_rural', notes: 'Passagem monofásica sem cruzeta ao longo do ramal sul.' },
    { x: 84, y: 53, poleCode: 'MT-22', code: 'U2', line: 'derivacao_rede', voltage: 'MT 13,8 kV (Mono)', circuit: 'Ramal Sul-01', notes: 'Ângulo médio monofásico de topo com duplo isolador.' },
    { x: 98, y: 53, poleCode: 'MT-23', code: 'U3', line: 'derivacao_rede', voltage: 'MT 13,8 kV (Mono)', circuit: 'Ramal Sul-01', notes: 'Terminal monofásico de topo U3.' },
    { x: 126, y: 53, poleCode: 'MT-24', code: 'ESTAI', line: 'derivacao_rede', voltage: 'MT 13,8 kV + Estai', circuit: 'Ramal Sul-02', notes: 'Estai de âncora completo com isolador castanha e protetor amarelo.' },
  ];
  trunkConfigs.forEach((cfg) => addDetailedPole(b, cfg));

  // Estação Transformadora ET-01 em destaque (coordenada clássica preservada, modelo exato)
  b.reserve(26, 11, 5, 6);
  b.addObject('structure', 'estrutura-demo-a', 27, 12, 3, 4, { label: 'Estação Transformadora ET-01 (13,8 kV)', structureId: 'estrutura-demo-a' });
  b.addObject('poi', 'estrutura_a', 24, 11, 9, 7, { label: 'Estação ET-01' });

  // Ramais residenciais BT (SI1 / SI3) clássicos e novos bairros ao sul/leste
  [24, 29, 34].forEach((y, i) => {
    const code = y === 34 ? 'SI3' : 'SI1';
    addDetailedPole(b, {
      x: 20, y, poleCode: `BT-0${i + 1}`, code, kind: 'normal', line: 'ramal',
      voltage: 'BT 220/127 V', circuit: 'Circuito BT-02 Residencial',
      defect: y === 34 ? 'neutro_bt_terminal' : undefined,
      notes: code === 'SI3' ? 'Fim de linha secundária multiplexada com aterramento do neutro.' : 'Passagem BT multiplexada em pinça no neutro mensageiro.',
    });
  });
  [68, 76, 84, 122, 130, 138].forEach((x, idx) => {
    const code = idx % 3 === 2 ? 'SI3' : 'SI1';
    addDetailedPole(b, {
      x, y: 88, poleCode: `BT-${String(idx + 4).padStart(2, '0')}`, code, kind: 'normal', line: 'bt_leste',
      voltage: 'BT 220/127 V', circuit: 'Circuito BT-04 Expansão',
      defect: idx === 2 ? 'neutro_bt_terminal' : undefined,
      notes: code === 'SI3' ? 'Fim de linha secundário com capuz isolante e aterramento.' : 'Poste secundário multiplexado atendendo residências leste.',
    });
  });

  b.path([[21, 22], [21, 36]], TILE.SIDEWALK, 1);
  const houses: [number, number, string][] = [[24, 24, '#9c4a3a'], [31, 24, '#3a6e9c'], [38, 24, '#6e8f3a'], [24, 31, '#9c7a3a'], [31, 31, '#7a3a9c'], [38, 31, '#3a9c8a']];
  houses.forEach(([x, y, roof], i) => {
    b.building(`casa${i + 1}`, `Residência ${i + 1}`, x, y, 5, 4, { roof, poi: false });
    b.addObject('decor', 'ramal', x, y, 1, 1, { sprite: 'ramal', fromX: 20, fromY: i < 3 ? 24 : 29 });
  });

  b.addObject('interact', 'placa_config', 10, 13, 1, 1, { label: 'Configurações de rede', sprite: 'placa', action: 'info', info: 'Nesta região estão instaladas todas as famílias construtivas (N, B, M, U, CE, SI, ET e Estai). Consulte cada poste ou a Biblioteca.', doc: 'doc-rede-visao-geral' });
  b.rect(9, 23, 10, 5, TILE.GRAVEL).reserve(9, 23, 10, 5);
  b.addObject('vehicle', 'caminhonete_4x4', 10, 24, 2, 3, { vehicleId: 'caminhonete_4x4' });
  b.addObject('vehicle', 'cesto', 15, 24, 2, 3, { vehicleId: 'cesto' });

  // Segundo pátio de apoio operacional na Rede Leste
  b.rect(74, 62, 16, 8, TILE.GRAVEL).reserve(74, 62, 16, 8);
  b.addObject('vehicle', 'linha_viva', 76, 64, 2, 3, { vehicleId: 'linha_viva' });
  b.addObject('vehicle', 'caminhonete', 82, 64, 2, 3, { vehicleId: 'caminhonete' });
  b.addObject('vehicle', 'moto_apoio', 87, 64, 2, 2, { vehicleId: 'moto_apoio' });

  b.addObject('spawn', 'oeste', 3, 19);
  b.addObject('spawn', 'leste', W - 4, 19);
  b.addObject('portal', 'vila', 0, 18, 1, 4, { to: 'vila', spawn: 'leste', label: '← Vila Energia' });
  b.addObject('portal', 'subestacao', W - 1, 18, 1, 4, { to: 'subestacao', spawn: 'oeste', label: 'Subestação →' });
  lampsAlongRow(b, 22, 8, W - 8, 14);
  lampsAlongRow(b, 58, 22, 144, 16);
  b.scatter(TILE.TREE, 160).scatter(TILE.PINE, 60).scatter(TILE.ROCK, 24);
  return b.toTiled('Rede de Distribuição', { regiao: 'rede' });
}

function buildCampo(): TiledMap {
  const b = new MapBuilder(W, H, 303, TILE.GRASS_DARK);
  b.scatterGround(TILE.GRASS, 1600, TILE.GRASS_DARK).scatterGround(TILE.DIRT, 220, TILE.GRASS_DARK);
  b.borderTrees([{ side: 'n', from: 26, to: 29 }, { side: 'e', from: 18, to: 21 }], TILE.PINE);
  b.roadV(27, 0, 102);
  b.roadH(19, 25, W - 1);
  b.roadH(64, 18, 146);
  b.roadV(96, 19, 102);
  b.path([[28, 21], [28, 33], [12, 33], [12, 24]], TILE.DIRT, 2);
  b.path([[10, 22], [10, 14]], TILE.DIRT, 2);
  b.path([[98, 66], [136, 92], [44, 96]], TILE.DIRT, 3);

  // Pátio de veículos clássico
  b.rect(31, 4, 21, 12, TILE.GRAVEL).reserve(31, 4, 21, 12);
  b.addObject('vehicle', 'linha_viva', 34, 6, 2, 3, { vehicleId: 'linha_viva' });
  b.addObject('vehicle', 'linha_morta', 38, 6, 2, 3, { vehicleId: 'linha_morta' });
  b.addObject('vehicle', 'cesto', 42, 6, 2, 3, { vehicleId: 'cesto' });
  b.addObject('vehicle', 'guindauto', 46, 6, 2, 3, { vehicleId: 'guindauto' });
  b.addObject('vehicle', 'caminhao_munck', 34, 11, 2, 3, { vehicleId: 'caminhao_munck' });
  b.addObject('vehicle', 'caminhonete_4x4', 40, 11, 2, 3, { vehicleId: 'caminhonete_4x4' });
  b.addObject('vehicle', 'moto_apoio', 46, 11, 2, 2, { vehicleId: 'moto_apoio' });
  b.addObject('interact', 'veh_lv', 34, 9, 2, 1, { label: 'Caminhão de Linha Viva', sprite: 'none', action: 'veiculo_info', info: 'Caminhão de Linha Viva equipado com cesto isolado e ferramentas para intervenção com rede energizada mediante equipe autorizada.' });

  // Ocorrência clássica (RM-01 / RM-02) + Estrutura 12 (CP-12) + novos alimentadores rurais
  b.reserve(6, 6, 10, 8);
  addDetailedPole(b, {
    x: 7, y: 8, poleCode: 'RM-01', code: 'U1', line: 'ocorrencia',
    voltage: 'MT 13,8 kV (Mono Topo)', circuit: 'RM-01 Rural Oeste', poleSpec: 'DT 10m / 300 daN',
    defect: 'alca_frouxa_rural', notes: 'Ramal monofásico sem cruzeta com pino de topo.',
  });
  addDetailedPole(b, {
    x: 14, y: 8, poleCode: 'RM-02', code: 'U3', line: 'ocorrencia',
    voltage: 'MT 13,8 kV (Mono Terminal)', circuit: 'RM-01 Rural Oeste', poleSpec: 'DT 10m / 300 daN',
    notes: 'Terminal monofásico no topo com cadeia polimérica.',
  });
  b.addObject('decor', 'cabo_caido', 9, 10, 4, 2, { sprite: 'cabo_caido' });
  b.addObject('poi', 'ocorrencia', 5, 6, 11, 9, { label: 'Ocorrência após temporal' });

  b.reserve(49, 13, 5, 5);
  addDetailedPole(b, {
    x: 51, y: 15, poleCode: 'CP-12', code: 'ET', kind: 'trafo', line: 'e12',
    voltage: 'MT 13,8 kV → 380/220 V', circuit: 'AL-02 Rural Leste', poleSpec: 'DT 12m / 600 daN',
    defect: 'aterramento_rompido', notes: 'Posto transformador de campo (Estrutura 12) com aterramento a verificar.',
  });
  b.addObject('poi', 'estrutura12', 47, 12, 7, 6, { label: 'Estrutura 12' });

  // Novos trechos rurais espalhados pelo mapa 8× (RM-03..RM-10 & CP-01..CP-04)
  const campoExtraPoles: PolePlacement[] = [
    { x: 64, y: 16, poleCode: 'CP-01', code: 'N1', line: 'campo_leste', voltage: 'MT 13,8 kV', circuit: 'AL-02 Rural Leste', notes: 'Tangente convencional em travessia de estrada rural.' },
    { x: 78, y: 16, poleCode: 'CP-02', code: 'N2', line: 'campo_leste', voltage: 'MT 13,8 kV', circuit: 'AL-02 Rural Leste', defect: 'isolador_trincado', notes: 'Dupla cruzeta rural com pino trincado após rajada de vento.' },
    { x: 92, y: 16, poleCode: 'CP-03', code: 'N4', line: 'campo_leste', voltage: 'MT 13,8 kV', circuit: 'AL-02 Rural Leste', notes: 'Ancoragem dupla de vão longo sobre várzea.' },
    { x: 112, y: 16, poleCode: 'CP-04', code: 'ESTAI', line: 'campo_leste', voltage: 'MT 13,8 kV + Estai', circuit: 'AL-02 Rural Leste', notes: 'Estai contra-peso em curva acentuada da estrada leste.' },
    { x: 132, y: 16, poleCode: 'CP-05', code: 'N3', line: 'campo_leste', voltage: 'MT 13,8 kV', circuit: 'AL-02 Rural Leste', notes: 'Transição para rede urbana na chegada da Cidade em Expansão.' },
    { x: 46, y: 60, poleCode: 'RM-03', code: 'U1', line: 'ramal_rural_sul', voltage: 'MT 13,8 kV (Mono)', circuit: 'RM-02 Fazenda Sul', notes: 'Alinhamento monofásico em pastagem sul.' },
    { x: 66, y: 60, poleCode: 'RM-04', code: 'U2', line: 'ramal_rural_sul', voltage: 'MT 13,8 kV (Mono)', circuit: 'RM-02 Fazenda Sul', defect: 'alca_frouxa_rural', notes: 'Ângulo monofásico U2 com amarração a inspecionar.' },
    { x: 86, y: 60, poleCode: 'RM-05', code: 'U4', line: 'ramal_rural_sul', voltage: 'MT 13,8 kV (Mono)', circuit: 'RM-02 Fazenda Sul', notes: 'Ancoragem dupla monofásica em travessia de córrego.' },
    { x: 114, y: 60, poleCode: 'RM-06', code: 'ET', kind: 'trafo', line: 'ramal_rural_sul', voltage: 'MT 13,8 kV → 220/127 V', circuit: 'RM-02 Fazenda Sul', defect: 'elo_fusivel_rompido', notes: 'Transformador rural de bombeamento agrícola.' },
    { x: 134, y: 60, poleCode: 'RM-07', code: 'U3', line: 'ramal_rural_sul', voltage: 'MT 13,8 kV (Mono)', circuit: 'RM-02 Fazenda Sul', notes: 'Fim de linha rural monofásico.' },
  ];
  campoExtraPoles.forEach((cfg) => addDetailedPole(b, cfg));

  // Poste danificado clássico
  b.reserve(13, 26, 3, 3);
  b.addObject('decor', 'poste_danificado', 14, 27, 1, 1, { sprite: 'poste_inclinado' });
  b.addObject('poi', 'poste_danificado', 10, 24, 8, 7, { label: 'Poste danificado' });
  b.addObject('decor', 'equipe', 20, 30, 1, 1, { sprite: 'trabalhador', label: 'Equipe de manutenção em campo' });
  b.addObject('decor', 'equipe', 22, 29, 1, 1, { sprite: 'trabalhador', label: 'Equipe de manutenção em campo' });
  b.addObject('decor', 'cones', 18, 28, 1, 1, { sprite: 'cone' });
  for (const [x, y] of [[17, 29], [19, 27], [24, 31]]) b.setObstacle(x, y, TILE.CONE);

  b.addObject('spawn', 'norte', 27, 3);
  b.addObject('spawn', 'leste', W - 4, 20);
  b.addObject('portal', 'vila', 26, 0, 4, 1, { to: 'vila', spawn: 'sul', label: '↑ Vila Energia' });
  b.addObject('portal', 'cidade', W - 1, 18, 1, 4, { to: 'cidade', spawn: 'oeste', label: 'Cidade em Expansão →' });
  b.scatter(TILE.PINE, 220).scatter(TILE.TREE, 110).scatter(TILE.ROCK, 40);
  return b.toTiled('Campo Operacional', { regiao: 'campo', clima: 'chuva' });
}

function buildSubestacao(): TiledMap {
  const b = new MapBuilder(W, H, 404);
  b.scatterGround(TILE.GRASS_DARK, 1000);
  b.borderTrees([{ side: 'w', from: 18, to: 21 }]);
  b.roadH(19, 0, 15, false);
  b.roadH(44, 16, 146);
  b.roadV(76, 19, 98);
  b.roadH(86, 16, 146);

  // Pátio principal clássico da Subestação
  b.rect(16, 6, 48, 30, TILE.GRAVEL).reserve(15, 5, 50, 32);
  b.fenceRect(15, 5, 50, 32, { side: 'w', at: 18, size: 4 });
  b.rect(16, 19, 12, 2, TILE.CONCRETE);
  b.building('casa_comando', 'Casa de Comando', 18, 7, 7, 5, { roof: '#4a5560', wall: '#bfc5c9', action: 'painel', poi: false });
  b.addObject('interact', 'painel_se', 20, 13, 2, 1, { label: 'Painel de comando e proteção', sprite: 'painel', action: 'painel' });
  b.addObject('interact', 'diagrama_se', 25, 16, 2, 1, { label: 'Diagrama unifilar da SE', sprite: 'quadro', action: 'diagrama' });
  b.addObject('decor', 'trafo_forca', 32, 8, 4, 4, { sprite: 'trafo_forca', label: 'Transformador de força 69/13,8 kV', solid: true });
  b.addObject('decor', 'trafo_forca', 32, 24, 4, 4, { sprite: 'trafo_forca', label: 'Transformador de força 69/13,8 kV', solid: true });
  for (const y of [9, 13, 23, 27]) b.addObject('decor', 'disjuntor', 40, y, 2, 2, { sprite: 'disjuntor', label: 'Disjuntor de saída de alimentador', solid: true });
  for (const y of [9, 13, 23, 27]) b.addObject('decor', 'seccionadora', 45, y, 2, 2, { sprite: 'seccionadora', label: 'Chave seccionadora tripolar', solid: true });
  b.addObject('decor', 'barramento', 31, 17, 17, 1, { sprite: 'barramento' });
  b.addObject('interact', 'info_protecao', 29, 20, 1, 1, { label: 'Sistemas de proteção', sprite: 'placa', action: 'info', info: 'Sistemas de proteção detectam faltas por relés e comandam a abertura automática dos disjuntores antes da saída para os alimentadores.', doc: 'doc-diagrama-unifilar' });
  b.addObject('poi', 'subestacao', 16, 6, 48, 30, { label: 'Pátio da Subestação' });

  // Saídas reais de alimentadores da Subestação (SE-01..SE-10) agora todas inspecionáveis
  const sePoles: PolePlacement[] = [
    { x: 68, y: 12, poleCode: 'SE-01', code: 'N3', line: 'alim_se_1', voltage: 'MT 13,8 kV', circuit: 'AL-01 Saída SE', notes: 'Saída aérea do Alimentador 01 com dupla cruzeta e ancoragem.' },
    { x: 84, y: 12, poleCode: 'SE-02', code: 'N4', line: 'alim_se_1', voltage: 'MT 13,8 kV', circuit: 'AL-01 Saída SE', defect: 'conector_ponto_quente', notes: 'Seccionamento de saída de subestação — inspecionar conexões por termografia.' },
    { x: 102, y: 12, poleCode: 'SE-03', code: 'CE3', line: 'alim_se_1', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-01 Saída SE', notes: 'Derivação em rede compacta protegida de alta capacidade.' },
    { x: 120, y: 12, poleCode: 'SE-04', code: 'CE1', line: 'alim_se_1', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-01 Saída SE', notes: 'Passagem em cabo protegido 185 mm².' },
    { x: 68, y: 40, poleCode: 'SE-05', code: 'N3', line: 'alim_se_2', voltage: 'MT 13,8 kV', circuit: 'AL-02 Saída SE', notes: 'Saída aérea do Alimentador 02 sentido zona urbana.' },
    { x: 88, y: 40, poleCode: 'SE-06', code: 'N2', line: 'alim_se_2', voltage: 'MT 13,8 kV', circuit: 'AL-02 Saída SE', defect: 'isolador_trincado', notes: 'Dupla cruzeta angular na saída da subestação.' },
    { x: 108, y: 40, poleCode: 'SE-07', code: 'ET', kind: 'trafo', line: 'alim_se_2', voltage: 'MT 13,8 kV → 220/127 V', circuit: 'Serviços Auxiliares SE', notes: 'Transformador de serviços auxiliares externos da SE.' },
    { x: 68, y: 82, poleCode: 'SE-08', code: 'CE4', line: 'alim_se_3', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-03 Saída SE', notes: 'Ancoragem dupla em alimentador de interligação.' },
    { x: 96, y: 82, poleCode: 'SE-09', code: 'ESTAI', line: 'alim_se_3', voltage: 'MT 13,8 kV + Estai', circuit: 'AL-03 Saída SE', notes: 'Ponto estaiado de âncora em curva do alimentador 03.' },
    { x: 124, y: 82, poleCode: 'SE-10', code: 'N1', line: 'alim_se_3', voltage: 'MT 13,8 kV', circuit: 'AL-03 Saída SE', defect: 'aterramento_rompido', notes: 'Poste de tronco na saída leste da subestação.' },
  ];
  sePoles.forEach((cfg) => addDetailedPole(b, cfg));

  b.rect(5, 22, 9, 5, TILE.GRAVEL).reserve(5, 22, 9, 5);
  b.addObject('vehicle', 'van_tecnica', 6, 23, 2, 3, { vehicleId: 'van_tecnica' });
  b.addObject('vehicle', 'supervisao', 10, 23, 2, 3, { vehicleId: 'supervisao' });
  b.addObject('spawn', 'oeste', 3, 19);
  b.addObject('portal', 'rede', 0, 18, 1, 4, { to: 'rede', spawn: 'leste', label: '← Rede de Distribuição' });
  for (const [x, y] of [[17, 6], [17, 35], [63, 6], [63, 35], [17, 22], [80, 42], [116, 42]]) b.addObject('lamp', 'refletor', x, y);
  b.scatter(TILE.TREE, 160).scatter(TILE.ROCK, 30);
  return b.toTiled('Subestação', { regiao: 'subestacao' });
}

function buildCidade(): TiledMap {
  const b = new MapBuilder(W, H, 505);
  b.borderTrees([{ side: 'w', from: 18, to: 21 }]);
  b.rect(2, 2, W - 4, H - 4, TILE.CONCRETE);

  // Malha viária urbana ampla (160×112)
  b.roadH(19, 0, W - 4);
  b.roadH(54, 4, W - 6);
  b.roadH(86, 4, W - 6);
  b.roadV(14, 2, 106);
  b.roadV(42, 2, 106);
  b.roadV(78, 2, 106);
  b.roadV(114, 2, 106);
  b.roadV(146, 2, 106);

  const blocks: [number, number, number, number, string, string][] = [
    [3, 4, 9, 6, '#8a3b2e', 'Mercado'],
    [3, 11, 9, 5, '#2e5a8a', 'Escritórios'],
    [18, 3, 10, 6, '#5a8a2e', 'Escola'],
    [30, 3, 9, 6, '#8a6d2e', 'Prédio residencial'],
    [18, 11, 8, 5, '#6d2e8a', 'Clínica'],
    [46, 4, 7, 6, '#2e8a7a', 'Hotel'],
    [46, 23, 7, 6, '#8a2e5a', 'Loja'],
    [46, 31, 7, 5, '#4a4a4a', 'Galpão'],
    [3, 24, 9, 6, '#3a6e9c', 'Condomínio'],
    [84, 4, 12, 6, '#8a3b2e', 'Mercado Leste'],
    [100, 4, 10, 6, '#2e5a8a', 'Escritórios Centro'],
    [84, 24, 12, 6, '#8a6d2e', 'Prédio residencial B'],
    [120, 4, 10, 6, '#5a8a2e', 'Escola Técnica'],
    [120, 24, 12, 6, '#2e8a7a', 'Hotel Central'],
    [84, 60, 12, 6, '#3a6e9c', 'Condomínio Parque'],
    [120, 60, 12, 6, '#4a4a4a', 'Galpão Logístico'],
  ];
  for (const [x, y, w, h, roof, label] of blocks) b.building(`predio_${label}`, label, x, y, w, h, { roof, poi: false });

  b.reserve(29, 11, 11, 5);
  b.addObject('vehicle', 'caminhao_munck', 30, 12, 2, 3, { vehicleId: 'caminhao_munck' });
  b.addObject('vehicle', 'moto_apoio', 36, 12, 2, 2, { vehicleId: 'moto_apoio' });

  // Segundo pátio de obras e frota na Cidade Leste
  b.rect(96, 62, 16, 10, TILE.GRAVEL).reserve(96, 62, 16, 10);
  b.addObject('vehicle', 'cesto', 98, 64, 2, 3, { vehicleId: 'cesto' });
  b.addObject('vehicle', 'van_tecnica', 104, 64, 2, 3, { vehicleId: 'van_tecnica' });

  // Canteiro de obra clássico
  b.rect(19, 24, 18, 12, TILE.SAND).reserve(18, 23, 20, 14);
  b.fenceRect(18, 23, 20, 14, { side: 'n', at: 26, size: 4 });
  b.addObject('interact', 'prancha_projeto', 21, 26, 2, 1, { label: 'Prancha do projeto PRJ-DEMO-003', sprite: 'prancha', action: 'projeto' });
  b.addObject('vehicle', 'trator_obra', 29, 25, 2, 3, { vehicleId: 'trator_obra' });
  for (const x of [24, 28, 32, 35]) b.addObject('decor', 'base_poste', x, x === 32 ? 31 : 29, 1, 1, { sprite: 'base_poste', label: 'Base de poste (obra)' });

  const cidadePoles: PolePlacement[] = [
    { x: 24, y: 33, poleCode: 'CD-01', code: 'CE1', line: 'nova', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-04 Expansão', defect: 'espacador_deslocado', notes: 'Nova rede compacta protegida em expansão urbana.' },
    { x: 28, y: 33, poleCode: 'CD-02', code: 'ESTAI', line: 'nova', voltage: 'MT 13,8 kV + Estai', circuit: 'AL-04 Expansão', notes: 'Ponto terminal estaiado equilibrando o fim do novo lance urbano.' },
    { x: 56, y: 16, poleCode: 'CD-03', code: 'B1', line: 'urbana_tronco', voltage: 'MT 13,8 kV (Beco)', circuit: 'AL-04 Urbana Norte', notes: 'Beco com afastamento lateral em passeio comercial.' },
    { x: 66, y: 16, poleCode: 'CD-04', code: 'B2', line: 'urbana_tronco', voltage: 'MT 13,8 kV (Beco)', circuit: 'AL-04 Urbana Norte', defect: 'isolador_trincado', notes: 'Dupla cruzeta em esquina comercial movimentada.' },
    { x: 90, y: 16, poleCode: 'CD-05', code: 'M1', line: 'urbana_tronco', voltage: 'MT 13,8 kV (Meio-Beco)', circuit: 'AL-04 Urbana Norte', notes: 'Passagem meio-beco em frente ao Mercado Leste.' },
    { x: 102, y: 16, poleCode: 'CD-06', code: 'CE2', line: 'urbana_tronco', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-04 Urbana Norte', notes: 'Compacta protegida com duplo espaçador em deflexão.' },
    { x: 124, y: 16, poleCode: 'CD-07', code: 'ET', kind: 'trafo', line: 'urbana_tronco', voltage: 'MT 13,8 kV → 220/127 V', circuit: 'AL-04 Escola/Hotel', defect: 'elo_fusivel_rompido', notes: 'Subestação aérea de atendimento ao corredor educacional.' },
    { x: 138, y: 16, poleCode: 'CD-08', code: 'CE4', line: 'urbana_tronco', voltage: 'MT Compacta 13,8 kV', circuit: 'AL-04 Urbana Norte', notes: 'Ancoragem dupla compacta na avenida perimetral.' },
    { x: 58, y: 51, poleCode: 'CD-09', code: 'N1', line: 'urbana_sul', voltage: 'MT 13,8 kV', circuit: 'AL-05 Avenida Sul', notes: 'Tronco simétrico em canteiro central largo.' },
    { x: 70, y: 51, poleCode: 'CD-10', code: 'M3', line: 'urbana_sul', voltage: 'MT 13,8 kV (Meio-Beco)', circuit: 'AL-05 Avenida Sul', notes: 'Terminal meio-beco com 3 cadeias.' },
    { x: 92, y: 51, poleCode: 'CD-11', code: 'B4', line: 'urbana_sul', voltage: 'MT 13,8 kV (Beco)', circuit: 'AL-05 Avenida Sul', defect: 'conector_ponto_quente', notes: 'Ancoragem dupla deslocada próxima ao condomínio.' },
    { x: 126, y: 51, poleCode: 'CD-12', code: 'SI1', line: 'bt_cidade', voltage: 'BT 220/127 V', circuit: 'BT-05 Logística', notes: 'Passagem BT multiplexada em frente ao galpão.' },
    { x: 138, y: 51, poleCode: 'CD-13', code: 'SI3', line: 'bt_cidade', voltage: 'BT 220/127 V', circuit: 'BT-05 Logística', defect: 'neutro_bt_terminal', notes: 'Fim de linha secundário com neutro aterrado e capuzes.' },
    { x: 64, y: 83, poleCode: 'CD-14', code: 'M4', line: 'urbana_leste', voltage: 'MT 13,8 kV (Meio-Beco)', circuit: 'AL-05 Residencial Sul', notes: 'Ancoragem dupla meio-beco no corredor sul.' },
  ];
  cidadePoles.forEach((cfg) => addDetailedPole(b, cfg));

  b.addObject('decor', 'betoneira', 33, 33, 2, 2, { sprite: 'betoneira', solid: true });
  for (const [x, y] of [[20, 34], [36, 25], [36, 34]]) b.setObstacle(x, y, TILE.CRATE);
  b.addObject('poi', 'obra', 18, 22, 20, 15, { label: 'Obra da nova rede' });
  b.addObject('spawn', 'oeste', 3, 20);
  b.addObject('portal', 'campo', 0, 18, 1, 4, { to: 'campo', spawn: 'leste', label: '← Campo Operacional' });
  lampsAlongRow(b, 17, 4, W - 8, 12);
  lampsAlongRow(b, 52, 8, W - 8, 14);
  for (let x = 4; x < W - 6; x += 6) if (!b.isReserved(x, 22)) b.setObstacle(x, 22, TILE.TREE);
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
