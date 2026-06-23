import { Player } from './Player';
import { EnemyBullet } from './EnemyBullet';

export class Enemy {
  x: number; y: number; hp: number; speed: number; size: number; color: string; dead = false;
  isBoss: boolean; xpValue: number; attackTimer = 0;

  constructor(level: number, isBoss: boolean) {
    this.x = Math.random() * 800; this.y = -20;
    this.isBoss = isBoss;
    
    const roll = Math.random();
    let type = 'basic';
    if (level >= 3 && roll > 0.5) type = 'large';
    else if (level >= 2 && roll > 0.3) type = 'fast';

    this.hp = isBoss ? 20 + (level * 2) : (type === 'large' ? 4 : 1);
    this.speed = isBoss ? 0.8 : (type === 'fast' ? 3.5 : 1.8); 
    this.size = isBoss ? 35 : (type === 'large' ? 20 : 12);
    this.color = isBoss ? '#f59e0b' : (type === 'large' ? '#a855f7' : (type === 'fast' ? '#eab308' : '#ef4444'));
    
    // Base XP: Basic/Fast = 5, Large = 20
    this.xpValue = type === 'large' ? 20 : 5; 
  }

  update(player: Player, enemyBullets: EnemyBullet[]) {
    const ang = Math.atan2(player.y - this.y, player.x - this.x);
    this.x += Math.cos(ang) * this.speed; 
    this.y += Math.sin(ang) * this.speed;

    // Boss 360-Degree Attack Logic
    if (this.isBoss) {
      this.attackTimer++;
      // Burst phase: Every 3 seconds (180 frames), spray for 1 second (60 frames)
      if (this.attackTimer % 240 > 180 && this.attackTimer % 15 === 0) {
        for (let i = 0; i < 8; i++) {
          enemyBullets.push(new EnemyBullet(this.x, this.y, (Math.PI * 2 / 8) * i));
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill();
    // Draw tiny boss health bar
    if (this.isBoss) {
        ctx.fillStyle = 'red'; ctx.fillRect(this.x - 20, this.y - 45, 40, 5);
    }
  }
}