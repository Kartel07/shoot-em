import { Player } from './Player';

export class XPDrop {
  x: number; y: number; dead = false; value: number;
  
  constructor(x: number, y: number, value: number) {
    this.x = x; this.y = y; this.value = value;
  }
  update(player: Player) {
    const ang = Math.atan2(player.y - this.y, player.x - this.x);
    this.x += Math.cos(ang) * 1; this.y += Math.sin(ang) * 1;
  }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.value > 20 ? '#a855f7' : '#10b981'; // Purple if high XP
    ctx.fillRect(this.x, this.y, this.value > 20 ? 14 : 10, this.value > 20 ? 14 : 10);
  }
}