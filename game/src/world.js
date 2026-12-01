// STARSHARD — game/src/world.js
// One job: the whole simulation — player, enemies, bullets, shards,
// power-ups, waves, score and lives. Pure logic: no canvas, no DOM,
// no network, so the staged screenshot scenes can drive it headlessly
// with a seeded RNG and a fixed time step.

import {
  VIEW_WIDTH, VIEW_HEIGHT, PLAYER, ENEMIES, WAVES,
  SHARDS, POWERUPS, FX, COMBO,
} from './config.js';
import { createRng } from './random.js';

// ---------------------------------------------------------------- helpers

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

// ---------------------------------------------------------------- creation

/** A fresh world. `opts.hiScore` seeds the shown hi-score (0 in real play). */
export function createWorld(seed, opts = {}) {
  const rng = createRng(seed);
  const world = {
    seed,
    rng,
    phase: 'title',
    time: 0,
    wave: 1,
    score: 0,
    hiScore: opts.hiScore || 0,
    lives: PLAYER.startLives,
    player: freshPlayer(),
    bullets: [],
    enemyBullets: [],
    enemies: [],
    shards: [],
    powerups: [],
    particles: [],
    stars: makeStarfield(rng),
    spawnQueue: [],
    spawnTimer: 0,
    waveState: 'idle',
    waveTimer: 0,
    banner: null,
    shake: 0,
    kills: 0,
    shotsFired: 0,
    combo: 0,
    comboTimer: 0,
    comboMult: 1,
    maxCombo: 0,
  };
  seedTitleBackdrop(world);
  return world;
}

function freshPlayer() {
  return {
    x: VIEW_WIDTH / 2,
    y: VIEW_HEIGHT / 2 + 90,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    alive: true,
    respawnTimer: 0,
    fireCooldown: 0,
    shieldUntil: 0,
    rapidUntil: 0,
    spreadUntil: 0,
    invulnUntil: 0,
  };
}

