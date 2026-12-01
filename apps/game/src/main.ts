import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { InteriorScene } from './scenes/InteriorScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldScene } from './scenes/WorldScene';
import { mountGameShell } from './ui/shell/app';

/**
 * Ponto de entrada do cliente. Phaser com pixel art (sem suavização), pixels arredondados e escala
 * responsiva (RESIZE: o canvas preenche a janela; o zoom da câmera é inteiro para manter a nitidez).
 */
mountGameShell();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0a141c',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%', autoCenter: Phaser.Scale.NO_CENTER },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
  input: { keyboard: { capture: [Phaser.Input.Keyboard.KeyCodes.UP, Phaser.Input.Keyboard.KeyCodes.DOWN, Phaser.Input.Keyboard.KeyCodes.LEFT, Phaser.Input.Keyboard.KeyCodes.RIGHT, Phaser.Input.Keyboard.KeyCodes.SPACE] } },
  scene: [BootScene, TitleScene, WorldScene, InteriorScene],
});

export default game;
