import Phaser from 'phaser';
import type { GameRuntimeState, LauferState } from '../../game/simulation/state';
import {
  triggerLauferDuck,
  triggerLauferJump,
  updateLauferState,
} from '../../game/simulation/systems/lauferSystem';
import { drawShadow, drawSparkBurst, drawVillager } from '../render/primitives';

type Hooks = {
  onFrame: (state: GameRuntimeState) => void;
  onFinish: (state: GameRuntimeState) => void;
};

export class LauferScene extends Phaser.Scene {
  private readonly state: LauferState;
  private readonly hooks: Hooks;
  private world?: Phaser.GameObjects.Graphics;
  private touchStartY = 0;
  private touchStartTime = 0;
  private finished = false;

  constructor(state: LauferState, hooks: Hooks) {
    super('laufer');
    this.state = state;
    this.hooks = hooks;
  }

  create() {
    this.world = this.add.graphics();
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

  private handleResize() {
    this.cameras.main.setViewport(0, 0, this.scale.width, this.scale.height);
  }

  private renderWorld() {
    if (!this.world) return;
    const g = this.world;
    const width = this.scale.width;
    const height = this.scale.height;
    const groundY = height * 0.7;
    const playerX = width * 0.22;
    const playerBaseY = groundY + this.state.playerY * height * 0.32;
    const stride = Math.sin(this.time.now * 0.014);
    const finishX = width * 0.88 + (1 - this.state.distance / this.state.trackLength) * width * 0.3;

    g.clear();

    g.fillGradientStyle(0x87ceeb, 0x87ceeb, 0xb8e4f9, 0xb8e4f9, 1);
    g.fillRect(0, 0, width, groundY);
    g.fillStyle(0xffe082, 0.95);
    g.fillCircle(width * 0.82, 90, 34);

    g.fillStyle(0x9ccc65, 1);
    g.fillEllipse(width * 0.18, groundY + 18, width * 0.42, 180);
    g.fillEllipse(width * 0.52, groundY + 14, width * 0.38, 140);
    g.fillEllipse(width * 0.84, groundY + 20, width * 0.34, 110);

    g.fillStyle(0xffffff, 0.72);
    for (let i = 0; i < 4; i += 1) {
      const cloudX = (((this.state.cloudOffset * width) + i * 240) % (width + 220)) - 110;
      const cloudY = 64 + i * 34;
      this.drawCloud(g, cloudX, cloudY, 28 + i * 8);
    }

    g.fillGradientStyle(0x4caf50, 0x4caf50, 0x2e7d32, 0x2e7d32, 1);
    g.fillRect(0, groundY, width, height - groundY);
    g.fillStyle(0x8d6e63, 1);
    g.fillRect(0, groundY - 6, width, 14);

    g.fillStyle(0xffffff, 0.24);
    const dashOffset = (this.state.distance * 3) % 46;
    for (let x = -46; x < width + 46; x += 46) {
      g.fillRect(x - dashOffset, groundY - 1, 24, 2);
    }

    for (let i = 0; i < 7; i += 1) {
      const x = 18 + i * ((width - 36) / 6);
      drawVillager(g, x, groundY - 24 - (i % 2) * 6, {
        shirt: i % 2 ? 0xd77a32 : 0x6c8f3c,
        accent: 0x4b3a32,
        scale: 0.36,
        alpha: 0.9,
        legStride: 0.08,
      });
      drawVillager(g, x, groundY + 34 + (i % 2) * 6, {
        shirt: i % 2 ? 0x8c5ad6 : 0xd65a7a,
        accent: 0x4b3a32,
        scale: 0.32,
        alpha: 0.55,
        legStride: 0.04,
      });
    }

    for (const obstacle of this.state.obstacles) {
      const x = obstacle.xNorm * width;
      if (obstacle.type === 'low') {
        g.fillStyle(0xd4a017, 1);
        g.fillRect(x, groundY - 30, obstacle.widthNorm * width, 30);
        g.fillStyle(0xc0962a, 1);
        g.fillRect(x + 3, groundY - 27, obstacle.widthNorm * width - 6, 24);
      } else {
        g.fillStyle(0x5d4037, 1);
        g.fillRect(x, groundY - 65, obstacle.widthNorm * width, 12);
        g.fillStyle(0xe74c3c, 1);
        for (let i = 0; i < 3; i += 1) {
          g.fillRect(x + 6 + i * 16, groundY - 53, 4, 15);
        }
      }
    }

    const lean = this.state.jumping ? -0.18 : this.state.ducking ? 0.12 : 0;
    const crouch = this.state.ducking ? 1 : 0;
    drawShadow(g, playerX + 14, groundY + 10, 24, 7, 0.14);
    drawVillager(g, playerX + 14, playerBaseY - 34, {
      shirt: 0x2f80ed,
      accent: 0x114f9b,
      scale: 1,
      alpha: 1,
      lean,
      crouch,
      legStride: this.state.jumping ? 0.2 : stride,
      armLift: this.state.jumping ? 0.35 : 0.08,
      sash: this.state.boostTimer > 0 ? 0xfff7bf : undefined,
    });

    g.fillStyle(0xffffff, 1);
    g.fillRect(Math.min(width - 26, finishX), groundY - 54, 3, 34);
    g.fillStyle(0xfff7bf, 1);
    g.fillRect(Math.min(width - 23, finishX), groundY - 52, 18, 12);
    g.fillStyle(0xe74c3c, 1);
    g.fillRect(Math.min(width - 23, finishX) + 9, groundY - 46, 9, 6);

    for (const particle of this.state.particles) {
      g.fillStyle(particle.color, particle.life * 1.8);
      g.fillCircle(particle.xNorm * width, particle.yNorm * height, 4);
    }
    if (this.state.boostTimer > 0) {
      drawSparkBurst(g, playerX + 14, playerBaseY - 42, 18, 0xfff7bf, 0.5);
    }
  }

  private drawCloud(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number) {
    g.fillCircle(x, y, radius);
    g.fillCircle(x + radius * 0.8, y - radius * 0.3, radius * 0.7);
    g.fillCircle(x + radius * 1.4, y, radius * 0.8);
  }

}
