import Phaser from 'phaser';
import type { EierleserState, FangerState, GameRuntimeState, LauferState } from '../game/simulation/state';
import { BootScene } from './scenes/BootScene';
import { EierleserScene } from './scenes/EierleserScene';
import { FangerScene } from './scenes/FangerScene';
import { LauferScene } from './scenes/LauferScene';

export function createGame(
  parent: string,
  states: {
    fanger: FangerState;
    laufer: LauferState;
    eierleser: EierleserState;
  },
  hooks: {
    onFrame: (state: GameRuntimeState) => void;
    onFinish: (state: GameRuntimeState) => void;
  }
) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0b1317',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    scene: [
      new BootScene(),
      new FangerScene(states.fanger, hooks),
      new LauferScene(states.laufer, hooks),
      new EierleserScene(states.eierleser, hooks),
    ],
  });
}
