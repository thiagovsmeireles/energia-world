import { describe, expect, it } from 'vitest';
import { NPCS, TILE, VEHICLES, buildAllMaps, getVehicle } from '@energia/game-core';
import type { RegionId } from '@energia/shared';
import { buildCollision, footRect } from './collision';
import { parseRegion, propsOf } from './region';
import {
  cardinalDirection,
  computeStickDriveInput,
  createVehiclePhysics,
  resolveVehicleCollision,
  stepRealisticVehicle,
  surfaceForTile,
  wrapAngle,
  type VehicleInput,
} from './vehiclePhysics';

const NONE: VehicleInput = {
  accelerate: false,
  brakeReverse: false,
  steerLeft: false,
  steerRight: false,
  handbrake: false,
};

const ASFALTO = surfaceForTile(TILE.ROAD, false);
const CASCALHO = surfaceForTile(TILE.GRAVEL, false);
const CASCALHO_MOLHADO = surfaceForTile(TILE.GRAVEL, true);

describe('física realista de veículos', () => {
  it('acelera progressivamente, respeita maxSpeed e mantém inércia ao soltar o pedal', () => {
    const spec = getVehicle('caminhonete')!;
    const p = createVehiclePhysics(0);

    // 1 tick curto não atinge velocidade máxima instantaneamente
    stepRealisticVehicle(p, spec, { ...NONE, accelerate: true }, ASFALTO, 1 / 60);
    expect(p.forwardSpeed).toBeGreaterThan(0);
    expect(p.forwardSpeed).toBeLessThan(20);

    // Acelera por 4 segundos
    for (let i = 0; i < 240; i++) {
      stepRealisticVehicle(p, spec, { ...NONE, accelerate: true }, ASFALTO, 1 / 60);
    }
    expect(p.forwardSpeed).toBeLessThanOrEqual(spec.maxSpeed);
    expect(p.forwardSpeed).toBeGreaterThan(spec.maxSpeed * 0.9);
    expect(p.gear).toBe('3');
    expect(p.kmh).toBeGreaterThan(50);

    // Solta o acelerador: veículo continua deslizando por inércia e desacelera suavemente
    const peak = p.forwardSpeed;
    stepRealisticVehicle(p, spec, NONE, ASFALTO, 1 / 60);
    expect(p.forwardSpeed).toBeGreaterThan(peak * 0.9);
    expect(p.forwardSpeed).toBeLessThan(peak);
  });

  it('freia antes de engatar marcha ré e inverte direção ao virar na ré', () => {
    const spec = getVehicle('supervisao')!;
    const p = createVehiclePhysics(0);
    for (let i = 0; i < 60; i++) {
      stepRealisticVehicle(p, spec, { ...NONE, accelerate: true }, ASFALTO, 1 / 60);
    }
    expect(p.forwardSpeed).toBeGreaterThan(100);

    // Pressiona S/baixo em alta velocidade: primeiro aciona freio (sem pular direto para ré)
    stepRealisticVehicle(p, spec, { ...NONE, brakeReverse: true }, ASFALTO, 1 / 60);
    expect(p.braking).toBe(true);
    expect(p.reversing).toBe(false);
    expect(p.forwardSpeed).toBeGreaterThan(0);

    // Continua segurando até parar e engatar ré
    for (let i = 0; i < 120; i++) {
      stepRealisticVehicle(p, spec, { ...NONE, brakeReverse: true }, ASFALTO, 1 / 60);
    }
    expect(p.reversing).toBe(true);
    expect(p.gear).toBe('R');
    expect(p.forwardSpeed).toBeLessThan(0);
    expect(Math.abs(p.forwardSpeed)).toBeLessThanOrEqual(spec.reverseSpeed);

    // Esterçar para a direita andando de ré gira no sentido oposto ao avanço
    const angleBefore = p.angle;
    for (let i = 0; i < 20; i++) {
      stepRealisticVehicle(p, spec, { ...NONE, brakeReverse: true, steerRight: true }, ASFALTO, 1 / 60);
    }
    expect(p.angle).toBeLessThan(angleBefore);
  });

  it('não gira parado e responde ao peso/agilidade entre moto e caminhão munck', () => {
    const moto = getVehicle('moto_apoio')!;
    const munck = getVehicle('caminhao_munck')!;
    const pMoto = createVehiclePhysics(0);
    const pMunck = createVehiclePhysics(0);

    // Parado: volante não rotaciona o chassi
    for (let i = 0; i < 30; i++) {
      stepRealisticVehicle(pMoto, moto, { ...NONE, steerRight: true }, ASFALTO, 1 / 60);
    }
    expect(pMoto.angle).toBe(0);

    // Em movimento: moto acelera e esterça mais rápido que o caminhão munck
    for (let i = 0; i < 45; i++) {
      stepRealisticVehicle(pMoto, moto, { ...NONE, accelerate: true, steerRight: true }, ASFALTO, 1 / 60);
      stepRealisticVehicle(pMunck, munck, { ...NONE, accelerate: true, steerRight: true }, ASFALTO, 1 / 60);
    }
    expect(pMoto.forwardSpeed).toBeGreaterThan(pMunck.forwardSpeed);
    expect(pMoto.angle).toBeGreaterThan(pMunck.angle);
  });

  it('derrapa mais no cascalho molhado / freio de mão e reduz velocidade fora do asfalto', () => {
    const carro = getVehicle('supervisao')!;
    const pSeco = createVehiclePhysics(0);
    const pMolhado = createVehiclePhysics(0);

    for (let i = 0; i < 80; i++) {
      stepRealisticVehicle(pSeco, carro, { ...NONE, accelerate: true }, ASFALTO, 1 / 60);
      stepRealisticVehicle(pMolhado, carro, { ...NONE, accelerate: true }, CASCALHO_MOLHADO, 1 / 60);
    }
    expect(pSeco.forwardSpeed).toBeGreaterThan(pMolhado.forwardSpeed);

    // Curva com freio de mão gera slip relevante
    for (let i = 0; i < 12; i++) {
      stepRealisticVehicle(pMolhado, carro, { ...NONE, steerRight: true, handbrake: true }, CASCALHO, 1 / 60);
    }
    expect(pMolhado.handbraking).toBe(true);
    expect(pMolhado.slip).toBeGreaterThan(0.15);
  });

  it('resolve colisão apenas no eixo bloqueado preservando deslizamento tangencial', () => {
    const p = createVehiclePhysics(Math.PI / 4);
    p.vx = 120;
    p.vy = 100;
    const impact = resolveVehicleCollision(p, { left: false, right: true, up: false, down: false });
    expect(impact).toBe(120);
    expect(p.vx).toBeLessThan(0);
    expect(p.vy).toBe(100);
    expect(cardinalDirection(0)).toBe('right');
    expect(cardinalDirection(Math.PI / 2)).toBe('down');
  });

  it('direção assistida 360° (computeStickDriveInput) orienta para cima/baixo/esquerda/direita, engata ré e respeita freio', () => {
    const spec = getVehicle('cesto')!;
    // Caminhão apontando para baixo (Math.PI/2); usuário puxa joystick para a direita (+1, 0)
    const p = createVehiclePhysics(Math.PI / 2);
    for (let i = 0; i < 90; i++) {
      const inp = computeStickDriveInput(p.angle, 1, 0, p.forwardSpeed, false, false);
      stepRealisticVehicle(p, spec, inp, ASFALTO, 1 / 60);
    }
    expect(Math.abs(wrapAngle(p.angle - 0))).toBeLessThan(0.2);
    expect(p.forwardSpeed).toBeGreaterThan(80);

    // Continua agora apontando joystick para baixo (0, +1) -> vira de volta para Math.PI/2
    for (let i = 0; i < 110; i++) {
      const inp = computeStickDriveInput(p.angle, 0, 1, p.forwardSpeed, false, false);
      stepRealisticVehicle(p, spec, inp, ASFALTO, 1 / 60);
    }
    expect(Math.abs(wrapAngle(p.angle - Math.PI / 2))).toBeLessThan(0.25);

    // Veículo parado virado para direita (0) e usuário puxa joystick diretamente para trás (-1, 0): engata ré suave
    const parked = createVehiclePhysics(0);
    const revInput = computeStickDriveInput(parked.angle, -1, 0, 0, false, false);
    expect(revInput.brakeReverse).toBe(true);
    expect(revInput.accelerate).toBe(false);

    // Botão de freio/ré tem prioridade mesmo com joystick em outra direção
    const brkInput = computeStickDriveInput(0, 1, 0, 120, true, false);
    expect(brkInput.brakeReverse).toBe(true);
    expect(brkInput.accelerate).toBe(false);

    // Controle analógico de acelerador reduz velocidade final proporcionalmente
    const pHalf = createVehiclePhysics(0);
    for (let i = 0; i < 180; i++) {
      stepRealisticVehicle(pHalf, spec, { ...NONE, accelerate: true, throttleAxis: 0.45, lowSpeedAssist: true }, ASFALTO, 1 / 60);
    }
    expect(pHalf.forwardSpeed).toBeLessThanOrEqual(spec.maxSpeed * 0.48);
    expect(pHalf.forwardSpeed).toBeGreaterThan(spec.maxSpeed * 0.32);
  });
});

