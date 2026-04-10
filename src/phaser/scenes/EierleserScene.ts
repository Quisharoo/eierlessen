import Phaser from 'phaser';
import type { EierleserState, GameRuntimeState } from '../../game/simulation/state';
import {
  beginEierleserDrag,
  getEierleserAimPreview,
  releaseEierleserDrag,
  updateEierleserDrag,
  updateEierleserState,
} from '../../game/simulation/systems/eierleserSystem';
import { drawBasket, drawEgg, drawShadow, drawSparkBurst, drawVillager } from '../render/primitives';

type Hooks = {
  onFrame: (state: GameRuntimeState) => void;
  onFinish: (state: GameRuntimeState) => void;
};

export class EierleserScene extends Phaser.Scene {
  private readonly state: EierleserState;
  private readonly hooks: Hooks;
  private world?: Phaser.GameObjects.Graphics;
  private finished = false;

  constructor(state: EierleserState, hooks: Hooks) {
    super('eierleser');
    this.state = state;
    this.hooks = hooks;
  }

  create() {
    this.world = this.add.graphics();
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
    this.cameras.main.setViewport(0, 0, this.scale.width, this.scale.height);
  }

  private renderWorld() {
    if (!this.world) return;
    const g = this.world;
    const width = this.scale.width;
    const height = this.scale.height;
    const roadLeft = width * 0.12;
    const roadWidth = width * 0.76;
    const catcherX = this.state.catcherX * width;
    const catcherY = height * 0.22;
    const throwX = this.state.currentEggX * width;
    const throwY = height * this.state.currentEggY;

    g.clear();

    g.fillGradientStyle(0x87ceeb, 0x87ceeb, 0xd8eefb, 0xd8eefb, 1);
    g.fillRect(0, 0, width, height * 0.28);
    g.fillStyle(0x4caf50, 1);
    g.fillRect(0, height * 0.28, width, height * 0.72);

    g.fillStyle(0x8d6e63, 1);
    g.fillRect(roadLeft, 0, roadWidth, height);
    g.fillStyle(0xa1887f, 1);
    g.fillRect(width * 0.14, 0, width * 0.72, height);
    g.fillStyle(0xffffff, 0.18);
    for (let y = 0; y < height; y += 50) {
      g.fillRect(width * 0.49, y, 6, 26);
    }

    for (let i = 0; i < 3; i += 1) {
      const hx = width * 0.15 + i * width * 0.3;
      g.fillStyle(0xe8d5b7, 1);
      g.fillRect(hx, height * 0.05, 40, 35);
      g.fillStyle(0xc0392b, 1);
      g.fillTriangle(hx - 5, height * 0.05, hx + 20, height * 0.05 - 20, hx + 45, height * 0.05);
    }

    const glowAlpha = 0.32 + Math.max(0, this.state.targetGlow) * 0.8;
    g.lineStyle(3, 0xffffff, glowAlpha);
    g.strokeCircle(catcherX, catcherY + 10, 34);
    g.strokeCircle(catcherX, catcherY + 10, 20);
    drawVillager(g, catcherX, catcherY - 18, {
      shirt: 0xd97706,
      accent: 0x7c2d12,
      scale: 0.92,
      armLift: -0.08,
      sash: 0xfff7bf,
    });
    drawBasket(g, catcherX, catcherY + 18, 50, 24);
    this.drawEggRack(g, width * 0.88, height * 0.23);

    const preview = getEierleserAimPreview(this.state);
    if (preview) {
      const targetX = preview.targetX * width;
      const targetY = preview.targetY * height;
      const lineColor =
        preview.rating === 'perfect' ? 0xfff7bf :
        preview.rating === 'great' ? 0xb9f271 :
        preview.rating === 'ok' ? 0xffffff : 0xf0a25f;

      g.lineStyle(2, lineColor, 0.7);
      const points = [];
      for (let i = 0; i <= 12; i += 1) {
        const t = i / 12;
        const x = Phaser.Math.Linear(throwX, targetX, t);
        const y = Phaser.Math.Linear(throwY, targetY, t) - height * 0.16 * t * (1 - t);
        points.push(new Phaser.Math.Vector2(x, y));
      }
      g.strokePoints(points, false, false);
      g.fillStyle(lineColor, 0.24);
      g.fillCircle(targetX, targetY, preview.rating === 'perfect' ? 18 : 12);
      if (preview.rating === 'perfect' || preview.rating === 'great') {
        drawSparkBurst(g, targetX, targetY, preview.rating === 'perfect' ? 22 : 16, lineColor, 0.45);
      }
    }

    for (const egg of this.state.flyingEggs) {
      const t = egg.progress;
      const x = Phaser.Math.Linear(egg.startX * width, egg.targetX * width, t);
      const y = Phaser.Math.Linear(egg.startY * height, egg.targetY * height, t) - height * 0.16 * t * (1 - t);
      drawShadow(g, egg.targetX * width, egg.targetY * height + 18, 24, 8, 0.12);
      drawEgg(g, x, y, 12 + Math.sin(t * Math.PI) * 2, t * Math.PI * 1.5, 1);
    }

    if (this.state.eggReady) {
      drawShadow(g, throwX, throwY + 16, 24, 7, 0.15);
      drawEgg(g, throwX, throwY, 16, 0, this.state.isDragging ? 0.8 : 0.2);
    }

    drawVillager(g, width * 0.5, throwY + 48, {
      shirt: 0x2f80ed,
      accent: 0x114f9b,
      scale: 1.02,
      armLift: this.state.isDragging ? 0.34 : 0.05,
      sash: 0xf0d36b,
    });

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
    if (this.state.targetGlow > 0.08) {
      drawSparkBurst(g, catcherX, catcherY + 8, 24, 0xfff7bf, this.state.targetGlow);
    }
    if (this.state.impactFlash > 0.06) {
      if (this.state.impactType === 'catch') {
        drawSparkBurst(g, catcherX, catcherY + 10, 28, 0xb9f271, this.state.impactFlash);
      } else if (this.state.impactType === 'break') {
        g.fillStyle(0xf0a25f, this.state.impactFlash * 0.35);
        g.fillCircle(catcherX, catcherY + 10, 32);
      }
    }
  }

  private drawEggRack(g: Phaser.GameObjects.Graphics, x: number, y: number) {
    const visibleEggs = Math.min(12, this.state.eggsCompleted);
    g.fillStyle(0x6d4c41, 0.9);
    g.fillRoundedRect(x - 42, y - 18, 84, 58, 10);
    g.fillStyle(0x9f7a64, 1);
    g.fillRect(x - 34, y + 6, 68, 8);
    for (let i = 0; i < visibleEggs; i += 1) {
      const row = Math.floor(i / 4);
      const col = i % 4;
      drawEgg(g, x - 24 + col * 16, y - 4 + row * 14, 6.4, 0, 0);
    }
  }
}
