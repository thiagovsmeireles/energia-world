import type { Track } from '@energia/shared';

export interface VehicleSpec {
  id: string;
  name: string;
  /** cores de identidade visual */
  body: string;
  stripe: string;
  cab: string;
  kind: 'caminhao' | 'caminhonete' | 'carro';
  equipment: 'cesto' | 'guindauto' | 'carroceria' | 'nenhum' | 'baú';
  team: Track | 'APOIO';
  maxSpeed: number; // px/s
  accel: number;
  description: string;
}

export const VEHICLES: VehicleSpec[] = [
  { id: 'linha_viva', name: 'Caminhão de Linha Viva', body: '#F2B705', stripe: '#0B3C5D', cab: '#ffffff', kind: 'caminhao', equipment: 'cesto', team: 'LINHA_VIVA', maxSpeed: 170, accel: 220, description: 'Equipe de Linha Viva (ilustrativo).' },
  { id: 'linha_morta', name: 'Caminhão de Linha Morta', body: '#0B3C5D', stripe: '#F2B705', cab: '#ffffff', kind: 'caminhao', equipment: 'carroceria', team: 'LINHA_MORTA', maxSpeed: 170, accel: 220, description: 'Equipe de Linha Morta (ilustrativo).' },
  { id: 'cesto', name: 'Caminhão com Cesto Aéreo', body: '#ffffff', stripe: '#F2B705', cab: '#0B3C5D', kind: 'caminhao', equipment: 'cesto', team: 'APOIO', maxSpeed: 160, accel: 200, description: 'Equipamento de elevação (ilustrativo).' },
  { id: 'guindauto', name: 'Caminhão com Guindauto', body: '#E8772E', stripe: '#0B3C5D', cab: '#ffffff', kind: 'caminhao', equipment: 'guindauto', team: 'APOIO', maxSpeed: 150, accel: 190, description: 'Movimentação de cargas (ilustrativo).' },
  { id: 'caminhonete', name: 'Caminhonete Operacional', body: '#ffffff', stripe: '#2BB673', cab: '#0B3C5D', kind: 'caminhonete', equipment: 'carroceria', team: 'APOIO', maxSpeed: 220, accel: 280, description: 'Apoio às equipes de campo.' },
  { id: 'supervisao', name: 'Veículo de Supervisão', body: '#0B3C5D', stripe: '#ffffff', cab: '#06243A', kind: 'carro', equipment: 'nenhum', team: 'APOIO', maxSpeed: 230, accel: 300, description: 'Supervisão de equipes.' },
  { id: 'fiscalizacao', name: 'Veículo de Fiscalização', body: '#2BB673', stripe: '#ffffff', cab: '#1d7a4c', kind: 'carro', equipment: 'nenhum', team: 'APOIO', maxSpeed: 230, accel: 300, description: 'Fiscalização de obras e serviços.' },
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
