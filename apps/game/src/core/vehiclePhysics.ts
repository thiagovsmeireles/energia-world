import { TILE, type VehicleSpec } from '@energia/game-core';
import type { Direction } from '@energia/shared';

export type SurfaceKind = 'asfalto' | 'concreto' | 'cascalho' | 'terra' | 'grama' | 'areia';

export interface SurfaceProps {
  kind: SurfaceKind;
  label: string;
  grip: number;
  drag: number;
  speedCap: number;
  dust: boolean;
  wet: boolean;
}

export interface VehicleInput {
  accelerate: boolean;
  brakeReverse: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  handbrake: boolean;
  /** Direção analógica opcional (-1 esquerda .. +1 direita). Sobrepõe steerLeft/steerRight quando presente. */
  steerAxis?: number;
  /** Acelerador proporcional opcional (0..1) usado pelo joystick tátil no celular. */
  throttleAxis?: number;
  /** Reduz limiar mínimo de giro em baixa velocidade para manobras confortáveis no toque. */
  lowSpeedAssist?: boolean;
}

export interface VehiclePhysicsState {
  angle: number;
  vx: number;
  vy: number;
  steer: number;
  forwardSpeed: number;
  lateralSpeed: number;
  braking: boolean;
  reversing: boolean;
  handbraking: boolean;
  slip: number;
  gear: 'R' | 'N' | '1' | '2' | '3';
  rpm: number;
  kmh: number;
  surface: SurfaceProps;
}

const DEFAULT_SURFACE: SurfaceProps = {
  kind: 'concreto',
  label: 'Concreto',
  grip: 0.96,
  drag: 0.28,
  speedCap: 0.96,
  dust: false,
  wet: false,
};

const BASE_SURFACES: Record<SurfaceKind, Omit<SurfaceProps, 'wet'>> = {
  asfalto: { kind: 'asfalto', label: 'Asfalto', grip: 1.0, drag: 0.25, speedCap: 1.0, dust: false },
  concreto: { kind: 'concreto', label: 'Concreto', grip: 0.96, drag: 0.28, speedCap: 0.96, dust: false },
  cascalho: { kind: 'cascalho', label: 'Cascalho', grip: 0.72, drag: 0.48, speedCap: 0.85, dust: true },
  terra: { kind: 'terra', label: 'Terra', grip: 0.68, drag: 0.52, speedCap: 0.82, dust: true },
  grama: { kind: 'grama', label: 'Grama', grip: 0.64, drag: 0.60, speedCap: 0.75, dust: true },
  areia: { kind: 'areia', label: 'Areia / Obra', grip: 0.56, drag: 0.72, speedCap: 0.68, dust: true },
};

export function surfaceForTile(gid: number, wet: boolean): SurfaceProps {
  let kind: SurfaceKind = 'grama';
  if (gid === TILE.ROAD || gid === TILE.ROAD_LINE_H || gid === TILE.ROAD_LINE_V) kind = 'asfalto';
  else if (gid === TILE.CONCRETE || gid === TILE.SIDEWALK || gid === TILE.PLAZA) kind = 'concreto';
  else if (gid === TILE.GRAVEL) kind = 'cascalho';
  else if (gid === TILE.DIRT) kind = 'terra';
  else if (gid === TILE.SAND) kind = 'areia';

  const base = BASE_SURFACES[kind];
  if (!wet) return { ...base, wet: false };
  return {
    ...base,
    grip: Number((base.grip * 0.84).toFixed(3)),
    drag: Number((base.drag * 0.95).toFixed(3)),
    wet: true,
  };
}

export function createVehiclePhysics(initialAngle = Math.PI / 2): VehiclePhysicsState {
  return {
    angle: wrapAngle(initialAngle),
    vx: 0,
    vy: 0,
    steer: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    braking: false,
    reversing: false,
    handbraking: false,
    slip: 0,
    gear: 'N',
    rpm: 0.15,
    kmh: 0,
    surface: { ...DEFAULT_SURFACE },
  };
}

export function wrapAngle(a: number): number {
  let out = (a + Math.PI) % (Math.PI * 2);
  if (out < 0) out += Math.PI * 2;
  return out - Math.PI;
}

export function cardinalDirection(angle: number): Direction {
  const a = wrapAngle(angle);
  if (a >= -Math.PI / 4 && a < Math.PI / 4) return 'right';
  if (a >= Math.PI / 4 && a < (3 * Math.PI) / 4) return 'down';
  if (a >= (-3 * Math.PI) / 4 && a < -Math.PI / 4) return 'up';
  return 'left';
}

