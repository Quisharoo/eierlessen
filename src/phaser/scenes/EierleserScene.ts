import Phaser from 'phaser';
import type { EierleserState, GameRuntimeState } from '../../game/simulation/state';
import {
  beginEierleserDrag,
  getEierleserAimPreview,
  releaseEierleserDrag,
  updateEierleserDrag,
  updateEierleserState,
} from '../../game/simulation/systems/eierleserSystem';

type Hooks = {
  onFrame: (state: GameRuntimeState) => void;
  onFinish: (state: GameRuntimeState) => void;
};

export class EierleserScene extends Phaser.Scene {
  private readonly state: EierleserState;
  private readonly hooks: Hooks;
  private effects?: Phaser.GameObjects.Graphics;
  private sky?: Phaser.GameObjects.TileSprite;
  private hills?: Phaser.GameObjects.TileSprite;
  private road?: Phaser.GameObjects.TileSprite;
  private catcher?: Phaser.GameObjects.Image;
  private catcherBasket?: Phaser.GameObjects.Image;
  private thrower?: Phaser.GameObjects.Image;
  private currentEgg?: Phaser.GameObjects.Image;
  private rackEggs: Phaser.GameObjects.Image[] = [];
  private flyingEggs = new Map<number, Phaser.GameObjects.Image>();
  private stalls: Phaser.GameObjects.Image[] = [];
  private finished = false;

  constructor(state: EierleserState, hooks: Hooks) {
    super('eierleser');
    this.state = state;
    this.hooks = hooks;
  }