/** Three parallax star layers drifting slowly downward. */
function makeStarfield(rng) {
  const layers = [];
  for (let layer = 0; layer < FX.starLayers; layer++) {
    const stars = [];
    for (let i = 0; i < FX.starsPerLayer; i++) {
      stars.push({
        x: rng.range(0, VIEW_WIDTH),
        y: rng.range(0, VIEW_HEIGHT),
        size: 0.6 + layer * 0.7 + rng.range(0, 0.8),
        speed: 6 + layer * 14,
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
    layers.push(stars);
  }
  return layers;
}

/** A few slow drones drifting behind the title screen. */
function seedTitleBackdrop(world) {
  const kinds = ['drone', 'drone', 'weaver', 'mine', 'drone'];
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    const spec = ENEMIES[kind];
    // Keep clear of the central text band (y 230..510) so the title,
    // the start prompt and the controls line are never covered.
    const y = world.rng.chance(0.5)
      ? world.rng.range(120, 200)
      : world.rng.range(520, 660);
    world.enemies.push({
      kind,
      x: world.rng.range(140, VIEW_WIDTH - 140),
      y,
      vx: world.rng.range(-30, 30),
      vy: world.rng.range(-14, 14),
      hp: spec.hp,
      radius: spec.radius,
      speed: spec.speed,
      score: spec.score,
      fireTimer: world.rng.range(1, 2.4),
      wobble: world.rng.range(0, Math.PI * 2),
      bornAt: 0,
    });
  }
  for (let i = 0; i < 5; i++) {
    const y = world.rng.chance(0.5)
      ? world.rng.range(120, 200)
      : world.rng.range(520, 660);
    world.shards.push({
      x: world.rng.range(200, VIEW_WIDTH - 200),
      y,
      vx: 0,
      vy: 0,
      bornAt: 0,
      life: 999,
    });
  }
}

// ---------------------------------------------------------------- game flow

/** Reset everything and start wave 1. Enter restarts instantly. */
export function startGame(world) {
  world.phase = 'playing';
  world.time = 0;
  world.wave = 1;
  world.score = 0;
  world.lives = PLAYER.startLives;
  world.player = freshPlayer();
  world.bullets = [];
  world.enemyBullets = [];
  world.enemies = [];
  world.shards = [];
  world.powerups = [];
  world.particles = [];
  world.kills = 0;
  world.shotsFired = 0;
  world.combo = 0;
  world.comboTimer = 0;
  world.comboMult = 1;
  world.maxCombo = 0;
  world.shake = 0;
  beginWave(world, 1);
}

/** Announce a wave and fill its spawn queue from the wave table. */
export function beginWave(world, number) {
  world.wave = number;
  world.waveState = 'spawning';
  world.spawnQueue = buildWaveQueue(world.rng, number);
  world.spawnTimer = 0.4;
  showBanner(world, `WAVE ${number}`, waveHint(number));
}

function waveHint(number) {
  if (number === 1) return 'COLLECT SHARDS  •  DODGE THE VOID DRONES';
  if (number === 2) return 'WEAVERS INBOUND  •  WATCH THE SIDES';
  if (number === 3) return 'SPITTERS FIRE BACK  •  KEEP MOVING';
  if (number === 4) return 'BRUTES INBOUND  •  FOCUS FIRE';
  return 'THE VOID GROWS HUNGRY';
}

/** The mix of enemies a wave throws at the player. */
export function buildWaveQueue(rng, number) {
  const queue = [];
  const w = WAVES;
  const drones = w.baseDrones + w.dronesPerWave * number;
  const weavers = number >= w.weaversFromWave ? w.weaversPerWave * (number - 1) : 0;
  const mines = number >= w.minesFromWave ? w.minesPerWave * (number - 1) + 1 : 0;
  const spitters = number >= w.spittersFromWave ? w.spittersPerWave * (number - 2) + 1 : 0;
  const splitters = number >= w.splittersFromWave ? w.splittersPerWave * (number - 2) : 0;
  const brutes = number >= w.brutesFromWave ? w.brutesPerWave * (number - 3) : 0;
  for (let i = 0; i < drones; i++) queue.push('drone');
  for (let i = 0; i < weavers; i++) queue.push('weaver');
  for (let i = 0; i < mines; i++) queue.push('mine');
  for (let i = 0; i < spitters; i++) queue.push('spitter');
  for (let i = 0; i < splitters; i++) queue.push('splitter');
  for (let i = 0; i < brutes; i++) queue.push('brute');
  // Shuffle so the wave never arrives in a predictable parade.
  return rng.shuffle(queue);
}

function showBanner(world, text, subtext) {
  world.banner = { text, subtext: subtext || '', until: world.time + 2.2 };
}

export function addScore(world, points) {
  world.score += points;
  if (world.score > world.hiScore) world.hiScore = world.score;
}

// ---------------------------------------------------------------- spawning

/** Pick an edge point at least 220 px from the player. */
function pickSpawnPoint(world) {
  const p = world.player;
  for (let tries = 0; tries < 12; tries++) {
    const edge = world.rng.int(0, 3);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = world.rng.range(40, VIEW_WIDTH - 40); y = 50; }
    if (edge === 1) { x = world.rng.range(40, VIEW_WIDTH - 40); y = VIEW_HEIGHT - 50; }
    if (edge === 2) { x = 50; y = world.rng.range(80, VIEW_HEIGHT - 80); }
    if (edge === 3) { x = VIEW_WIDTH - 50; y = world.rng.range(80, VIEW_HEIGHT - 80); }
    if (distance(x, y, p.x, p.y) > 220) return { x, y };
  }
  return { x: 60, y: 60 };
}

export function spawnEnemy(world, kind, x, y) {
  const spec = ENEMIES[kind];
  const growth = Math.min(WAVES.maxSpeedGrowth, 1 + WAVES.speedGrowthPerWave * (world.wave - 1));
  const at = x === undefined ? pickSpawnPoint(world) : { x, y };
  const enemy = {
    kind,
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    hp: spec.hp,
    radius: spec.radius,
    speed: spec.speed * growth,
    score: spec.score,
    fireTimer: world.rng.range(1.2, 2.6),
    wobble: world.rng.range(0, Math.PI * 2),
    bornAt: world.time,
    flash: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

function dropShards(world, x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng.angle();
    const speed = world.rng.range(40, 130);
    world.shards.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      bornAt: world.time,
      life: SHARDS.lifeSeconds,
    });
  }
}

