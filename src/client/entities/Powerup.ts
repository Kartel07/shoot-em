export class Powerup {
  x: number; 
  y: number; 
  type: 'rapid' | '360' | 'extra'; 
  life = 300; 
  dead = false;
  
  constructor() {
    this.x = Math.random() * 700;
    this.y = Math.random() * 500;
    
    // Call Math.random() ONCE so the distribution is an even 33% / 33% / 33%
    const roll = Math.random();
    if (roll < 0.5) {
      this.type = 'rapid';
    } else if (roll < 0.66 && roll>=0.5) {
      this.type = '360';
    } else {
      this.type = 'extra';
    }
  }

  update() {
    this.life--;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.type === 'rapid') {
      ctx.fillStyle = '#3b82f6'; // Blue
    } else if (this.type === '360') {
      ctx.fillStyle = '#a855f7'; // Purple
    } else {
      ctx.fillStyle = '#10b981'; // Green for extra life
    }
    
    ctx.fillRect(this.x, this.y, 20, 20);
  }
}