describe('frota de 12 modelos distribuída nas 5 regiões', () => {
  it('todos os 21 veículos nos mapas têm spec válida e estão em área sem obstáculos nem NPCs', () => {
    const maps = buildAllMaps();
    const seenModels = new Set<string>();
    let totalPlaced = 0;

    for (const regionId of Object.keys(maps) as RegionId[]) {
      const region = parseRegion(regionId, maps[regionId]!);
      const col = buildCollision(region, { clientExtras: true });
      const npcsHere = NPCS.filter((n) => n.region === regionId);

      for (const vo of region.byType.vehicle) {
        totalPlaced++;
        const id = String(propsOf(vo).vehicleId ?? vo.name);
        const spec = getVehicle(id);
        expect(spec, `veículo inválido ${id} em ${regionId}`).toBeDefined();
        seenModels.add(id);

        const cx = vo.x + vo.width / 2;
        const cy = vo.y + vo.height / 2;
        expect(col.isBlocked(footRect(cx, cy)), `${regionId}/${id} bloqueado no spawn`).toBe(false);

        for (const npc of npcsHere) {
          const nx = npc.tile[0] * 32 + 16;
          const ny = npc.tile[1] * 32 + 28;
          expect(Math.hypot(cx - nx, cy - ny), `${regionId}/${id} sobrepõe NPC ${npc.id}`).toBeGreaterThan(24);
        }
      }
    }

    expect(totalPlaced).toBeGreaterThanOrEqual(21);
    for (const v of VEHICLES) {
      expect(seenModels.has(v.id), `modelo ${v.id} não aparece em nenhuma região`).toBe(true);
    }
  });
});