function dropPowerup(world, x, y, forceKind) {
  const kind = forceKind || world.rng.pick(POWERUPS.kinds);
  world.powerups.push({
    kind,
    x,
    y,
    vx: world.rng.range(-20, 20),
    vy: POWERUPS.fallSpeed,
    bornAt: world.time,
    life: POWERUPS.lifeSeconds,
  });
}

function explodeAt(world, x, y, colour, count, speed = 220) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng.angle();
    const v = world.rng.range(speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: world.rng.range(0.35, FX.particleLife),
      maxLife: FX.particleLife,
      size: world.rng.range(2, 5),
      colour,
    });
  }
}

// ---------------------------------------------------------------- combat

function fireBullet(world, audio) {
  const p = world.player;
  const interval = world.time < p.rapidUntil ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
  if (p.fireCooldown > 0) return;
  p.fireCooldown = interval;
  world.shotsFired += 1;
  const spread = world.time < p.spreadUntil;
  const angles = spread ? [-0.15, 0, 0.15] : [0];
  for (const offset of angles) {
    const a = p.angle + offset;
    world.bullets.push({
      x: p.x + Math.cos(a) * (p.radius + 6),
      y: p.y + Math.sin(a) * (p.radius + 6),
      vx: Math.cos(a) * PLAYER.bulletSpeed,
      vy: Math.sin(a) * PLAYER.bulletSpeed,
      radius: PLAYER.bulletRadius,
      damage: PLAYER.bulletDamage,
      life: PLAYER.bulletLife,
    });
  }
  if (audio) audio.shoot();
}

/** An enemy dies: combo, score, shards, maybe a power-up, a bright explosion. */
function killEnemy(world, enemy, audio) {
  // Kill streak: each kill inside the window raises the combo; every
  // few chained kills lift the score multiplier by one, up to the cap.
  world.combo += 1;
  world.comboTimer = COMBO.windowSeconds;
  if (world.combo > world.maxCombo) world.maxCombo = world.combo;
  world.comboMult = Math.min(
    COMBO.maxMultiplier,
    1 + Math.floor(world.combo / COMBO.killsPerTier),
  );
  addScore(world, enemy.score * world.comboMult);
  world.kills += 1;
  // A kill thumps the camera a little; a brute's death thumps it more.
  world.shake = Math.max(
    world.shake,
    enemy.kind === 'brute' ? FX.shakeOnBruteKill : FX.shakeOnKill,
  );
  // A splitter cracks into two drones that keep fighting.
  if (enemy.kind === 'splitter') {
    for (const side of [-1, 1]) {
      const pup = spawnEnemy(world, 'drone', enemy.x + side * 26, enemy.y);
      const a = world.rng.angle();
      pup.vx = Math.cos(a) * 60;
      pup.vy = Math.sin(a) * 60;
    }
  }
  const colour = enemy.kind === 'brute' ? '#b678ff'
    : enemy.kind === 'mine' ? '#ff3b30'
    : enemy.kind === 'weaver' ? '#ff8a3d'
    : enemy.kind === 'spitter' ? '#3dffb8'
    : enemy.kind === 'splitter' ? '#ff9f1c' : '#ff4fd8';
  explodeAt(world, enemy.x, enemy.y, colour, enemy.kind === 'brute' ? 40 : FX.explosionParticles, 260);
  explodeAt(world, enemy.x, enemy.y, '#ffffff', 8, 140);
  dropShards(world, enemy.x, enemy.y, enemy.kind === 'brute' ? 4 : world.rng.int(1, 3));
  if (enemy.kind === 'brute') {
    if (world.rng.chance(0.5)) dropPowerup(world, enemy.x, enemy.y);
  } else if (world.rng.chance(POWERUPS.lifeDropChance)) {
    dropPowerup(world, enemy.x, enemy.y, 'life');
  } else if (world.rng.chance(POWERUPS.dropChance)) {
    dropPowerup(world, enemy.x, enemy.y);
  }
  if (audio) audio.explosion(enemy.kind === 'brute');
}

