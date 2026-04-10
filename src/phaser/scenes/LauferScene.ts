import Phaser from 'phaser';
import type { GameRuntimeState, LauferState, RunnerObstacle } from '../../game/simulation/state';
import {
  triggerLauferDuck,
  triggerLauferJump,
  updateLauferState,
} from '../../game/simulation/systems/lauferSystem';

type Hooks = {
  onFrame: (state: GameRuntimeState) => void;
  onFinish: (state: GameRuntimeState) => void;
};

type CrowdSprite = {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  nearTrack: boolean;
};

export class LauferScene extends Phaser.Scene {
  private readonly state: LauferState;
  private readonly hooks: Hooks;
  private effects?: Phaser.GameObjects.Graphics;
  private sky?: Phaser.GameObjects.TileSprite;
  private hills?: Phaser.GameObjects.TileSprite;
  private trees?: Phaser.GameObjects.TileSprite;
  private clouds?: Phaser.GameObjects.TileSprite;
  private road?: Phaser.GameObjects.TileSprite;
  private grass?: Phaser.GameObjects.TileSprite;
  private player?: Phaser.GameObjects.Image;
  private finishFlag?: Phaser.GameObjects.Image;
  private crowd: CrowdSprite[] = [];
  private props: Phaser.GameObjects.Image[] = [];
  private obstacleSprites = new Map<number, Phaser.GameObjects.Image>();
  private touchStartY = 0;
  private touchStartTime = 0;
  private finished = false;

  constructor(state: LauferState, hooks: Hooks) {
    super('laufer');
    this.state = state;
    this.hooks = hooks;
  }