  create() {
    const width = this.scale.width;
    const height = this.scale.height;

    this.sky = this.add.tileSprite(0, 0, width, height * 0.35, 'skyUrl').setOrigin(0);
    this.hills = this.add.tileSprite(0, height * 0.12, width, height * 0.26, 'hillsUrl').setOrigin(0);
    this.road = this.add.tileSprite(width * 0.14, 0, width * 0.72, height, 'terrainStoneMiddleUrl').setOrigin(0);
    this.effects = this.add.graphics();

    this.catcher = this.add.image(width * 0.5, height * 0.22, 'charYellowWalkAUrl').setOrigin(0.5, 1);
    this.catcherBasket = this.add.image(width * 0.5, height * 0.25, 'basketSprite').setOrigin(0.5, 0.5);
    this.thrower = this.add.image(width * 0.5, height * 0.84, 'charBlueIdleUrl').setOrigin(0.5, 1);
    this.currentEgg = this.add.image(width * 0.5, height * 0.74, 'eggSprite').setOrigin(0.5, 0.5);

    for (let i = 0; i < 4; i += 1) {
      const stall = this.add.image(0, 0, i % 2 === 0 ? 'flagYellowUrl' : 'flagGreenUrl').setOrigin(0.5, 1);
      this.stalls.push(stall);
    }

    for (let i = 0; i < 12; i += 1) {
      const egg = this.add.image(0, 0, 'eggSprite').setOrigin(0.5, 0.5);
      egg.setVisible(false);
      this.rackEggs.push(egg);
    }

    this.finished = false;
    this.scale.on('resize', this.handleResize, this);
    this.handleResize();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      beginEierleserDrag(this.state, pointer.x / this.scale.width, pointer.y / this.scale.height);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      updateEierleserDrag(this.state, pointer.x / this.scale.width, pointer.y / this.scale.height);
    });
    this.input.on('pointerup', () => {
      releaseEierleserDrag(this.state);
    });
  }

  update(_: number, delta: number) {
    updateEierleserState(this.state, delta);
    this.renderWorld();
    this.hooks.onFrame(this.state);

    if (this.state.shake > 0) {
      this.cameras.main.setScroll(
        (Math.random() - 0.5) * this.state.shake * 20,
        (Math.random() - 0.5) * this.state.shake * 16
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

    this.sky?.setSize(width, height * 0.35);
    this.hills?.setPosition(0, height * 0.14).setSize(width, height * 0.3);
    this.road?.setPosition(width * 0.14, 0).setSize(width * 0.72, height);

    this.stalls.forEach((stall, index) => {
      stall.setPosition(width * (0.16 + index * 0.22), height * 0.16);
      stall.setScale((width / 900) * 0.26);
    });
  }

  private renderWorld() {
    if (!this.effects || !this.catcher || !this.catcherBasket || !this.thrower || !this.currentEgg || !this.road) {
      return;
    }

    const g = this.effects;
    const width = this.scale.width;
    const height = this.scale.height;
    const roadLeft = width * 0.12;
    const roadWidth = width * 0.76;
    const catcherX = this.state.catcherX * width;
    const catcherY = height * 0.25;
    const throwX = this.state.currentEggX * width;
    const throwY = height * this.state.currentEggY;

    this.road.tilePositionY = this.time.now * 0.08;
    this.catcher.setTexture(Math.sin(this.time.now * 0.02) > 0 ? 'charYellowWalkAUrl' : 'charYellowWalkBUrl');
    this.catcher.setPosition(catcherX, catcherY);
    this.catcher.setScale((width / 900) * 0.22);

    this.catcherBasket.setPosition(catcherX, catcherY + 18);
    this.catcherBasket.setScale((width / 900) * 0.54, (width / 900) * 0.42);

    this.thrower.setTexture(this.state.isDragging ? 'charBlueWalkAUrl' : 'charBlueIdleUrl');
    this.thrower.setPosition(width * 0.5, throwY + 60);
    this.thrower.setScale((width / 900) * 0.24);

    this.currentEgg.setPosition(throwX, throwY);
    this.currentEgg.setVisible(this.state.eggReady);
    this.currentEgg.setScale(this.state.isDragging ? 0.5 : 0.42);
    this.currentEgg.setAlpha(this.state.isDragging ? 0.92 : 0.78);

    g.clear();
    g.fillStyle(0x69b854, 1);
    g.fillRect(0, height * 0.28, width, height * 0.72);
    g.fillStyle(0xf7db8d, 0.78);
    g.fillCircle(width * 0.82, height * 0.12, 26);
    g.fillStyle(0xffffff, 0.14);
    for (let y = 0; y < height; y += 54) {
      g.fillRect(width * 0.49, y, 6, 28);
    }

    g.lineStyle(3, 0xffffff, 0.24 + Math.max(0, this.state.targetGlow) * 0.6);
    g.strokeCircle(catcherX, catcherY + 8, 34);
    g.strokeCircle(catcherX, catcherY + 8, 20);
    g.fillStyle(0x000000, 0.14);
    g.fillEllipse(catcherX, catcherY + 28, 48, 12);
    g.fillEllipse(throwX, throwY + 20, 28, 10);

    const preview = getEierleserAimPreview(this.state);
    if (preview) {
      const targetX = preview.targetX * width;
      const targetY = preview.targetY * height;
      const lineColor =
        preview.rating === 'perfect' ? 0xfff7bf :
        preview.rating === 'great' ? 0xb9f271 :
        preview.rating === 'ok' ? 0xffffff : 0xf0a25f;

      g.lineStyle(2, lineColor, 0.76);
      const points = [];
      for (let i = 0; i <= 12; i += 1) {
        const t = i / 12;
        const x = Phaser.Math.Linear(throwX, targetX, t);
        const y = Phaser.Math.Linear(throwY, targetY, t) - height * 0.16 * t * (1 - t);
        points.push(new Phaser.Math.Vector2(x, y));
      }
      g.strokePoints(points, false, false);
      g.fillStyle(lineColor, 0.22);
      g.fillCircle(targetX, targetY, preview.rating === 'perfect' ? 18 : 13);
    }

    const activeEggs = new Set<number>();
    for (const egg of this.state.flyingEggs) {
      activeEggs.add(egg.id);
      let sprite = this.flyingEggs.get(egg.id);
      if (!sprite) {
        sprite = this.add.image(0, 0, 'eggSprite').setOrigin(0.5, 0.5);
        sprite.setDepth(12);
        this.flyingEggs.set(egg.id, sprite);
      }

      const t = egg.progress;
      const x = Phaser.Math.Linear(egg.startX * width, egg.targetX * width, t);
      const y = Phaser.Math.Linear(egg.startY * height, egg.targetY * height, t) - height * 0.16 * t * (1 - t);
      sprite.setPosition(x, y);
      sprite.setRotation(t * Math.PI * 1.3);
      sprite.setScale(0.36 + Math.sin(t * Math.PI) * 0.08);

      g.fillStyle(0x000000, 0.12);
      g.fillEllipse(egg.targetX * width, egg.targetY * height + 16, 24, 8);
    }

    for (const [id, sprite] of this.flyingEggs) {
      if (!activeEggs.has(id)) {
        sprite.destroy();
        this.flyingEggs.delete(id);
      }
    }

    this.updateRack(width, height);

    for (const particle of this.state.particles) {
      g.fillStyle(particle.color, particle.life * 1.8);
      if (this.state.impactType === 'break') {
        const px = particle.xNorm * width;
        const py = particle.yNorm * height;
        g.fillTriangle(px - 3, py + 2, px + 2, py - 4, px + 4, py + 3);
      } else {
        g.fillCircle(particle.xNorm * width, particle.yNorm * height, 4);
      }
    }

    if (this.state.impactFlash > 0.06) {
      if (this.state.impactType === 'catch') {
        g.fillStyle(0xb9f271, this.state.impactFlash * 0.3);
        g.fillCircle(catcherX, catcherY + 8, 34);
      } else if (this.state.impactType === 'break') {
        g.fillStyle(0xf0a25f, this.state.impactFlash * 0.34);
        g.fillCircle(catcherX, catcherY + 10, 32);
      }
    }
  }

  private updateRack(width: number, height: number) {
    const visibleEggs = Math.min(12, this.state.eggsCompleted);
    this.rackEggs.forEach((egg, index) => {
      if (index >= visibleEggs) {
        egg.setVisible(false);
        return;
      }
      const row = Math.floor(index / 4);
      const col = index % 4;
      egg.setVisible(true);
      egg.setPosition(width * 0.845 + col * 18, height * 0.19 + row * 16);
      egg.setScale(0.22);
    });
  }
}