/** The player takes a hit: shield eats it, or a life is lost. */
function damagePlayer(world, audio) {
  const p = world.player;
  if (!p.alive || world.time < p.invulnUntil) return;
  if (world.time < p.shieldUntil) {
    p.shieldUntil = 0;
    p.invulnUntil = world.time + 1.2;
    world.shake = Math.max(world.shake, FX.shakeOnHit);
    explodeAt(world, p.x, p.y, '#4da6ff', 18, 200);
    if (audio) audio.hit();
    return;
  }
  world.lives -= 1;
  world.shake = FX.shakeOnDeath;
  explodeAt(world, p.x, p.y, '#37e6ff', 40, 320);
  explodeAt(world, p.x, p.y, '#ffb347', 20, 200);
  if (audio) audio.hit();
  if (world.lives <= 0) {
    p.alive = false;
    world.phase = 'gameover';
    if (audio) {
      audio.gameOver();
      audio.stopMusic();
    }
  } else {
    p.alive = false;
    p.respawnTimer = PLAYER.respawnSeconds;
  }
}

function applyPowerup(world, kind, audio) {
  const p = world.player;
  if (kind === 'shield') p.shieldUntil = world.time + PLAYER.shieldSeconds;
  if (kind === 'rapid') p.rapidUntil = world.time + PLAYER.rapidSeconds;
  if (kind === 'spread') p.spreadUntil = world.time + PLAYER.spreadSeconds;
  if (kind === 'life') world.lives = Math.min(PLAYER.maxLives, world.lives + 1);
  explodeAt(world, p.x, p.y, '#7dff5e', 14, 160);
  if (audio) audio.powerup();
}

// ---------------------------------------------------------------- update

/**
 * Advance the world by dt seconds.
 * input: { moveX, moveY, aimX, aimY, firing } — live keys or a scripted pilot.
 * audio: the audio engine, or null for silent deterministic simulation.
 */
export function updateWorld(world, dt, input, audio) {
  world.time += dt;
  updateStarfield(world, dt);
  updateParticles(world, dt);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  if (world.phase === 'title') {
    driftBackdrop(world, dt);
    return;
  }
  if (world.phase === 'gameover') {
    driftBackdrop(world, dt);
    return;
  }
  if (world.phase !== 'playing') return;

  // The combo window ticks down; when it lapses the streak resets.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.comboMult = 1;
    }
  }

  updatePlayer(world, dt, input, audio);
  updateSpawning(world, dt);
  updateEnemies(world, dt, audio);
  updateBullets(world, dt, audio);
  updateShards(world, dt, audio);
  updatePowerups(world, dt, audio);
  updateWaveState(world, dt, audio);
}

function updateStarfield(world, dt) {
  for (const layer of world.stars) {
    for (const star of layer) {
      star.y += star.speed * dt;
      star.twinkle += dt * 2;
      if (star.y > VIEW_HEIGHT + 2) {
        star.y = -2;
        star.x = world.rng.range(0, VIEW_WIDTH);
      }
    }
  }
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96;
    pt.vy *= 0.96;
    pt.life -= dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
}

/** Title / game-over backdrop: enemies drift, shards twinkle, nothing fights. */
function driftBackdrop(world, dt) {
  for (const e of world.enemies) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.wobble += dt;
    if (e.x < 30 || e.x > VIEW_WIDTH - 30) e.vx *= -1;
    if (e.y < 90 || e.y > VIEW_HEIGHT - 90) e.vy *= -1;
  }
}