  create() {
    const width = this.scale.width;
    const height = this.scale.height;

    this.sky = this.add.tileSprite(0, 0, width, height, 'skyUrl').setOrigin(0);
    this.hills = this.add.tileSprite(0, height * 0.08, width, height * 0.42, 'hillsUrl').setOrigin(0);
    this.trees = this.add.tileSprite(0, height * 0.16, width, height * 0.38, 'treesUrl').setOrigin(0);
    this.clouds = this.add.tileSprite(0, 18, width, height * 0.24, 'cloudsUrl').setOrigin(0).setAlpha(0.9);
    this.grass = this.add.tileSprite(0, height * 0.62, width, height * 0.38, 'terrainGrassMiddleUrl').setOrigin(0);
    this.road = this.add.tileSprite(0, height * 0.65, width, height * 0.1, 'terrainStoneMiddleUrl').setOrigin(0);
    this.effects = this.add.graphics();

    this.player = this.add.image(width * 0.22, height * 0.56, 'charBlueIdleUrl').setOrigin(0.5, 1);
    this.finishFlag = this.add.image(width * 0.9, height * 0.58, 'flagGreenUrl').setOrigin(0.5, 1);

    this.createCrowd();
    this.createProps();

    this.finished = false;
    this.scale.on('resize', this.handleResize, this);
    this.handleResize();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.touchStartY = pointer.y;
      this.touchStartTime = this.time.now;
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const dy = this.touchStartY - pointer.y;
      const dt = this.time.now - this.touchStartTime;
      if (dy > 36 || dt < 240) {
        triggerLauferJump(this.state);
      } else if (dy < -36) {
        triggerLauferDuck(this.state);
      }
    });

    this.input.keyboard?.on('keydown-SPACE', () => triggerLauferJump(this.state));
    this.input.keyboard?.on('keydown-UP', () => triggerLauferJump(this.state));
    this.input.keyboard?.on('keydown-DOWN', () => triggerLauferDuck(this.state));
  }

  update(_: number, delta: number) {
    updateLauferState(this.state, delta);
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

  private createCrowd() {
    const shirtKeys = ['charYellowFrontUrl', 'charPurpleFrontUrl'] as const;
    for (let i = 0; i < 8; i += 1) {
      const nearTrack = i < 4;
      const sprite = this.add.image(0, 0, shirtKeys[i % shirtKeys.length]).setOrigin(0.5, 1);
      sprite.setAlpha(nearTrack ? 0.9 : 0.62);
      this.crowd.push({
        sprite,
        x: 0.08 + (i % 4) * 0.12 + (nearTrack ? 0.02 : 0.42),
        y: nearTrack ? 0.63 + (i % 2) * 0.01 : 0.76 + (i % 2) * 0.02,
        nearTrack,
      });
    }
  }

  private createProps() {
    const propKeys = ['bushUrl', 'rockUrl', 'hillTileUrl', 'hillTopUrl', 'grassUrl', 'signRightUrl'] as const;
    for (let i = 0; i < 10; i += 1) {
      const sprite = this.add.image(0, 0, propKeys[i % propKeys.length]).setOrigin(0.5, 1);
      this.props.push(sprite);
    }
  }

  private handleResize() {
    const width = this.scale.width;
    const height = this.scale.height;
    this.cameras.main.setViewport(0, 0, width, height);

    this.sky?.setSize(width, height);
    this.hills?.setPosition(0, height * 0.06).setSize(width, height * 0.44);
    this.trees?.setPosition(0, height * 0.16).setSize(width, height * 0.42);
    this.clouds?.setPosition(0, height * 0.04).setSize(width, height * 0.2);
    this.grass?.setPosition(0, height * 0.61).setSize(width, height * 0.39);
    this.road?.setPosition(0, height * 0.655).setSize(width, height * 0.105);

    this.crowd.forEach((member) => {
      member.sprite.setPosition(width * member.x, height * member.y);
      member.sprite.setScale((member.nearTrack ? 0.15 : 0.12) * (width / 900));
    });

    this.props.forEach((prop, index) => {
      const lane = index % 2;
      const xNorm = 0.1 + (index / this.props.length) * 0.88;
      const yNorm = lane === 0 ? 0.64 : 0.86;
      prop.setPosition(width * xNorm, height * yNorm);
      prop.setScale((lane === 0 ? 0.24 : 0.18) * (width / 900));
      prop.setAlpha(lane === 0 ? 0.92 : 0.65);
      prop.setDepth(lane === 0 ? 8 : 2);
    });
  }

  private renderWorld() {
    if (!this.effects || !this.player || !this.finishFlag || !this.clouds || !this.hills || !this.trees || !this.road) {
      return;
    }

    const g = this.effects;
    const width = this.scale.width;
    const height = this.scale.height;
    const groundY = height * 0.71;
    const playerX = width * 0.22;
    const playerBaseY = groundY + this.state.playerY * height * 0.32;
    const finishX = width * 0.88 + (1 - this.state.distance / this.state.trackLength) * width * 0.3;
    const roadScroll = this.state.distance * 0.22;

    this.clouds.tilePositionX = this.state.cloudOffset * width * 0.3;
    this.hills.tilePositionX = roadScroll * 0.08;
    this.trees.tilePositionX = roadScroll * 0.18;
    this.road.tilePositionX = roadScroll;

    const runnerTexture =
      this.state.hitCooldown > 0 ? 'charBlueHitUrl' :
      this.state.jumping ? 'charBlueJumpUrl' :
      this.state.ducking ? 'charBlueDuckUrl' :
      Math.sin(this.time.now * 0.018) > 0 ? 'charBlueWalkAUrl' : 'charBlueWalkBUrl';

    this.player.setTexture(runnerTexture);
    this.player.setPosition(playerX, playerBaseY);
    this.player.setScale((width / 900) * (this.state.ducking ? 0.22 : 0.26));
    this.player.setAngle(this.state.jumping ? -10 : this.state.ducking ? 4 : 0);

    this.finishFlag.setPosition(Math.min(width - 28, finishX), groundY - 6);
    this.finishFlag.setScale((width / 900) * 0.42);

    this.syncObstacleSprites(this.state.obstacles, width, groundY);

    g.clear();
    g.fillStyle(0xf7d774, 0.9);
    g.fillCircle(width * 0.84, height * 0.14, 28);

    g.fillStyle(0x000000, 0.16);
    g.fillEllipse(playerX, groundY + 14, 34, 10);

    g.fillStyle(0xffffff, 0.22);
    const dashOffset = (this.state.distance * 2.5) % 54;
    for (let x = -54; x < width + 54; x += 54) {
      g.fillRect(x - dashOffset, groundY + 2, 30, 3);
    }

    for (const particle of this.state.particles) {
      g.fillStyle(particle.color, particle.life * 1.7);
      g.fillCircle(particle.xNorm * width, particle.yNorm * height, 4);
    }

    if (this.state.boostTimer > 0) {
      g.fillStyle(0xfff4ae, 0.32);
      g.fillCircle(playerX, playerBaseY - 42, 22);
    }
  }

  private syncObstacleSprites(obstacles: RunnerObstacle[], width: number, groundY: number) {
    const active = new Set<number>();
    obstacles.forEach((obstacle) => {
      active.add(obstacle.id);
      let sprite = this.obstacleSprites.get(obstacle.id);
      if (!sprite) {
        const key = obstacle.type === 'low' ? 'fenceUrl' : 'spikesUrl';
        sprite = this.add.image(0, 0, key).setOrigin(0.5, 1);
        sprite.setDepth(10);
        this.obstacleSprites.set(obstacle.id, sprite);
      }

      const x = obstacle.xNorm * width + obstacle.widthNorm * width * 0.5;
      sprite.setTexture(obstacle.type === 'low' ? 'fenceUrl' : 'spikesUrl');
      sprite.setPosition(x, obstacle.type === 'low' ? groundY + 4 : groundY + 8);
      sprite.setScale((obstacle.widthNorm * width) / 64, obstacle.type === 'low' ? 0.52 : 0.42);
    });

    for (const [id, sprite] of this.obstacleSprites) {
      if (!active.has(id)) {
        sprite.destroy();
        this.obstacleSprites.delete(id);
      }
    }
  }
}
