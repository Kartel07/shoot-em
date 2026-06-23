export class Player {
  x = 400; y = 300; radius = 15; speed = 4; invuln = 0;

  update(keys: { w: boolean, a: boolean, s: boolean, d: boolean }) {
    if (keys.w && this.y > 0) this.y -= this.speed;
    if (keys.s && this.y < 600) this.y += this.speed;
    if (keys.a && this.x > 0) this.x -= this.speed;
    if (keys.d && this.x < 800) this.x += this.speed;
    if (this.invuln > 0) this.invuln--;
  }

  draw(ctx: CanvasRenderingContext2D, mouse: { x: number, y: number }, frameCount: number) {
    const gunAngle = Math.atan2(mouse.y - this.y, mouse.x - this.x);
    ctx.strokeStyle = 'white'; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + Math.cos(gunAngle) * 30, this.y + Math.sin(gunAngle) * 30);
    ctx.stroke();

    if (this.invuln <= 0 || frameCount % 20 < 10) {
      ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.fill();
    }
  }
}