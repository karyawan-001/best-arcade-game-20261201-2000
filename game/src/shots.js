// STARSHARD — game/src/shots.js
// One job: build the four staged scenes the screenshots are taken from.
// Each scene runs the real world simulation with a seeded RNG and a
// fixed 1/60 s step, driven by a scripted autopilot — no real time,
// no animation frame loop — so the rendered frame is identical every
// time it is captured, from any browser, at any moment.

import { VIEW_WIDTH, VIEW_HEIGHT, ENEMIES, FX } from './config.js';
import { createWorld, startGame, beginWave, updateWorld, spawnEnemy, addScore } from './world.js';

const STEP = 1 / 60;

/** The four staged shots, in the order shots.json lists them. */
export const SHOT_SCENES = ['cover', 'action', 'surge', 'gameover'];

/**
 * Build one staged scene: { world } ready for a single drawFrame().
 * `name` is one of SHOT_SCENES; `seed` drives every random choice.
 */
export function buildShotScene(name, seed) {
  if (name === 'cover') return buildCoverScene(seed);
  if (name === 'action') return buildActionScene(seed);
  if (name === 'surge') return buildSurgeScene(seed);
  if (name === 'gameover') return buildGameOverScene(seed);
  return buildCoverScene(seed);
}

/** Scripted pilot: orbit the centre, aim at the nearest enemy, always fire. */
function autopilotInput(world) {
  const p = world.player;
  const cx = VIEW_WIDTH / 2;
  const cy = VIEW_HEIGHT / 2 + 40;
  const orbit = world.time * 0.9;
  const tx = cx + Math.cos(orbit) * 220;
  const ty = cy + Math.sin(orbit) * 130;
  let moveX = Math.max(-1, Math.min(1, (tx - p.x) / 60));
  let moveY = Math.max(-1, Math.min(1, (ty - p.y) / 60));

  let aimX = p.x;
  let aimY = p.y - 200;
  let nearest = Infinity;
  for (const e of world.enemies) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < nearest) {
      nearest = d;
      aimX = e.x;
      aimY = e.y;
    }
  }
  // Never fly off the top HUD strip.
  if (ty < 130) moveY = Math.max(moveY, 0.2);
  return { moveX, moveY, aimX, aimY, firing: true };
}

/** Run the world forward N fixed steps under the autopilot. */
function simulate(world, steps, audio = null) {
  for (let i = 0; i < steps; i++) {
    updateWorld(world, STEP, autopilotInput(world), audio);
    if (world.phase === 'gameover') break;
  }
  return world;
}

// ---------------------------------------------------------------- scenes

/** Title screen: STARSHARD, PRESS ENTER, skiff, drones, starfield, HUD. */
function buildCoverScene(seed) {
  const world = createWorld(seed, { hiScore: 5000 });
  world.phase = 'title';
  world.time = 2.4;
  // Let the backdrop drift a little so the frame feels alive, not empty.
  for (let i = 0; i < 90; i++) {
    updateWorld(world, STEP, { moveX: 0, moveY: 0, aimX: 640, aimY: 300, firing: false }, null);
  }
  world.time = 2.4;
  // Title clearance: the title glyphs sit at y ~187..250, x ~350..930.
  // Any backdrop drone whose circle overlaps that band gets lifted just
  // above it so no drone ever touches a letter (seed 7 put one on the D).
  for (const e of world.enemies) {
    const overlapsTitle =
      e.x + e.radius > 350 && e.x - e.radius < 930 &&
      e.y + e.radius > 180 && e.y - e.radius < 252;
    if (overlapsTitle) e.y = 180 - e.radius - 10;
  }
  // Park the skiff under the title text so the cover shows the ship.
  world.player.x = 640;
  world.player.y = 565;
  world.player.angle = -Math.PI / 2;
  for (const [sx, sy] of [[555, 540], [725, 545], [640, 615], [470, 600], [810, 600]]) {
    world.shards.push({ x: sx, y: sy, vx: 0, vy: 0, bornAt: 0, life: 999 });
  }
  // Freeze time where sin(time*4) is ~1 so PRESS ENTER renders at full
  // brightness instead of mid-pulse.
  world.time = 8.247;
  return { world };
}

