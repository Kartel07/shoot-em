import './index.css';
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

import { Player } from './entities/Player';
import { Bullet } from './entities/Bullet';
import { EnemyBullet } from './entities/EnemyBullet';
import { Enemy } from './entities/Enemy';
import { XPDrop } from './entities/XPDrop';
import { Powerup } from './entities/Powerup';
import { Particle } from './entities/Particle';

// ==========================================
// AUDIO MANAGER
// ==========================================
class AudioManager {
  private audioCtx: AudioContext | null = null;
  private sfxBuffers: Record<string, AudioBuffer | AudioBuffer[]> = {};

  // NEW: Cache for background music to avoid re-downloading
  private bgmBuffers: Record<string, AudioBuffer> = {};
  private currentBGMSource: AudioBufferSourceNode | null = null;
  private currentBGMPath: string | null = null;
  private bgmGainNode: GainNode | null = null;

  private sfxPaths = {
    shoot: '/audio/shoot.mp3',
    enemyDeath: '/audio/EnemyDeath.mp3',
    playerDeath: ['/audio/PlayerDeath1.wav', '/audio/PlayerDeath2.wav'],
    powerup: '/audio/PowerUpPickup.mp3',
    levelUp: '/audio/levelUp.mp3',
  };

  constructor() {
    const AudioContextClass =
      window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      this.audioCtx = new AudioContextClass();
      this.loadAllSFX();
    }
  }

  private async loadAllSFX() {
    if (!this.audioCtx) return;

    for (const [key, pathData] of Object.entries(this.sfxPaths)) {
      if (Array.isArray(pathData)) {
        const buffers = await Promise.all(
          pathData.map((p) => this.fetchAndDecode(p))
        );
        this.sfxBuffers[key] = buffers.filter(
          (b): b is AudioBuffer => b !== null
        );
      } else {
        const buffer = await this.fetchAndDecode(pathData);
        if (buffer) this.sfxBuffers[key] = buffer;
      }
    }
  }

  private async fetchAndDecode(path: string): Promise<AudioBuffer | null> {
    try {
      const response = await fetch(path);
      const arrayBuffer = await response.arrayBuffer();
      return await this.audioCtx!.decodeAudioData(arrayBuffer);
    } catch (e) {
      console.warn(`Failed to load audio: ${path}`, e);
      return null;
    }
  }

  playSFX(name: keyof typeof this.sfxPaths) {
    if (!this.audioCtx) return;
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();

    const bufferData = this.sfxBuffers[name];
    if (!bufferData) return;

    let finalBuffer: AudioBuffer;

    if (Array.isArray(bufferData)) {
      if (bufferData.length === 0) return;
      const randomIndex = Math.floor(Math.random() * bufferData.length);
      finalBuffer = bufferData[randomIndex]!;
    } else {
      finalBuffer = bufferData;
    }

    const source = this.audioCtx.createBufferSource();
    source.buffer = finalBuffer;

    const gainNode = this.audioCtx.createGain();
    gainNode.gain.value = 0.4;

    source.connect(gainNode);
    gainNode.connect(this.audioCtx.destination);
    source.start(0);
  }

  // UPGRADED: Web Audio API BGM Player
  async playBGM(path: string) {
    if (!this.audioCtx) return;

    // If it's already playing this exact track, do nothing
    if (this.currentBGMPath === path) return;

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    // Stop whatever is currently playing
    this.stopBGM();
    this.currentBGMPath = path;

    // Load the track if we haven't already
    if (!this.bgmBuffers[path]) {
      const buffer = await this.fetchAndDecode(path);
      if (buffer) {
        this.bgmBuffers[path] = buffer;
      } else {
        return; // Failed to load
      }
    }

    const buffer = this.bgmBuffers[path];

    // Create the seamless looping source
    this.currentBGMSource = this.audioCtx.createBufferSource();
    this.currentBGMSource.buffer = buffer!;
    this.currentBGMSource.loop = true; // <--- The magic gapless loop property

    // Set up volume control
    if (!this.bgmGainNode) {
      this.bgmGainNode = this.audioCtx.createGain();
      this.bgmGainNode.connect(this.audioCtx.destination);
    }
    this.bgmGainNode.gain.value = 0.2;

    // Connect and play
    this.currentBGMSource.connect(this.bgmGainNode);
    this.currentBGMSource.start(0);
  }

  stopBGM() {
    if (this.currentBGMSource) {
      try {
        this.currentBGMSource.stop();
        this.currentBGMSource.disconnect();
      } catch (e) {
        // Ignore errors if the node was already stopped
      }
      this.currentBGMSource = null;
    }
    this.currentBGMPath = null;
  }
}

