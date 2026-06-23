export class EnemyBullet {
  x: number; y: number; vx: number; vy: number; dead = false;
  
  constructor(x: number, y: number, angle: number) {
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * 4; // Slower so the player can dodge
    this.vy = Math.sin(angle) * 4;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    if (this.x < -50 || this.x > 850 || this.y < -50 || this.y > 650) this.dead = true;
  }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#f97316'; // Orange warning color
    ctx.beginPath(); ctx.arc(this.x, this.y, 6, 0, Math.PI * 2); ctx.fill();
  }
}