/** Wave 2 mid-fight: many enemies, bullets, particles and shards. */
function buildActionScene(seed) {
  const world = createWorld(seed, { hiScore: 5000 });
  startGame(world);
  // Jump straight to wave 2 so the frame is busy from the first second.
  beginWave(world, 2);
  simulate(world, 60 * 7);
  // Guarantee a lively frame even if the pilot cleared most of wave 2.
  if (world.enemies.length < 8) {
    spawnEnemy(world, 'drone', 300, 160);
    spawnEnemy(world, 'weaver', 980, 200);
    spawnEnemy(world, 'mine', 700, 150);
    spawnEnemy(world, 'drone', 1120, 300);
    spawnEnemy(world, 'drone', 900, 500);
    spawnEnemy(world, 'weaver', 120, 460);
  }
  // Polish: the left half was nearly empty and no bullets were visible.
  // Reinforce the left side, fan visible bullets toward the upper-left,
  // and stage one fresh explosion there so the frozen frame reads busy.
  spawnEnemy(world, 'drone', 160, 280);
  spawnEnemy(world, 'weaver', 340, 400);
  spawnEnemy(world, 'drone', 230, 560);
  // The new splitter fills the empty bottom-left and shows the enemy
  // that cracks into two drones when destroyed.
  spawnEnemy(world, 'splitter', 200, 620);
  const flashMine = spawnEnemy(world, 'mine', 470, 180);
  // A just-shot mine, mid hit-flash, so the flash reads in the frame.
  flashMine.flash = FX.hitFlashSeconds;
  // Fill the empty centre-right: a spitter (it fires back) and a drone
  // low in the middle so no quadrant of the frame is dead space.
  spawnEnemy(world, 'spitter', 820, 430);
  spawnEnemy(world, 'drone', 560, 620);
  const p = world.player;
  const aimDx = 470 - p.x;
  const aimDy = 180 - p.y;
  const aimLen = Math.sqrt(aimDx * aimDx + aimDy * aimDy);
  const ux = aimDx / aimLen;
  const uy = aimDy / aimLen;
  p.angle = Math.atan2(aimDy, aimDx);
  // Seven bullets in a slightly fanned stream so the fire reads as a
  // stream, not a dotted line, when the frame is shrunk.
  for (let i = 0; i < 7; i++) {
    const d = 70 + i * 55;
    const side = (i % 3) - 1;
    world.bullets.push({
      x: p.x + ux * d - uy * side * 12, y: p.y + uy * d + ux * side * 12,
      vx: ux * 760, vy: uy * 760,
      radius: 6, damage: 1, life: 1,
    });
  }
  // Fresh explosion at (420, 330): particles spread as if ~0.18 s old.
  const boom = { x: 420, y: 330 };
  for (let i = 0; i < 26; i++) {
    const a = world.rng.angle();
    const sp = world.rng.range(66, 260);
    const off = sp * 0.18;
    world.particles.push({
      x: boom.x + Math.cos(a) * off, y: boom.y + Math.sin(a) * off,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: world.rng.range(0.35, 0.7), maxLife: 0.7,
      size: world.rng.range(2, 5), colour: '#ff4fd8',
    });
  }
  for (let i = 0; i < 8; i++) {
    const a = world.rng.angle();
    const sp = world.rng.range(42, 140);
    const off = sp * 0.18;
    world.particles.push({
      x: boom.x + Math.cos(a) * off, y: boom.y + Math.sin(a) * off,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: world.rng.range(0.35, 0.7), maxLife: 0.7,
      size: world.rng.range(2, 5), colour: '#ffffff',
    });
  }
  for (const [sx, sy] of [[398, 312], [444, 348]]) {
    world.shards.push({ x: sx, y: sy, vx: 0, vy: 0, bornAt: world.time, life: 999 });
  }
  // Second, smaller explosion on the right so both halves of the frame
  // carry action: orange burst at (880, 420), ~0.15 s old.
  const boom2 = { x: 880, y: 420 };
  for (let i = 0; i < 18; i++) {
    const a = world.rng.angle();
    const sp = world.rng.range(50, 210);
    const off = sp * 0.15;
    world.particles.push({
      x: boom2.x + Math.cos(a) * off, y: boom2.y + Math.sin(a) * off,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: world.rng.range(0.35, 0.7), maxLife: 0.7,
      size: world.rng.range(2, 5), colour: '#ff8a3d',
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = world.rng.angle();
    const sp = world.rng.range(40, 120);
    const off = sp * 0.15;
    world.particles.push({
      x: boom2.x + Math.cos(a) * off, y: boom2.y + Math.sin(a) * off,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: world.rng.range(0.35, 0.7), maxLife: 0.7,
      size: world.rng.range(2, 5), colour: '#ffffff',
    });
  }
  for (const [sx, sy] of [[856, 402], [904, 438]]) {
    world.shards.push({ x: sx, y: sy, vx: 0, vy: 0, bornAt: world.time, life: 999 });
  }
  return { world };
}

/** Wave 4 surge: dense enemies, a visible power-up, shield ring active. */
function buildSurgeScene(seed) {
  const world = createWorld(seed, { hiScore: 5000 });
  startGame(world);
  beginWave(world, 4);
  simulate(world, 60 * 8);
  const p = world.player;
  // The shield must be visibly on for this shot.
  p.shieldUntil = world.time + 8;
  p.spreadUntil = world.time + 6;
  if (world.enemies.length < 10) {
    spawnEnemy(world, 'brute', 900, 170);
    spawnEnemy(world, 'spitter', 250, 180);
    spawnEnemy(world, 'weaver', 1100, 260);
    spawnEnemy(world, 'drone', 420, 140);
    spawnEnemy(world, 'mine', 760, 200);
    spawnEnemy(world, 'drone', 180, 500);
    spawnEnemy(world, 'mine', 1050, 480);
  }
  // A shield power-up floating in the open, easy to spot.
  world.powerups.push({
    kind: 'shield', x: 640, y: 300, vx: 0, vy: 0,
    bornAt: world.time, life: 12,
  });
  // A rapid power-up on the left so the frame shows two pickups.
  world.powerups.push({
    kind: 'rapid', x: 300, y: 430, vx: 0, vy: 0,
    bornAt: world.time, life: 12,
  });
  // The new splitter sits in the open centre so the frame shows the
  // enemy that cracks into two drones when destroyed.
  spawnEnemy(world, 'splitter', 520, 340);
  // A spread fan mid-flight: three angles, three bullets each, so the
  // spread shot reads as a fan instead of three lonely dots.
  const fan = [-0.35, 0, 0.35];
  for (const off of fan) {
    const a = Math.atan2(-420, 500) + off;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    for (let i = 0; i < 3; i++) {
      const d = 70 + i * 55;
      world.bullets.push({
        x: p.x + ux * d, y: p.y + uy * d,
        vx: ux * 760, vy: uy * 760,
        radius: 6, damage: 1, life: 1,
      });
    }
  }
  return { world };
}

/** Game over: big GAME OVER, FINAL SCORE and the wave reached. */
function buildGameOverScene(seed) {
  const world = createWorld(seed, { hiScore: 8450 });
  startGame(world);
  beginWave(world, 4);
  simulate(world, 60 * 6);
  // Force the ending the shot needs: score and wave are set, then the
  // run ends the honest way — the player is destroyed, lives hit zero.
  addScore(world, Math.max(0, 8450 - world.score));
  world.lives = 1;
  world.player.invulnUntil = 0;
  world.player.shieldUntil = 0;
  // Drop a brute on top of the player so the death is visible and real.
  const p = world.player;
  const brute = {
    kind: 'brute', x: p.x, y: p.y - 40, vx: 0, vy: 60,
    hp: ENEMIES.brute.hp, radius: ENEMIES.brute.radius,
    speed: ENEMIES.brute.speed, score: ENEMIES.brute.score,
    fireTimer: 2, wobble: 0, bornAt: world.time,
  };
  world.enemies.push(brute);
  for (let i = 0; i < 40 && world.phase !== 'gameover'; i++) {
    updateWorld(world, STEP, { moveX: 0, moveY: 0, aimX: p.x, aimY: p.y - 100, firing: false }, null);
  }
  if (world.phase !== 'gameover') {
    world.phase = 'gameover';
    world.player.alive = false;
    world.lives = 0;
  }
  world.score = 8450;
  world.hiScore = 8450;
  world.wave = 4;
  // Text clearance: the GAME OVER block sits at x ~380..900, y ~180..520.
  // Any backdrop enemy or shard overlapping that band gets pushed above
  // or below it, so no circle ever sits on a letter (seed 7 put one on
  // the O of OVER). Same treatment the cover gives the title.
  let flip = false;
  const clearBand = (o) => {
    const overlaps =
      o.x + (o.radius || 9) > 380 && o.x - (o.radius || 9) < 900 &&
      o.y + (o.radius || 9) > 180 && o.y - (o.radius || 9) < 520;
    if (overlaps) {
      o.y = flip ? 560 + (o.radius || 9) : 150 - (o.radius || 9);
      flip = !flip;
    }
  };
  for (const e of world.enemies) clearBand(e);
  for (const s of world.shards) clearBand(s);
  // Power-ups, enemy orbs and explosion particles can land on the text
  // too — a life power-up dropped by the killing brute sat on the O of
  // OVER, ringed by its pickup burst. Clear them all the same way.
  for (const u of world.powerups) clearBand(u);
  for (const b of world.enemyBullets) clearBand(b);
  for (const pt of world.particles) clearBand(pt);
  // Freeze time where sin(time*4) is ~1 so PRESS ENTER renders at full
  // brightness instead of mid-pulse.
  world.time = 8.247;
  return { world };
}
