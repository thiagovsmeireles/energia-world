import Phaser from 'phaser';
import { FONT_KEY } from '../art/phaserTextures';
import { isTouchDevice } from '../core/platform';
import { DEPTH } from './depths';

/** Textos e balões do mundo (fonte bitmap pixel original). */

export const PAPER = 0xf6e6c5;
export const WOOD_BORDER = 0x5c2e14;
export const INK_HEX = 0x2b180a;
export const PETROL = 0x0b3c5d;
export const YELLOW = 0xf2b705;

export function pixelText(scene: Phaser.Scene, x: number, y: number, text: string, tint = 0xffffff): Phaser.GameObjects.BitmapText {
  return scene.add.bitmapText(x, y, FONT_KEY, text).setTint(tint);
}

/** Plaquinha de nome sobre a cabeça (fundo escuro translúcido + texto). */
export class NameTag {
  readonly container: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Rectangle;
  private text: Phaser.GameObjects.BitmapText;

  constructor(scene: Phaser.Scene, label: string, tint = 0xffffff, accent = YELLOW) {
    this.text = pixelText(scene, 0, 0, label, tint);
    const w = Math.ceil(this.text.width) + 8, h = 13;
    this.bg = scene.add.rectangle(0, 0, w, h, INK_HEX, 0.78).setOrigin(0.5, 0.5);
    const edge = scene.add.rectangle(0, h / 2 - 1, w, 1, accent, 0.9).setOrigin(0.5, 0.5);
    this.text.setOrigin(0.5, 0.5).setPosition(0, 0);
    this.container = scene.add.container(0, 0, [this.bg, edge, this.text]);
  }

  setPosition(x: number, y: number) {
    this.container.setPosition(Math.round(x), Math.round(y));
    this.container.setDepth(DEPTH.nameTag + y / 100);
  }

  setVisible(v: boolean) {
    this.container.setVisible(v);
  }

  destroy() {
    this.container.destroy();
  }
}

/** Balão de fala com cauda, sobre uma entidade. Várias linhas com quebra automática. */
export class Bubble {
  private container: Phaser.GameObjects.Container | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(private scene: Phaser.Scene) {}

  show(text: string, x: number, y: number, ms = 3800) {
    this.hide();
    const t = pixelText(this.scene, 0, 0, text, INK_HEX).setMaxWidth(132).setOrigin(0, 0);
    const w = Math.ceil(t.width) + 10, h = Math.ceil(t.height) + 8;
    const g = this.scene.add.graphics();
    g.fillStyle(INK_HEX, 1).fillRect(-w / 2 - 1, -h - 1, w + 2, h + 2);
    g.fillStyle(PAPER, 1).fillRect(-w / 2, -h, w, h);
    g.fillStyle(YELLOW, 1).fillRect(-w / 2, -h, 2, h);
    g.fillStyle(INK_HEX, 1).fillTriangle(-4, 1, 4, 1, 0, 6);
    g.fillStyle(PAPER, 1).fillTriangle(-3, 0, 3, 0, 0, 4);
    t.setPosition(-w / 2 + 6, -h + 4);
    this.container = this.scene.add.container(Math.round(x), Math.round(y), [g, t]).setDepth(DEPTH.bubble);
    this.timer = this.scene.time.delayedCall(ms, () => this.hide());
  }

  move(x: number, y: number) {
    this.container?.setPosition(Math.round(x), Math.round(y));
  }

  isShowing() {
    return this.container !== null;
  }

  hide() {
    this.timer?.remove(false);
    this.timer = null;
    this.container?.destroy();
    this.container = null;
  }
}

/** Dica de interação ("E  Falar com …" no PC; sem tecla no celular). */
export class PromptView {
  private container: Phaser.GameObjects.Container;
  private text: Phaser.GameObjects.BitmapText;
  private bg: Phaser.GameObjects.Rectangle;
  private border: Phaser.GameObjects.Rectangle;
  private key: Phaser.GameObjects.Rectangle;
  private keyText: Phaser.GameObjects.BitmapText;
  private current = '';
  private lastTouch = false;

  constructor(scene: Phaser.Scene) {
    this.border = scene.add.rectangle(-1, 0, 12, 17, WOOD_BORDER, 1).setOrigin(0, 0.5);
    this.bg = scene.add.rectangle(0, 0, 10, 15, PAPER, 0.96).setOrigin(0, 0.5);
    this.key = scene.add.rectangle(2, 0, 11, 11, YELLOW, 1).setOrigin(0, 0.5);
    this.keyText = pixelText(scene, 7.5, 0, 'E', INK_HEX).setOrigin(0.5, 0.5);
    this.text = pixelText(scene, 17, 0, '', INK_HEX).setOrigin(0, 0.5);
    this.container = scene.add
      .container(0, 0, [this.border, this.bg, this.key, this.keyText, this.text])
      .setDepth(DEPTH.prompt)
      .setVisible(false);
  }

  show(label: string, x: number, y: number) {
    const touch = isTouchDevice();
    if (label !== this.current || touch !== this.lastTouch) {
      this.current = label;
      this.lastTouch = touch;
      this.text.setText(label);
      this.key.setVisible(!touch);
      this.keyText.setVisible(!touch);
      this.text.setX(touch ? 6 : 17);
      const innerW = Math.ceil(this.text.width) + (touch ? 12 : 22);
      this.bg.setSize(innerW, 15);
      this.border.setSize(innerW + 2, 17);
    }
    const w = this.bg.width;
    this.container.setPosition(Math.round(x - w / 2), Math.round(y));
    this.container.setVisible(true);
  }

  hide() {
    this.container.setVisible(false);
    this.current = '';
  }

  destroy() {
    this.container.destroy();
  }
}
