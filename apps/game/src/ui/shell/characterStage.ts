import type { CharacterAppearance, Direction } from '@energia/shared';
import { generateCharacterFrame } from '../../art/character/draw';
import { CHAR_ANIMS, CHAR_FEET_Y, CHAR_H, CHAR_W, type CharAnim } from '../../art/character/layout';
import type { MemoryRaster } from '../../art/raster';
import { pedestal, stageBackdrop } from '../theme/frames';
import { paintRaster } from '../theme/pixelCanvas';
import { button, el } from './dom';
import { pixelIcon } from './pixelIcons';

/**
 * Palco da tela "Meu personagem": mostra o personagem REAL gerado pelo mesmo gerador de arte do mundo
 * (art/character), em escala inteira e nítido, animado (parado/andando), com botões para girar nas 4 direções.
 */

export const STAGE_W = 72;
export const STAGE_H = 68;
const FEET_Y = 56;

/** Ordem de giro: de frente → lado esquerdo → de costas → lado direito. */
export const STAGE_DIRS: readonly Direction[] = ['down', 'left', 'up', 'right'];
export const DIR_LABEL: Record<Direction, string> = {
  down: 'De frente',
  left: 'Olhando à esquerda',
  up: 'De costas',
  right: 'Olhando à direita',
};

export interface CharacterStage {
  element: HTMLElement;
  setAppearance(a: CharacterAppearance): void;
  setDirection(d: Direction): void;
  direction(): Direction;
  walking(): boolean;
  setWalking(v: boolean): void;
  destroy(): void;
}

export function createCharacterStage(initial: CharacterAppearance): CharacterStage {
  let appearance = initial;
  let dir: Direction = 'down';
  let walking = false;
  let raf = 0;
  let start = performance.now();
  let lastKey = '';
  const frames = new Map<string, MemoryRaster>();
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const backdrop = stageBackdrop();
  const base = pedestal();

  const canvas = el('canvas', { class: 'ew-stage-canvas' });
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  canvas.setAttribute('role', 'img');
  const updateLabel = () => canvas.setAttribute('aria-label', `Prévia do personagem — ${DIR_LABEL[dir].toLowerCase()}${walking ? ', andando' : ', parado'}`);

  const frameFor = (anim: CharAnim, i: number): MemoryRaster => {
    const key = `${dir}:${anim}:${i}`;
    let f = frames.get(key);
    if (!f) {
      f = generateCharacterFrame(appearance, dir, anim, i);
      frames.set(key, f);
    }
    return f;
  };

  const draw = (now: number) => {
    const anim: CharAnim = walking ? 'walk' : 'idle';
    const def = CHAR_ANIMS[anim];
    const index = reduceMotion ? 0 : Math.floor(((now - start) / 1000) * def.frameRate) % def.count;
    const key = `${dir}:${anim}:${index}`;
    if (key === lastKey) return;
    lastKey = key;
    paintRaster(canvas, backdrop, 0, 0, true);
    paintRaster(canvas, base, Math.round((STAGE_W - base.width) / 2), FEET_Y - 6, false);
    paintRaster(canvas, frameFor(anim, index), Math.round((STAGE_W - CHAR_W) / 2), FEET_Y - CHAR_FEET_Y, false);
  };

  const loop = (now: number) => {
    draw(now);
    raf = requestAnimationFrame(loop);
  };

  // controles
  const stage = el('div', { class: 'ew-stage' });
  stage.append(canvas);
  const dirLabel = el('p', { class: 'ew-stage-dir', text: DIR_LABEL[dir] });
  dirLabel.setAttribute('aria-live', 'polite');
  stage.append(dirLabel);

  const rotate = (delta: number) => {
    const i = STAGE_DIRS.indexOf(dir);
    setDirection(STAGE_DIRS[(i + delta + STAGE_DIRS.length) % STAGE_DIRS.length]!);
  };
  const left = button('', () => rotate(-1), { class: 'ew-btn--small', ariaLabel: 'Girar personagem para a esquerda', title: 'Girar para a esquerda' });
  left.dataset.testid = 'rotate-left';
  left.append(pixelIcon('arrow-left', 16), el('span', { text: 'Girar' }));
  const right = button('', () => rotate(1), { class: 'ew-btn--small', ariaLabel: 'Girar personagem para a direita', title: 'Girar para a direita' });
  right.dataset.testid = 'rotate-right';
  right.append(el('span', { text: 'Girar' }), pixelIcon('arrow-right', 16));
  const walk = button('Andar', () => setWalking(!walking), { class: 'ew-btn--small', ariaLabel: 'Alternar entre parado e andando' });
  walk.dataset.testid = 'stage-walk';
  walk.setAttribute('aria-pressed', 'false');

  const controls = el('div', { class: 'ew-stage-controls' }, left, walk, right);
  const element = el('div', { class: 'ew-stage-wrap' }, stage, controls);

  // setas do teclado giram a prévia quando o palco tem foco
  stage.tabIndex = 0;
  stage.setAttribute('aria-label', 'Palco do personagem. Use as setas esquerda e direita para girar.');
  stage.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); ev.stopPropagation(); rotate(-1); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); ev.stopPropagation(); rotate(1); }
  });

  function setDirection(d: Direction) {
    dir = d;
    lastKey = '';
    dirLabel.textContent = DIR_LABEL[d];
    element.dataset.dir = d;
    updateLabel();
    draw(performance.now());
  }
  function setWalking(v: boolean) {
    walking = v;
    lastKey = '';
    walk.textContent = v ? 'Parar' : 'Andar';
    walk.setAttribute('aria-pressed', String(v));
    element.dataset.walking = String(v);
    updateLabel();
    start = performance.now();
    draw(performance.now());
  }

  element.dataset.dir = dir;
  element.dataset.walking = 'false';
  updateLabel();
  draw(performance.now());
  raf = requestAnimationFrame(loop);

  return {
    element,
    setAppearance(a) {
      appearance = a;
      frames.clear();
      lastKey = '';
      draw(performance.now());
    },
    setDirection,
    direction: () => dir,
    walking: () => walking,
    setWalking,
    destroy() {
      cancelAnimationFrame(raf);
    },
  };
}

export { CHAR_H };
