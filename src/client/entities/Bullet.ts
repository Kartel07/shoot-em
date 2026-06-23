export class Bullet {
  x: number; y: number; vx: number; vy: number; dead = false;
  constructor(x: number, y: number, angle: number) {
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * 8; this.vy = Math.sin(angle) * 8;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    if (this.x < -50 || this.x > 850 || this.y < -50 || this.y > 650) this.dead = true;
  }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#fde047'; ctx.fillRect(this.x, this.y, 6, 6);
  }
}