import Phaser from 'phaser';
import type { FangerState, GameRuntimeState } from '../../game/simulation/state';
import { setFangerTarget, updateFangerState } from '../../game/simulation/systems/fangerSystem';

type Hooks = {
  onFrame: (state: GameRuntimeState) => void;
  onFinish: (state: GameRuntimeState) => void;
};

export class FangerScene extends Phaser.Scene {
  private readonly state: FangerState;
  private readonly hooks: Hooks;
  private effects?: Phaser.GameObjects.Graphics;
  private sky?: Phaser.GameObjects.TileSprite;
  private trees?: Phaser.GameObjects.TileSprite;
  private road?: Phaser.GameObjects.TileSprite;
  private crowd: Phaser.GameObjects.Image[] = [];
  private announcer?: Phaser.GameObjects.Image;
  private topBasket?: Phaser.GameObjects.Image;
  private catcher?: Phaser.GameObjects.Image;
  private basket?: Phaser.GameObjects.Image;
  private eggSprites = new Map<number, Phaser.GameObjects.Image>();
  private finished = false;

  constructor(state: FangerState, hooks: Hooks) {
    super('fanger');
    this.state = state;
    this.hooks = hooks;
  }

  create() {
    const width = this.scale.width;
    const height = this.scale.height;

    this.sky = this.add.tileSprite(0, 0, width, height * 0.32, 'skyUrl').setOrigin(0);
    this.trees = this.add.tileSprite(0, height * 0.18, width, height * 0.22, 'treesUrl').setOrigin(0);
    this.road = this.add.tileSprite(0, height * 0.2, width, height * 0.8, 'terrainStoneMiddleUrl').setOrigin(0);
    this.effects = this.add.graphics();

    this.announcer = this.add.image(width * 0.5, height * 0.14, 'charYellowFrontUrl').setOrigin(0.5, 1);
    this.topBasket = this.add.image(width * 0.5, height * 0.18, 'basketSprite').setOrigin(0.5, 0.5);
    this.catcher = this.add.image(width * 0.5, height * 0.82, 'charGreenWalkAUrl').setOrigin(0.5, 1);
    this.basket = this.add.image(width * 0.5, height * 0.84, 'basketSprite').setOrigin(0.5, 0.5);

    for (let i = 0; i < 10; i += 1) {
      const shirtKey = i % 2 === 0 ? 'charPurpleFrontUrl' : 'charYellowFrontUrl';
      const sprite = this.add.image(0, 0, shirtKey).setOrigin(0.5, 1);
      this.crowd.push(sprite);
    }

    this.finished = false;
    this.scale.on('resize', this.handleResize, this);
    this.handleResize();

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      setFangerTarget(this.state, pointer.x / this.scale.width);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      setFangerTarget(this.state, pointer.x / this.scale.width);
    });
  }

  update(_: number, delta: number) {
    updateFangerState(this.state, delta);
    this.renderWorld();
    this.hooks.onFrame(this.state);
    if (this.state.shake > 0) {
      this.cameras.main.setScroll(
        (Math.random() - 0.5) * this.state.shake * 18,
        (Math.random() - 0.5) * this.state.shake * 18
      );
    } else {
      this.cameras.main.setScroll(0, 0);
    }
    if (!this.finished && (this.state.status === 'won' || this.state.status === 'lost')) {
      this.finished = true;
      this.hooks.onFinish(this.state);
      this.scene.pause();
    }
  }

  private handleResize() {
    const width = this.scale.width;
    const height = this.scale.height;
    this.cameras.main.setViewport(0, 0, width, height);

    this.sky?.setSize(width, height * 0.34);
    this.trees?.setPosition(0, height * 0.2).setSize(width, height * 0.24);
    this.road?.setPosition(width * 0.13, 0).setSize(width * 0.74, height);

    this.announcer?.setPosition(width * 0.5, height * 0.15).setScale((width / 900) * 0.22);
    this.topBasket?.setPosition(width * 0.5, height * 0.19).setScale((width / 900) * 0.78, (width / 900) * 0.52);

    this.crowd.forEach((sprite, index) => {
      const side = index < 5 ? 0.06 : 0.94;
      const row = index % 5;
      sprite.setPosition(width * side, height * (0.34 + row * 0.11));
      sprite.setScale((width / 900) * 0.12);
      sprite.setFlipX(index >= 5);
      sprite.setAlpha(0.78);
    });
  }

  private renderWorld() {
    if (!this.effects || !this.road || !this.catcher || !this.basket) return;

    const g = this.effects;
    const width = this.scale.width;
    const height = this.scale.height;
    const roadLeft = width * 0.13;
    const roadWidth = width * 0.74;
    const catchY = height * 0.84;
    const basketX = roadLeft + roadWidth * this.state.basketX;
    const basketWidth = roadWidth * this.state.basketWidth;

    this.road.tilePositionY = this.time.now * 0.12;

    this.catcher.setTexture(Math.sin(this.time.now * 0.02) > 0 ? 'charGreenWalkAUrl' : 'charGreenWalkBUrl');
    this.catcher.setPosition(basketX, catchY - 8);
    this.catcher.setScale((width / 900) * 0.24);

    this.basket.setPosition(basketX, catchY + 8);
    this.basket.setScale((basketWidth / 96) * 1.06, (width / 900) * 0.58);

    const flashAlpha = Math.max(0, this.state.catchFlash * 2.4);

    g.clear();
    g.fillStyle(0x6fbf5a, 1);
    g.fillRect(0, height * 0.2, roadLeft, height * 0.8);
    g.fillRect(roadLeft + roadWidth, height * 0.2, width - roadLeft - roadWidth, height * 0.8);
    g.fillStyle(0xf3dfa1, 0.8);
    g.fillCircle(width * 0.8, height * 0.12, 26);
    g.fillStyle(0xffffff, 0.17);
    for (let y = 30; y < height; y += 64) {
      g.fillRect(width / 2 - 4, y, 8, 28);
    }
    g.fillStyle(0x000000, 0.18);
    g.fillEllipse(basketX, catchY + 20, basketWidth * 0.9, 14);

    if (flashAlpha > 0) {
      g.fillStyle(0xb9f271, flashAlpha);
      g.fillCircle(basketX, catchY - 8, basketWidth * 0.7);
    }

    const activeEggs = new Set<number>();
    for (const egg of this.state.eggs) {
      if (egg.resolved) continue;
      activeEggs.add(egg.id);
      let sprite = this.eggSprites.get(egg.id);
      if (!sprite) {
        sprite = this.add.image(0, 0, 'eggSprite').setOrigin(0.5, 0.5);
        sprite.setDepth(12);
        this.eggSprites.set(egg.id, sprite);
      }

      const x = roadLeft + roadWidth * egg.xNorm;
      const y = height * egg.yNorm;
      const shadowScale = Phaser.Math.Clamp(y / catchY, 0.2, 1);

      sprite.setPosition(x, y);
      sprite.setRotation(egg.rotation);
      sprite.setScale(0.38 + shadowScale * 0.2);

      g.fillStyle(0x000000, 0.16);
      g.fillEllipse(x, catchY + 18, 20 + shadowScale * 18, 8 + shadowScale * 7);
    }

    for (const [id, sprite] of this.eggSprites) {
      if (!activeEggs.has(id)) {
        sprite.destroy();
        this.eggSprites.delete(id);
      }
    }

    for (const particle of this.state.particles) {
      g.fillStyle(particle.color, particle.life * 1.8);
      g.fillCircle(roadLeft + roadWidth * particle.xNorm, height * particle.yNorm, 4);
    }
  }
}