function updatePlayer(world, dt, input, audio) {
  const p = world.player;
  if (!p.alive) {
    p.respawnTimer -= dt;
    if (p.respawnTimer <= 0 && world.lives > 0) {
      p.alive = true;
      p.x = VIEW_WIDTH / 2;
      p.y = VIEW_HEIGHT / 2 + 90;
      p.vx = 0;
      p.vy = 0;
      p.invulnUntil = world.time + PLAYER.invulnSeconds;
      explodeAt(world, p.x, p.y, '#37e6ff', 16, 180);
    }
    return;
  }
  p.vx += input.moveX * PLAYER.accel * dt;
  p.vy += input.moveY * PLAYER.accel * dt;
  p.vx *= Math.pow(PLAYER.drag, dt * 60);
  p.vy *= Math.pow(PLAYER.drag, dt * 60);
  const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  if (speed > PLAYER.maxSpeed) {
    p.vx = (p.vx / speed) * PLAYER.maxSpeed;
    p.vy = (p.vy / speed) * PLAYER.maxSpeed;
  }
  p.x = clamp(p.x + p.vx * dt, 24, VIEW_WIDTH - 24);
  p.y = clamp(p.y + p.vy * dt, 76, VIEW_HEIGHT - 24);
  p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  p.fireCooldown -= dt;
  if (input.firing) fireBullet(world, audio);
}

function updateSpawning(world, dt) {
  if (world.waveState !== 'spawning') return;
  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0 && world.spawnQueue.length > 0) {
    spawnEnemy(world, world.spawnQueue.shift());
    world.spawnTimer = WAVES.spawnInterval;
  }
  if (world.spawnQueue.length === 0) world.waveState = 'fighting';
}

function updateEnemies(world, dt, audio) {
  const p = world.player;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    e.wobble += dt * 3;
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
    if (e.kind === 'drone' || e.kind === 'brute' || e.kind === 'splitter') {
      e.vx += (dx / d) * e.speed * 2.4 * dt;
      e.vy += (dy / d) * e.speed * 2.4 * dt;
      const sp = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
      if (sp > e.speed) {
        e.vx = (e.vx / sp) * e.speed;
        e.vy = (e.vy / sp) * e.speed;
      }
    } else if (e.kind === 'weaver') {
      const px = -dy / d;
      const py = dx / d;
      const sway = Math.sin(e.wobble) * 0.9;
      e.vx = (dx / d) * e.speed + px * e.speed * sway;
      e.vy = (dy / d) * e.speed + py * e.speed * sway;
    } else if (e.kind === 'mine') {
      e.vx += (dx / d) * e.speed * 0.25 * dt;
      e.vy += (dy / d) * e.speed * 0.25 * dt;
    } else if (e.kind === 'spitter') {
      const want = 260;
      const toward = d > want + 30 ? 1 : d < want - 30 ? -1 : 0;
      e.vx = (dx / d) * e.speed * toward + (-dy / d) * Math.sin(e.wobble * 0.5) * 40;
      e.vy = (dy / d) * e.speed * toward + (dx / d) * Math.sin(e.wobble * 0.5) * 40;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && p.alive && d < 520) {
        e.fireTimer = 2.4;
        world.enemyBullets.push({
          x: e.x,
          y: e.y,
          vx: (dx / d) * 210,
          vy: (dy / d) * 210,
          radius: 7,
          life: 4,
        });
        explodeAt(world, e.x, e.y, '#ff5ce1', 4, 90);
      }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = clamp(e.x, 20, VIEW_WIDTH - 20);
    e.y = clamp(e.y, 70, VIEW_HEIGHT - 20);

    // Touching the player hurts — the one rule every death must explain.
    if (p.alive && world.time >= p.invulnUntil) {
      if (distance(e.x, e.y, p.x, p.y) < e.radius + p.radius - 4) {
        if (world.time < p.shieldUntil) {
          killEnemy(world, e, audio);
          world.enemies.splice(i, 1);
          damagePlayer(world, audio);
        } else {
          killEnemy(world, e, null);
          world.enemies.splice(i, 1);
          damagePlayer(world, audio);
        }
      }
    }
  }

  // Enemy orbs vs the player.
  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    const b = world.enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > VIEW_WIDTH + 20 || b.y < -20 || b.y > VIEW_HEIGHT + 20) {
      world.enemyBullets.splice(i, 1);
      continue;
    }
    if (p.alive && world.time >= p.invulnUntil && distance(b.x, b.y, p.x, p.y) < b.radius + p.radius - 2) {
      world.enemyBullets.splice(i, 1);
      damagePlayer(world, audio);
    }
  }
}