export const audioManager = new AudioManager();

// ==========================================
// GAME COMPONENT
// ==========================================
export const GameBoard = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [appState, setAppState] = useState<
    'MENU' | 'PLAYING' | 'LEVEL_WAIT' | 'GAME_OVER'
  >('MENU');

  const [hasSave, setHasSave] = useState(false);

  const gs = useRef({
    score: 0,
    level: 1,
    lives: 3,
    xp: 0,
    xpToNext: 100,
    bossSpawned: 0,
    frameCount: 0,
    levelFrameCount: 0,
  });

  useEffect(() => {
    if (localStorage.getItem('starSurvivorSave')) {
      setHasSave(true);
    }
  }, [appState]);

  // Hook background music to app state changes
  useEffect(() => {
    if (appState === 'MENU') {
      audioManager.playBGM('/audio/Menu.mp3');
    } else if (appState === 'PLAYING') {
      audioManager.playBGM('/audio/Level1_1.mp3');
    } else if (appState === 'GAME_OVER') {
      audioManager.stopBGM();
    }
  }, [appState]);

  useEffect(() => {
    if (appState !== 'PLAYING') return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    let animationFrameId: number;
    let activePowerup: 'rapid' | '360' | null = null;
    let powerupTimer = 0;
    let bossMessageTimer = 0;

    let isDying = false;
    let deathTimer = 120;

    const player = new Player();
    let bullets: Bullet[] = [],
      enemies: Enemy[] = [],
      enemyBullets: EnemyBullet[] = [],
      xpDrops: XPDrop[] = [],
      powerups: Powerup[] = [];
    let particles: Particle[] = [];

    const keys = { w: false, a: false, s: false, d: false };
    const mouse = { x: 400, y: 300, isDown: false };

    const setKey = (e: KeyboardEvent, val: boolean) => {
      const key = e.key.toLowerCase();
      if (key in keys) keys[key as keyof typeof keys] = val;
    };

    window.addEventListener('keydown', (e) => setKey(e, true));
    window.addEventListener('keyup', (e) => setKey(e, false));
    canvas.addEventListener('mousedown', () => (mouse.isDown = true));
    canvas.addEventListener('mouseup', () => (mouse.isDown = false));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });

    const killPlayer = () => {
      if (isDying) return;
      isDying = true;
      gs.current.lives = 0;

      audioManager.playSFX('playerDeath');
      audioManager.stopBGM();

      for (let i = 0; i < 60; i++) {
        const color = Math.random() > 0.4 ? '#3b82f6' : '#fde047';
        particles.push(new Particle(player.x, player.y, color));
      }
    };

    const saveGame = () => {
      localStorage.setItem('starSurvivorSave', JSON.stringify(gs.current));
      setHasSave(true);
    };

    const gameLoop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (!isDying) {
        gs.current.frameCount++;
        gs.current.levelFrameCount++;

        // --- 1. PLAYER ---
        player.update(keys);

        // --- 2. SHOOTING ---
        const fireRate = activePowerup === 'rapid' ? 5 : 20;
        if (mouse.isDown && gs.current.frameCount % fireRate === 0) {
          audioManager.playSFX('shoot'); // SHOOT SOUND

          if (activePowerup === '360') {
            for (let i = 0; i < 12; i++) {
              bullets.push(
                new Bullet(player.x, player.y, ((Math.PI * 2) / 12) * i)
              );
            }
          } else {
            bullets.push(
              new Bullet(
                player.x,
                player.y,
                Math.atan2(mouse.y - player.y, mouse.x - player.x)
              )
            );
          }
        }

        // --- 3. SPAWNING ---
        if (gs.current.frameCount % 60 === 0) {
          const isBossLevel =
            gs.current.level % 5 === 0 && gs.current.level > 0;
          if (isBossLevel && gs.current.bossSpawned !== gs.current.level) {
            enemies.push(new Enemy(gs.current.level, true));
            gs.current.bossSpawned = gs.current.level;
          } else if (!isBossLevel) {
            enemies.push(new Enemy(gs.current.level, false));
          }
        }
        if (gs.current.frameCount % 600 === 0) powerups.push(new Powerup());

        // --- 4. PLAYER BULLET COLLISIONS ---
        bullets.forEach((b) => {
          b.update();
          enemies.forEach((e) => {
            if (e.dead || b.dead) return;
            if (Math.hypot(b.x - e.x, b.y - e.y) < e.size + 5) {
              e.hp--;
              b.dead = true;
              if (e.hp <= 0) {
                e.dead = true;

                audioManager.playSFX('enemyDeath'); // ENEMY DEATH SOUND

                if (e.isBoss) bossMessageTimer = 120;
                const xpGranted = e.isBoss
                  ? gs.current.xpToNext - gs.current.xp
                  : e.xpValue;
                xpDrops.push(new XPDrop(e.x, e.y, xpGranted));
                gs.current.score += e.isBoss ? 500 : 10;
              }
            }
          });
        });

        // --- 5. ENEMY COLLISIONS ---
        enemies.forEach((e) => {
          e.update(player, enemyBullets);
          if (
            Math.hypot(e.x - player.x, e.y - player.y) < e.size + 15 &&
            player.invuln <= 0
          ) {
            gs.current.lives--;
            player.invuln = 120;
            if (gs.current.lives <= 0) killPlayer();
          }
        });

        enemyBullets.forEach((eb) => {
          eb.update();
          if (
            Math.hypot(eb.x - player.x, eb.y - player.y) < 20 &&
            player.invuln <= 0
          ) {
            eb.dead = true;
            gs.current.lives--;
            player.invuln = 120;
            if (gs.current.lives <= 0) killPlayer();
          }
        });

        // --- 6. XP DROPS & AUTO-SAVE ---
        xpDrops.forEach((xp) => {
          xp.update(player);
          if (Math.hypot(xp.x - player.x, xp.y - player.y) < 30) {
            xp.dead = true;
            gs.current.xp += xp.value;

            if (gs.current.xp >= gs.current.xpToNext) {
              gs.current.level++;
              gs.current.xp = 0;
              gs.current.xpToNext *= 1.5;
              gs.current.levelFrameCount = 0;

              audioManager.playSFX('levelUp'); // LEVEL UP SOUND

              saveGame();

              enemies.forEach((e) => {
                for (let i = 0; i < 20; i++)
                  particles.push(new Particle(e.x, e.y, e.color));
              });

              enemies.length = 0;
              enemyBullets.length = 0;

              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(0, 0, canvas.width, canvas.height);

              player.draw(ctx, mouse, gs.current.frameCount);
              powerups.forEach((p) => p.draw(ctx));
              xpDrops.forEach((x) => x.draw(ctx));
              bullets.forEach((b) => b.draw(ctx));
              particles.forEach((p) => {
                p.update();
                p.draw(ctx);
              });

              setAppState('LEVEL_WAIT');
            }
          }
        });

        // --- 7. POWERUPS ---
        powerups.forEach((p) => {
          p.update();
          if (Math.hypot(p.x - player.x, p.y - player.y) < 30 && !p.dead) {
            audioManager.playSFX('powerup'); // POWERUP SOUND

            if (p.type === 'extra') {
              if (gs.current.lives < 5) gs.current.lives++;
            } else {
              activePowerup = p.type;
              powerupTimer = 300;
            }
            p.dead = true;
          }
        });
        if (powerupTimer > 0) powerupTimer--;
        else activePowerup = null;

        // --- CLEANUP ---
        bullets = bullets.filter((b) => !b.dead);
        enemies = enemies.filter((e) => !e.dead);
        enemyBullets = enemyBullets.filter((eb) => !eb.dead);
        xpDrops = xpDrops.filter((xp) => !xp.dead);
        powerups = powerups.filter((p) => !p.dead);
      } else {
        // --- 8. TRIGGER GAME OVER ---
        deathTimer--;
        if (deathTimer <= 0) {
          setAppState('GAME_OVER');
          return;
        }
      }

      // ==========================
      // RENDER PHASE
      // ==========================
      if (!isDying) player.draw(ctx, mouse, gs.current.frameCount);

      powerups.forEach((p) => p.draw(ctx));
      xpDrops.forEach((xp) => xp.draw(ctx));
      bullets.forEach((b) => b.draw(ctx));
      enemyBullets.forEach((eb) => eb.draw(ctx));
      enemies.forEach((e) => e.draw(ctx));

      particles.forEach((p) => {
        p.update();
        if (!p.dead) p.draw(ctx);
      });
      particles = particles.filter((p) => !p.dead);

      if (bossMessageTimer > 0) {
        bossMessageTimer--;
        ctx.save();
        ctx.fillStyle = `rgba(253, 224, 71, ${bossMessageTimer / 120})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 70px monospace';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'black';
        ctx.strokeText('BOSS KILLED!', canvas.width / 2, canvas.height / 2);
        ctx.fillStyle = 'white';
        ctx.fillText('BOSS KILLED!', canvas.width / 2, canvas.height / 2);
        ctx.restore();
      }

      // UI HUD
      const totalSecs = Math.floor(gs.current.frameCount / 60);
      const levelSecs = Math.floor(gs.current.levelFrameCount / 60);
      const totalStr = `${Math.floor(totalSecs / 60)}:${(totalSecs % 60).toString().padStart(2, '0')}`;
      const levelStr = `${Math.floor(levelSecs / 60)}:${(levelSecs % 60).toString().padStart(2, '0')}`;

      ctx.fillStyle = 'white';
      ctx.textAlign = 'left';
      ctx.font = '15px monospace';
      ctx.fillText(
        `Total: ${totalStr} | Lvl Time: ${levelStr} | Score: ${gs.current.score} | Lvl: ${gs.current.level} | Lives: ${'♥'.repeat(Math.max(0, gs.current.lives))}`,
        20,
        30
      );
      if (activePowerup) {
        ctx.fillText(
          `Powerup: ${activePowerup.toUpperCase()} (${Math.ceil(powerupTimer / 60)}s)`,
          20,
          85
        );
      }

      const xpPercent = Math.min(1, gs.current.xp / gs.current.xpToNext);
      ctx.fillStyle = '#475569';
      ctx.fillRect(20, 45, 200, 15);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(20, 45, 200 * xpPercent, 15);
      ctx.fillStyle = 'white';
      ctx.font = '12px monospace';
      ctx.fillText(
        `XP: ${Math.floor(gs.current.xp)}/${Math.floor(gs.current.xpToNext)}`,
        25,
        57
      );

      animationFrameId = requestAnimationFrame(gameLoop);
    };

    gameLoop();
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('keydown', (e) => setKey(e, true));
      window.removeEventListener('keyup', (e) => setKey(e, false));
    };
  }, [appState]);

  const justBeatBoss =
    gs.current.level - 1 > 0 && (gs.current.level - 1) % 5 === 0;

  const handleSaveAndQuit = () => {
    localStorage.setItem('starSurvivorSave', JSON.stringify(gs.current));
    setHasSave(true);
    setAppState('MENU');
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen w-full bg-black text-white font-mono overflow-hidden relative">
      {appState === 'MENU' && (
        <div className="flex flex-col items-center gap-6 z-50">
          <h1 className="text-6xl font-bold text-blue-500 mb-8 tracking-widest text-center shadow-black drop-shadow-lg">
            STAR SURVIVOR
          </h1>

          <button
            className="w-64 p-4 bg-blue-600 hover:bg-blue-500 transition-colors rounded text-2xl font-bold"
            onClick={() => {
              gs.current = {
                score: 0,
                level: 1,
                lives: 3,
                xp: 0,
                xpToNext: 100,
                bossSpawned: 0,
                frameCount: 0,
                levelFrameCount: 0,
              };
              setAppState('PLAYING');
            }}
          >
            NEW GAME
          </button>

          {hasSave && (
            <button
              className="w-64 p-4 bg-green-600 hover:bg-green-500 transition-colors rounded text-2xl font-bold shadow-[0_0_15px_rgba(22,163,74,0.5)]"
              onClick={() => {
                const savedData = localStorage.getItem('starSurvivorSave');
                if (savedData) {
                  gs.current = JSON.parse(savedData);
                  setAppState('PLAYING');
                }
              }}
            >
              CONTINUE
            </button>
          )}
        </div>
      )}

      {appState === 'LEVEL_WAIT' && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center cursor-pointer z-40 backdrop-blur-sm transition-opacity ${justBeatBoss ? 'bg-yellow-500/50' : 'bg-slate-900/60'}`}
          onClick={() => setAppState('PLAYING')}
        >
          <h1
            className={`font-bold mb-8 tracking-widest drop-shadow-md text-center ${justBeatBoss ? 'text-black text-7xl' : 'text-green-400 text-5xl'}`}
          >
            {justBeatBoss ? (
              <>
                BOSS KILLED!
                <br />
                <span className="text-3xl text-white mt-4 block">
                  LEVEL {gs.current.level - 1} CLEARED
                </span>
              </>
            ) : (
              `LEVEL ${gs.current.level - 1} CLEARED`
            )}
          </h1>
          <p
            className={`text-2xl animate-pulse mt-4 ${justBeatBoss ? 'text-black font-bold' : 'text-white'}`}
          >
            CLICK TO CONTINUE
          </p>
        </div>
      )}

      {appState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-red-950/90 flex flex-col items-center justify-center z-50 transition-opacity backdrop-blur-sm">
          <h1 className="text-7xl font-bold text-red-500 mb-8 tracking-widest drop-shadow-[0_0_15px_rgba(239,68,68,0.8)]">
            SYSTEM FAILURE
          </h1>
          <div className="flex flex-col items-center gap-2 mb-10 text-xl text-red-200">
            <p>
              FINAL SCORE:{' '}
              <span className="font-bold text-white text-2xl">
                {gs.current.score}
              </span>
            </p>
            <p>
              WAVE REACHED:{' '}
              <span className="font-bold text-white text-2xl">
                {gs.current.level}
              </span>
            </p>
            <p>
              TIME SURVIVED:{' '}
              <span className="font-bold text-white text-2xl">
                {Math.floor(gs.current.frameCount / 60 / 60)}:
                {(Math.floor(gs.current.frameCount / 60) % 60)
                  .toString()
                  .padStart(2, '0')}
              </span>
            </p>
          </div>

          <div className="flex gap-4">
            <button
              className="px-6 py-4 bg-gray-700 hover:bg-gray-600 transition-colors rounded text-xl font-bold"
              onClick={() => setAppState('MENU')}
            >
              MAIN MENU
            </button>

            {hasSave && (
              <button
                className="px-6 py-4 bg-green-600 hover:bg-green-500 transition-colors rounded text-xl font-bold shadow-[0_0_15px_rgba(22,163,74,0.5)]"
                onClick={() => {
                  const savedData = localStorage.getItem('starSurvivorSave');
                  if (savedData) {
                    gs.current = JSON.parse(savedData);
                    setAppState('PLAYING');
                    localStorage.setItem(
                      'starSurvivorSave',
                      JSON.stringify({
                        score: gs.current.score,
                        level: gs.current.level,
                        lives: 3,
                        xp: gs.current.xp,
                        xpToNext: gs.current.xpToNext,
                        bossSpawned: gs.current.bossSpawned,
                        frameCount: gs.current.frameCount,
                        levelFrameCount: gs.current.levelFrameCount,
                      })
                    );
                  }
                }}
              >
                RETRY LEVEL
              </button>
            )}

            <button
              className="px-6 py-4 bg-red-600 hover:bg-red-500 transition-colors rounded text-xl font-bold"
              onClick={() => {
                gs.current = {
                  score: 0,
                  level: 1,
                  lives: 3,
                  xp: 0,
                  xpToNext: 100,
                  bossSpawned: 0,
                  frameCount: 0,
                  levelFrameCount: 0,
                };
                setAppState('PLAYING');
              }}
            >
              NEW RUN
            </button>
          </div>
        </div>
      )}

      {(appState === 'PLAYING' ||
        appState === 'GAME_OVER' ||
        appState === 'LEVEL_WAIT') && (
        <div className="relative">
          {appState === 'PLAYING' && (
            <button
              onClick={handleSaveAndQuit}
              className="absolute top-4 right-4 bg-slate-800 hover:bg-slate-700 text-white font-bold py-2 px-4 rounded border border-slate-600 shadow-lg z-50 transition-colors"
            >
              SAVE & QUIT
            </button>
          )}

          {appState === 'LEVEL_WAIT' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleSaveAndQuit();
              }}
              className="absolute top-4 right-4 bg-slate-800 hover:bg-slate-700 text-white font-bold py-2 px-4 rounded border border-slate-600 shadow-lg z-50 transition-colors"
            >
              SAVE & QUIT
            </button>
          )}

          <canvas
            ref={canvasRef}
            width={800}
            height={600}
            className="border-4 border-gray-700 shadow-2xl bg-[#1e293b]"
          />
        </div>
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameBoard />
  </StrictMode>
);
