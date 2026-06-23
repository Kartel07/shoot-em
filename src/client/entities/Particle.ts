export class Particle {
  x: number; 
  y: number; 
  vx: number; 
  vy: number; 
  life: number; 
  maxLife: number; 
  color: string; 
  size: number; 
  dead = false;

  constructor(x: number, y: number, color: string) {
    this.x = x; 
    this.y = y;
    this.color = color;
    
    // Explode outwards in a random 360 degree circle
    const angle = Math.random() * Math.PI * 2;
    // Random speed for dynamic explosion
    const speed = Math.random() * 6 + 2; 
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    
    // Lasts between 60 and 120 frames
    this.maxLife = Math.random() * 60 + 120; 
    this.life = this.maxLife;
    this.size = Math.random() * 4 + 2;
  }

  update() {
    this.x += this.vx; 
    this.y += this.vy;
    // Friction slows the particles down over time
    this.vx *= 0.94; 
    this.vy *= 0.94; 
    
    this.life--;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    // Fade out as life depletes
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife); 
    ctx.fillStyle = this.color;
    ctx.beginPath(); 
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); 
    ctx.fill();
    ctx.restore();
  }
}