import Phaser from 'phaser';
import type { FangerState, GameRuntimeState } from '../../game/simulation/state';
import { setFangerTarget, updateFangerState } from '../../game/simulation/systems/fangerSystem';
import { drawBasket, drawEgg, drawShadow, drawSparkBurst, drawVillager } from '../render/primitives';

type Hooks = {
  onFrame: (state: GameRuntimeState) => void;
  onFinish: (state: GameRuntimeState) => void;
};

export class FangerScene extends Phaser.Scene {
  private readonly state: FangerState;
  private readonly hooks: Hooks;
  private world?: Phaser.GameObjects.Graphics;
  private finished = false;

  constructor(state: FangerState, hooks: Hooks) {
    super('fanger');
    this.state = state;
    this.hooks = hooks;
  }

  create() {
    this.world = this.add.graphics();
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
    this.cameras.main.setViewport(0, 0, this.scale.width, this.scale.height);
  }

  private renderWorld() {
    if (!this.world) return;
    const g = this.world;
    const width = this.scale.width;
    const height = this.scale.height;
    const roadLeft = width * 0.13;
    const roadWidth = width * 0.74;
    const catchY = height * 0.84;
    const basketX = roadLeft + roadWidth * this.state.basketX;
    const basketWidth = roadWidth * this.state.basketWidth;

    g.clear();

    g.fillGradientStyle(0x87ceeb, 0x87ceeb, 0xadd8f0, 0xadd8f0, 1);
    g.fillRect(0, 0, width, height * 0.23);
    g.fillStyle(0x4caf50, 1);
    g.fillRect(0, height * 0.23, width, height * 0.77);
    g.fillStyle(0xaa9388, 1);
    g.fillRect(roadLeft, 0, roadWidth, height);

    g.fillStyle(0xffffff, 0.15);
    for (let y = 20; y < height; y += 58) {
      g.fillRect(width / 2 - 4, y, 8, 24);
    }

    for (let i = 0; i < 6; i += 1) {
      const y = height * 0.28 + i * height * 0.11;
      this.drawCrowdMember(g, width * 0.05, y, 0x3777d1);
      this.drawCrowdMember(g, width * 0.95, y, 0xc7597a);
    }

    drawVillager(g, width / 2, height * 0.09, {
      shirt: 0xd97706,
      accent: 0x7c2d12,
      scale: 0.8,
      armLift: -0.06,
      sash: 0xfff7bf,
    });
    drawBasket(g, width / 2, height * 0.12, width * 0.13, 22);

    const flashAlpha = Math.max(0, this.state.catchFlash * 2.4);
    if (flashAlpha > 0) {
      g.fillStyle(0xb9f271, flashAlpha);
      g.fillCircle(basketX, catchY, basketWidth);
    }

    for (const egg of this.state.eggs) {
      if (egg.resolved) continue;
      const x = roadLeft + roadWidth * egg.xNorm;
      const y = height * egg.yNorm;
      const shadowScale = Phaser.Math.Clamp(y / catchY, 0.2, 1);
      drawShadow(g, x, catchY + 18, 18 + shadowScale * 18, 7 + shadowScale * 6, 0.16);
      drawEgg(g, x, y, 12, egg.rotation, 0.6);
    }

    drawVillager(g, basketX, catchY - 38, {
      shirt: 0x16a34a,
      accent: 0x166534,
      scale: 0.95,
      legStride: Math.sin(this.time.now * 0.01) * 0.16,
      armLift: 0.15,
      sash: 0xb9f271,
    });
    drawBasket(g, basketX, catchY + 10, basketWidth, 28);

    g.lineStyle(1, 0xffffff, 0.12);
    g.lineBetween(0, catchY, width, catchY);

    for (const particle of this.state.particles) {
      g.fillStyle(particle.color, particle.life * 1.8);
      g.fillCircle(roadLeft + roadWidth * particle.xNorm, height * particle.yNorm, 4);
    }
    if (flashAlpha > 0.08) {
      drawSparkBurst(g, basketX, catchY - 18, 22 + basketWidth * 0.12, 0xfff7bf, flashAlpha);
    }
  }

  private drawCrowdMember(g: Phaser.GameObjects.Graphics, x: number, y: number, shirt: number) {
    drawVillager(g, x, y, { shirt, accent: 0x4b3a32, scale: 0.34, alpha: 0.8, legStride: 0.06 });
  }
}