export function directionToAngle(dir: Direction): number {
  switch (dir) {
    case 'right': return 0;
    case 'down': return Math.PI / 2;
    case 'left': return Math.PI;
    case 'up': return -Math.PI / 2;
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function approach(cur: number, target: number, delta: number) {
  if (Math.abs(target - cur) <= delta) return target;
  return cur + Math.sign(target - cur) * delta;
}

export function stepRealisticVehicle(
  state: VehiclePhysicsState,
  spec: VehicleSpec,
  input: VehicleInput,
  surface: SurfaceProps,
  rawDt: number,
): VehiclePhysicsState {
  const dt = clamp(rawDt, 0, 0.05);
  state.surface = surface;
  if (dt === 0) return state;

  // 1) Volante progressivo com retorno ao centro (teclado ou analógico)
  const steerTarget =
    input.steerAxis !== undefined
      ? clamp(input.steerAxis, -1, 1)
      : (input.steerRight ? 1 : 0) - (input.steerLeft ? 1 : 0);
  const steerRate = input.lowSpeedAssist
    ? steerTarget === 0
      ? 8.5
      : 7.2
    : steerTarget === 0
      ? 7.0
      : 5.5;
  state.steer = approach(state.steer, steerTarget, steerRate * dt);

  // 2) Decomposição vetorial (frontal + lateral) no ângulo atual
  const fx = Math.cos(state.angle);
  const fy = Math.sin(state.angle);
  const rx = -fy;
  const ry = fx;
  let fwd = state.vx * fx + state.vy * fy;
  let lat = state.vx * rx + state.vy * ry;

  // 3) Limites ajustados pelo terreno + tração offroad do veículo
  const effectiveCap = surface.speedCap + (1 - surface.speedCap) * spec.offroad;
  const topSpeed = spec.maxSpeed * effectiveCap;
  const topReverse = spec.reverseSpeed * effectiveCap;

  state.braking = false;
  state.reversing = false;
  state.handbraking = input.handbrake;

  // 4) Longitudinal: freio de mão, acelerador, freio/ré e coasting
  if (input.handbrake) {
    const decel = spec.brakeForce * 1.35 * dt;
    state.braking = Math.abs(fwd) > 6;
    fwd = approach(fwd, 0, decel);
  } else if (input.accelerate && !input.brakeReverse) {
    if (fwd < -8) {
      state.braking = true;
      fwd = approach(fwd, 0, spec.brakeForce * dt);
    } else {
      const throttle = input.throttleAxis !== undefined ? clamp(input.throttleAxis, 0.25, 1) : 1;
      const targetTop = topSpeed * throttle;
      const ratio = clamp(fwd / Math.max(1, topSpeed), 0, 1);
      const torque =
        Math.max(0.28, 1 - 0.68 * ratio) *
        (input.throttleAxis !== undefined ? clamp(input.throttleAxis, 0.35, 1) : 1);
      if (fwd > targetTop) {
        fwd = approach(fwd, targetTop, (spec.accel * 0.45 + surface.drag * 120) * dt);
      } else {
        fwd = Math.min(targetTop, fwd + spec.accel * torque * dt);
      }
    }
  } else if (input.brakeReverse && !input.accelerate) {
    if (fwd > 12) {
      state.braking = true;
      fwd = Math.max(0, fwd - spec.brakeForce * dt);
    } else {
      state.reversing = true;
      fwd = Math.max(-topReverse, fwd - spec.accel * 0.62 * dt);
    }
  } else {
    const coast = (spec.accel * 0.42 + surface.drag * 120) * dt;
    fwd = approach(fwd, 0, coast);
  }

  // Redução suave quando entra em terreno mais pesado acima do limite local
  if (fwd > topSpeed) {
    fwd = approach(fwd, topSpeed, (spec.accel * 0.55 + surface.drag * 180) * dt);
  }

  // 5) Esterçamento realista (modelo bicicleta): só vira em movimento, atenua em alta velocidade, inverte na ré
  const absFwd = Math.abs(fwd);
  const speedFactor = clamp(absFwd / (input.lowSpeedAssist ? 20 : 34), 0, 1);
  const highSpeedDamp = 1 / (1 + Math.pow(absFwd / Math.max(80, spec.maxSpeed), 1.6) * 0.55);
  const dirSign = fwd >= 0 ? 1 : -0.82;
  const angularVel = state.steer * spec.turnRate * speedFactor * highSpeedDamp * dirSign;
  state.angle = wrapAngle(state.angle + angularVel * dt);

  // 6) Aderência lateral e derrapagem controlada
  const lateralGrip = spec.grip * surface.grip * (input.handbrake ? 0.30 : 1);
  lat *= Math.exp(-lateralGrip * 9.5 * dt);
  if (Math.abs(lat) < 0.4 && absFwd < 2) lat = 0;

  const slipRaw = Math.hypot(lat, input.handbrake && absFwd > 15 ? absFwd * 0.45 : 0) / 110;
  state.slip = clamp(slipRaw, 0, 1);

  // 7) Recompõe vetor velocidade no novo ângulo
  const nfx = Math.cos(state.angle);
  const nfy = Math.sin(state.angle);
  const nrx = -nfy;
  const nry = nfx;
  state.vx = nfx * fwd + nrx * lat;
  state.vy = nfy * fwd + nry * lat;
  state.forwardSpeed = fwd;
  state.lateralSpeed = lat;

  // 8) Telemetria (km/h, marcha e RPM)
  const totalSpeed = Math.hypot(state.vx, state.vy);
  state.kmh = Math.round((totalSpeed / 255) * 85);

  if (state.reversing || fwd < -6) {
    state.gear = 'R';
    state.rpm = clamp(0.25 + 0.65 * (absFwd / Math.max(1, spec.reverseSpeed)), 0.15, 1);
  } else if (absFwd < 6 && !input.accelerate) {
    state.gear = 'N';
    state.rpm = 0.15;
  } else {
    const norm = clamp(absFwd / Math.max(1, spec.maxSpeed), 0, 1);
    if (norm < 0.34) {
      state.gear = '1';
      state.rpm = clamp(0.24 + (norm / 0.34) * 0.68, 0.18, 0.96);
    } else if (norm < 0.68) {
      state.gear = '2';
      state.rpm = clamp(0.32 + ((norm - 0.34) / 0.34) * 0.62, 0.28, 0.96);
    } else {
      state.gear = '3';
      state.rpm = clamp(0.38 + ((norm - 0.68) / 0.32) * 0.60, 0.35, 1);
    }
  }

  return state;
}

export function resolveVehicleCollision(
  state: VehiclePhysicsState,
  blocked: { left: boolean; right: boolean; up: boolean; down: boolean },
): number {
  let impact = 0;
  if ((blocked.left && state.vx < 0) || (blocked.right && state.vx > 0)) {
    impact = Math.max(impact, Math.abs(state.vx));
    state.vx = -state.vx * 0.18;
    if (Math.abs(state.vx) < 8) state.vx = 0;
  }
  if ((blocked.up && state.vy < 0) || (blocked.down && state.vy > 0)) {
    impact = Math.max(impact, Math.abs(state.vy));
    state.vy = -state.vy * 0.18;
    if (Math.abs(state.vy) < 8) state.vy = 0;
  }
  if (impact > 0) {
    const fx = Math.cos(state.angle);
    const fy = Math.sin(state.angle);
    state.forwardSpeed = state.vx * fx + state.vy * fy;
    state.lateralSpeed = state.vx * -fy + state.vy * fx;
    state.kmh = Math.round((Math.hypot(state.vx, state.vy) / 255) * 85);
  }
  return impact;
}

/**
 * Converte o joystick 360° (+ pedais opcionais) em direção assistida natural para celular:
 * aponte para o lado em que quer ir e o veículo esterça suavemente até alinhar com o alvo.
 */
export function computeStickDriveInput(
  currentAngle: number,
  stickX: number,
  stickY: number,
  forwardSpeed: number,
  brakeHeld: boolean,
  gasHeld: boolean,
): VehicleInput {
  if (brakeHeld) {
    const sx = Math.abs(stickX) >= 0.1 ? clamp(stickX, -1, 1) : 0;
    return {
      accelerate: false,
      brakeReverse: true,
      steerLeft: sx < -0.1,
      steerRight: sx > 0.1,
      steerAxis: sx,
      handbrake: false,
      lowSpeedAssist: true,
    };
  }

  const mag = Math.hypot(stickX, stickY);
  if (mag < 0.18) {
    return {
      accelerate: gasHeld,
      brakeReverse: false,
      steerLeft: false,
      steerRight: false,
      steerAxis: 0,
      throttleAxis: gasHeld ? 1 : undefined,
      handbrake: false,
      lowSpeedAssist: true,
    };
  }

  const targetAngle = Math.atan2(stickY, stickX);
  const diff = wrapAngle(targetAngle - currentAngle);

  // Parado ou em manobra lenta puxando para trás: engata ré suave na direção do joystick
  if (!gasHeld && Math.abs(diff) > 2.48 && forwardSpeed <= 18) {
    const backDiff = wrapAngle(targetAngle - wrapAngle(currentAngle + Math.PI));
    const revSteer = clamp(-backDiff / 0.6, -1, 1);
    return {
      accelerate: false,
      brakeReverse: true,
      steerLeft: revSteer < -0.1,
      steerRight: revSteer > 0.1,
      steerAxis: revSteer,
      handbrake: false,
      lowSpeedAssist: true,
    };
  }

  const steerAxis = clamp(diff / 0.52, -1, 1);
  let throttleAxis = gasHeld ? 1 : clamp((mag - 0.18) / 0.82, 0.38, 1);
  if (Math.abs(diff) > 1.35 && forwardSpeed > 110) {
    throttleAxis = Math.min(throttleAxis, 0.48);
  }

  return {
    accelerate: true,
    brakeReverse: false,
    steerLeft: steerAxis < -0.15,
    steerRight: steerAxis > 0.15,
    steerAxis,
    throttleAxis,
    handbrake: false,
    lowSpeedAssist: true,
  };
}