function updateBullets(world, dt, audio) {
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -30 || b.x > VIEW_WIDTH + 30 || b.y < -30 || b.y > VIEW_HEIGHT + 30) {
      world.bullets.splice(i, 1);
      continue;
    }
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const e = world.enemies[j];
      if (distance(b.x, b.y, e.x, e.y) < b.radius + e.radius) {
        world.bullets.splice(i, 1);
        e.hp -= b.damage;
        e.flash = FX.hitFlashSeconds;
        explodeAt(world, b.x, b.y, '#ffe45e', 3, 120);
        if (e.hp <= 0) {
          world.enemies.splice(j, 1);
          killEnemy(world, e, audio);
        }
        break;
      }
    }
  }
}

function updateShards(world, dt, audio) {
  const p = world.player;
  for (let i = world.shards.length - 1; i >= 0; i--) {
    const s = world.shards[i];
    s.life -= dt;
    if (s.life <= 0) {
      world.shards.splice(i, 1);
      continue;
    }
    if (p.alive) {
      const d = distance(s.x, s.y, p.x, p.y);
      if (d < SHARDS.magnetRadius) {
        const pull = SHARDS.magnetSpeed * (1 - d / SHARDS.magnetRadius);
        s.vx += ((p.x - s.x) / Math.max(1, d)) * pull * dt * 6;
        s.vy += ((p.y - s.y) / Math.max(1, d)) * pull * dt * 6;
      }
      if (d < p.radius + SHARDS.radius + 4) {
        world.shards.splice(i, 1);
        addScore(world, SHARDS.score);
        explodeAt(world, s.x, s.y, '#ffd94a', FX.shardParticles, 120);
        if (audio) audio.pickup();
        continue;
      }
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 0.98;
    s.vy *= 0.98;
    s.x = clamp(s.x, 12, VIEW_WIDTH - 12);
    s.y = clamp(s.y, 80, VIEW_HEIGHT - 12);
  }
}

function updatePowerups(world, dt, audio) {
  const p = world.player;
  for (let i = world.powerups.length - 1; i >= 0; i--) {
    const u = world.powerups[i];
    u.life -= dt;
    if (u.life <= 0) {
      world.powerups.splice(i, 1);
      continue;
    }
    u.x += u.vx * dt;
    u.y += u.vy * dt;
    u.x = clamp(u.x, 20, VIEW_WIDTH - 20);
    if (u.y > VIEW_HEIGHT - 20) u.vy *= -1;
    if (p.alive && distance(u.x, u.y, p.x, p.y) < p.radius + POWERUPS.radius) {
      world.powerups.splice(i, 1);
      applyPowerup(world, u.kind, audio);
    }
  }
}

function updateWaveState(world, dt, audio) {
  if (world.waveState === 'fighting' && world.enemies.length === 0 && world.spawnQueue.length === 0) {
    const bonus = WAVES.waveClearBonus * world.wave;
    addScore(world, bonus);
    showBanner(world, `WAVE ${world.wave} CLEAR`, `+${bonus} BONUS`);
    world.waveState = 'between';
    world.waveTimer = WAVES.betweenWavesSeconds;
    if (audio) audio.waveClear();
  } else if (world.waveState === 'between') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) beginWave(world, world.wave + 1);
  }
}
