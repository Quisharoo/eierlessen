import Phaser from 'phaser';
import { imageAssets } from '../assets';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    Object.entries(imageAssets).forEach(([key, url]) => {
      this.load.image(key, url);
    });
  }

  create() {
    this.cameras.main.setBackgroundColor('#0b1317');

    const egg = this.make.graphics({ x: 0, y: 0, add: false });
    egg.fillStyle(0xfff6dd, 1);
    egg.fillEllipse(18, 21, 20, 26);
    egg.lineStyle(2, 0xe0d2b0, 1);
    egg.strokeEllipse(18, 21, 20, 26);
    egg.generateTexture('eggSprite', 36, 42);
    egg.destroy();

    const basket = this.make.graphics({ x: 0, y: 0, add: false });
    basket.fillStyle(0x8b5a2b, 1);
    basket.fillRoundedRect(4, 18, 88, 32, 10);
    basket.fillStyle(0xa86c34, 1);
    basket.fillRect(10, 24, 76, 8);
    basket.fillRect(10, 36, 76, 8);
    basket.lineStyle(3, 0x6d431f, 1);
    basket.strokeRoundedRect(4, 18, 88, 32, 10);
    basket.generateTexture('basketSprite', 96, 64);
    basket.destroy();
  }
}
