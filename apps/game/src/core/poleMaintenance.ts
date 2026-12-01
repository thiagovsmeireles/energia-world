import { POLE_DEFECTS } from '@energia/game-core';
import { gameEvents } from './events';

const REPAIRED_KEY = 'energia.poles.repaired.v1';
const INSPECTED_KEY = 'energia.poles.inspected.v1';

function readSet(key: string): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeSet(key: string, set: Set<string>) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify([...set]));
    }
  } catch {
    /* ignore */
  }
}

const repairedSet = readSet(REPAIRED_KEY);
const inspectedSet = readSet(INSPECTED_KEY);

export function isPoleRepaired(poleId: string): boolean {
  return repairedSet.has(poleId);
}

export function isPoleInspected(poleId: string): boolean {
  return inspectedSet.has(poleId) || repairedSet.has(poleId);
}

export function markPoleInspected(poleId: string) {
  inspectedSet.add(poleId);
  writeSet(INSPECTED_KEY, inspectedSet);
}

export function markPoleRepaired(poleId: string, poleCode: string, defectId: string) {
  repairedSet.add(poleId);
  inspectedSet.add(poleId);
  writeSet(REPAIRED_KEY, repairedSet);
  writeSet(INSPECTED_KEY, inspectedSet);
  gameEvents.emit('pole:repaired', { poleId, poleCode, defectId });
}

export function maintenanceSummary(): { repaired: number; inspected: number; catalogDefects: number } {
  return {
    repaired: repairedSet.size,
    inspected: inspectedSet.size,
    catalogDefects: POLE_DEFECTS.length,
  };
}

export function resetPoleMaintenanceForTests() {
  repairedSet.clear();
  inspectedSet.clear();
  writeSet(REPAIRED_KEY, repairedSet);
  writeSet(INSPECTED_KEY, inspectedSet);
}
