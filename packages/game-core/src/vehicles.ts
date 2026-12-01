import type { Track } from '@energia/shared';

export type VehicleKind = 'caminhao' | 'caminhonete' | 'carro' | 'van' | 'moto' | 'maquina';
export type VehicleEquipment = 'cesto' | 'guindauto' | 'carroceria' | 'nenhum' | 'baú' | 'postes' | 'escada' | 'pa';

export interface VehicleSpec {
  id: string;
  name: string;
  /** cores de identidade visual */
  body: string;
  stripe: string;
  cab: string;
  kind: VehicleKind;
  equipment: VehicleEquipment;
  team: Track | 'APOIO';
  maxSpeed: number; // px/s
  accel: number;
  /** massa aproximada (kg) — influencia inércia e impacto */
  mass: number;
  /** velocidade máxima de ré (px/s) */
  reverseSpeed: number;
  /** força de frenagem (px/s²) */
  brakeForce: number;
  /** velocidade angular máxima de esterçamento (rad/s) */
  turnRate: number;
  /** aderência lateral (0..1) — menor valor derrapa mais em curvas */
  grip: number;
  /** retenção de velocidade fora do asfalto (0..1) */
  offroad: number;
  /** giroflex âmbar operacional no teto */
  beacon?: boolean;
  description: string;
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'linha_viva', name: 'Caminhão de Linha Viva', body: '#F2B705', stripe: '#0B3C5D', cab: '#ffffff',
    kind: 'caminhao', equipment: 'cesto', team: 'LINHA_VIVA', maxSpeed: 170, accel: 220,
    mass: 8400, reverseSpeed: 60, brakeForce: 290, turnRate: 1.9, grip: 0.80, offroad: 0.72, beacon: true,
    description: 'Equipe de Linha Viva (ilustrativo).',
  },
  {
    id: 'linha_morta', name: 'Caminhão de Linha Morta', body: '#0B3C5D', stripe: '#F2B705', cab: '#ffffff',
    kind: 'caminhao', equipment: 'carroceria', team: 'LINHA_MORTA', maxSpeed: 170, accel: 220,
    mass: 8000, reverseSpeed: 60, brakeForce: 300, turnRate: 1.95, grip: 0.82, offroad: 0.74, beacon: true,
    description: 'Equipe de Linha Morta (ilustrativo).',
  },
  {
    id: 'cesto', name: 'Caminhão com Cesto Aéreo', body: '#ffffff', stripe: '#F2B705', cab: '#0B3C5D',
    kind: 'caminhao', equipment: 'cesto', team: 'APOIO', maxSpeed: 160, accel: 200,
    mass: 8800, reverseSpeed: 55, brakeForce: 280, turnRate: 1.85, grip: 0.78, offroad: 0.70, beacon: true,
    description: 'Equipamento de elevação (ilustrativo).',
  },
  {
    id: 'guindauto', name: 'Caminhão com Guindauto', body: '#E8772E', stripe: '#0B3C5D', cab: '#ffffff',
    kind: 'caminhao', equipment: 'guindauto', team: 'APOIO', maxSpeed: 150, accel: 190,
    mass: 9800, reverseSpeed: 52, brakeForce: 265, turnRate: 1.75, grip: 0.76, offroad: 0.72, beacon: true,
    description: 'Movimentação de cargas (ilustrativo).',
  },
  {
    id: 'caminhonete', name: 'Caminhonete Operacional', body: '#ffffff', stripe: '#2BB673', cab: '#0B3C5D',
    kind: 'caminhonete', equipment: 'carroceria', team: 'APOIO', maxSpeed: 220, accel: 280,
    mass: 2150, reverseSpeed: 82, brakeForce: 395, turnRate: 2.55, grip: 0.88, offroad: 0.86, beacon: true,
    description: 'Apoio às equipes de campo.',
  },
  {
    id: 'supervisao', name: 'Veículo de Supervisão', body: '#0B3C5D', stripe: '#ffffff', cab: '#06243A',
    kind: 'carro', equipment: 'nenhum', team: 'APOIO', maxSpeed: 230, accel: 300,
    mass: 1450, reverseSpeed: 85, brakeForce: 430, turnRate: 2.8, grip: 0.92, offroad: 0.65,
    description: 'Supervisão de equipes.',
  },
  {
    id: 'fiscalizacao', name: 'Veículo de Fiscalização', body: '#2BB673', stripe: '#ffffff', cab: '#1d7a4c',
    kind: 'carro', equipment: 'nenhum', team: 'APOIO', maxSpeed: 230, accel: 300,
    mass: 1450, reverseSpeed: 85, brakeForce: 430, turnRate: 2.8, grip: 0.92, offroad: 0.65,
    description: 'Fiscalização de obras e serviços.',
  },
  {
    id: 'moto_apoio', name: 'Moto de Apoio', body: '#F2B705', stripe: '#0B3C5D', cab: '#1c242c',
    kind: 'moto', equipment: 'nenhum', team: 'APOIO', maxSpeed: 255, accel: 390,
    mass: 210, reverseSpeed: 45, brakeForce: 480, turnRate: 3.4, grip: 0.88, offroad: 0.78, beacon: true,
    description: 'Deslocamento ágil para inspeções e apoio rápido (ilustrativo).',
  },
  {
    id: 'van_tecnica', name: 'Furgão Técnico', body: '#eef2f5', stripe: '#0B3C5D', cab: '#0B3C5D',
    kind: 'van', equipment: 'baú', team: 'APOIO', maxSpeed: 200, accel: 245,
    mass: 2800, reverseSpeed: 72, brakeForce: 360, turnRate: 2.2, grip: 0.84, offroad: 0.68, beacon: true,
    description: 'Oficina móvel com instrumentos e equipamentos fechados (ilustrativo).',
  },
  {
    id: 'caminhao_munck', name: 'Caminhão Munck (Postes)', body: '#1f5272', stripe: '#E8772E', cab: '#F2B705',
    kind: 'caminhao', equipment: 'postes', team: 'LINHA_MORTA', maxSpeed: 145, accel: 165,
    mass: 9500, reverseSpeed: 55, brakeForce: 270, turnRate: 1.75, grip: 0.76, offroad: 0.74, beacon: true,
    description: 'Transporte e içamento de postes para implantação de redes (ilustrativo).',
  },
  {
    id: 'caminhonete_4x4', name: 'Caminhonete 4x4 Emergência', body: '#E8772E', stripe: '#F2B705', cab: '#ffffff',
    kind: 'caminhonete', equipment: 'escada', team: 'LINHA_VIVA', maxSpeed: 225, accel: 300,
    mass: 2350, reverseSpeed: 85, brakeForce: 410, turnRate: 2.55, grip: 0.92, offroad: 0.94, beacon: true,
    description: 'Tração 4x4 com escada e sinalização para terrenos difíceis (ilustrativo).',
  },
  {
    id: 'trator_obra', name: 'Retroescavadeira de Obra', body: '#F2B705', stripe: '#141c26', cab: '#1c242c',
    kind: 'maquina', equipment: 'pa', team: 'APOIO', maxSpeed: 115, accel: 145,
    mass: 8200, reverseSpeed: 50, brakeForce: 320, turnRate: 1.9, grip: 0.95, offroad: 0.96, beacon: true,
    description: 'Máquina pesada para abertura de valas e apoio a obras (ilustrativo).',
  },
];

export function getVehicle(id: string) {
  return VEHICLES.find((v) => v.id === id);
}

/** Física simples de veículo (independente da engine) — testável. */
export function stepVehicle(state: { speed: number }, spec: VehicleSpec, input: { throttle: number }, dt: number) {
  const target = input.throttle * spec.maxSpeed;
  const diff = target - state.speed;
  const maxDelta = spec.accel * dt;
  state.speed += Math.abs(diff) <= maxDelta ? diff : Math.sign(diff) * maxDelta;
  return state.speed;
}
