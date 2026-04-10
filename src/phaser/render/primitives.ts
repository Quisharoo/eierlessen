import Phaser from 'phaser';

type VillagerOptions = {
  shirt: number;
  accent: number;
  scale: number;
  alpha?: number;
  lean?: number;
  crouch?: number;
  legStride?: number;
  armLift?: number;
  sash?: number;
};

export function drawShadow(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  alpha: number
) {
  g.fillStyle(0x000000, alpha);
  g.fillEllipse(x, y, width, height);
}

export function drawEgg(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  size: number,
  rotation = 0,
  glow = 0
) {
  if (glow > 0) {
    g.fillStyle(0xfff4be, 0.12 * glow);
    g.fillEllipse(x, y + 1, size * 2, size * 2.2);
  }
  g.fillStyle(0xfbf7ef, 1);
  g.fillEllipse(x, y + 1, size * 1.22, size * 1.7);
  g.fillStyle(0xf0e3ce, 0.7);
  g.fillEllipse(x - size * 0.1, y + size * 0.16, size * 0.82, size * 0.94);
  g.lineStyle(1.5, 0xc7b59a, 1);
  g.strokeEllipse(x, y + 1, size * 1.22, size * 1.7);
  g.lineStyle(1, 0xffffff, 0.65);
  g.strokeEllipse(
    x + Math.cos(rotation) * size * 0.16,
    y - size * 0.24,
    size * 0.22,
    size * 0.46
  );
}

export function drawBasket(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  tilt = 0
) {
  g.fillStyle(0x6d4c41, 1);
  g.fillEllipse(x, y + height * 0.16, width, height);
  g.fillStyle(0x9f7a64, 1);
  g.fillEllipse(x, y + height * 0.08, width * 0.82, height * 0.56);
  g.fillStyle(0xb28d74, 0.72);
  for (let i = -2; i <= 2; i += 1) {
    g.fillRect(x + i * (width * 0.13) - 2, y - height * 0.12, 4, height * 0.44);
  }
  g.lineStyle(2, 0x4e342e, 1);
  g.strokeEllipse(x, y + height * 0.16, width, height);
  g.beginPath();
  g.arc(x, y - height * 0.02, width * 0.28, Math.PI + tilt, -tilt, false);
  g.strokePath();
}

export function drawVillager(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  options: VillagerOptions
) {
  const {
    shirt,
    accent,
    scale,
    alpha = 1,
    lean = 0,
    crouch = 0,
    legStride = 0,
    armLift = 0,
    sash,
  } = options;
  const headY = y - 16 * scale + crouch * 5 * scale;
  const bodyY = y - 6 * scale + crouch * 5 * scale;
  const bodyHeight = 28 * scale * (1 - crouch * 0.28);
  const shoulderY = y + crouch * 4 * scale;
  const legY = y + 22 * scale;
  const stride = legStride * 6 * scale;

  g.fillStyle(0xf3c18e, alpha);
  g.fillCircle(x, headY, 10 * scale);
  g.fillStyle(0x4a3127, alpha);
  g.fillEllipse(x, headY - 8 * scale, 16 * scale, 8 * scale);
  g.fillStyle(shirt, alpha);
  g.fillRoundedRect(x - 8 * scale, bodyY, 16 * scale, bodyHeight, 4 * scale);
  if (sash) {
    g.fillStyle(sash, alpha * 0.8);
    g.fillRect(x - 6 * scale, bodyY + 4 * scale, 12 * scale, 3 * scale);
  }
  g.lineStyle(3 * scale, accent, alpha);
  g.lineBetween(x - 2 * scale, legY, x - 8 * scale - stride, y + 34 * scale);
  g.lineBetween(x + 2 * scale, legY, x + 8 * scale + stride, y + 34 * scale);
  g.lineBetween(x - 8 * scale, shoulderY, x - 13 * scale - lean * 10, y + 10 * scale - armLift * 10);
  g.lineBetween(x + 8 * scale, shoulderY, x + 13 * scale - lean * 10, y + 12 * scale + armLift * 8);
}

export function drawSparkBurst(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  radius: number,
  color: number,
  alpha: number
) {
  g.lineStyle(2, color, alpha);
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI * 2 * i) / 6;
    g.lineBetween(
      x + Math.cos(angle) * radius * 0.3,
      y + Math.sin(angle) * radius * 0.3,
      x + Math.cos(angle) * radius,
      y + Math.sin(angle) * radius
    );
  }
}
