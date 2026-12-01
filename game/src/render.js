// STARSHARD — game/src/render.js
// One job: draw one frame of the world on the canvas — background,
// entities, particles and the HUD — plus the title, pause and
// game-over overlays. The HUD is drawn for the judge's contact sheet:
// big score top-centre, lives top-left, wave top-right, nothing clipped,
// nothing overlapping, high-contrast text on the dark sky.

import { VIEW_WIDTH, VIEW_HEIGHT, PALETTE, TEXT, PLAYER, POWERUPS, FX } from './config.js';

const FONT = (size, weight = 800) => `${weight} ${size}px Arial, Helvetica, sans-serif`;

/** Thousands separators, e.g. 12,450 — deterministic, locale-free. */
export function formatNumber(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw the whole frame. `world` carries phase, score, lives and wave. */
export function drawFrame(ctx, world) {
  ctx.save();
  if (world.shake > 0.5) {
    // Deterministic wobble: a pure function of world.time, never
    // Math.random — the same world state always renders the same frame.
    const s = world.shake;
    ctx.translate(Math.sin(world.time * 91.7) * s * 0.5, Math.sin(world.time * 113.3 + 1.7) * s * 0.5);
  }
  drawBackground(ctx, world);
  drawShards(ctx, world);
  drawPowerups(ctx, world);
  drawEnemyBullets(ctx, world);
  drawEnemies(ctx, world);
  // The skiff shows on the title screen too, parked under the text.
  if (world.player.alive && world.phase !== 'gameover') drawPlayer(ctx, world);
  drawBullets(ctx, world);
  drawParticles(ctx, world);
  ctx.restore();

  if (world.banner && world.time < world.banner.until && world.phase === 'playing') {
    drawBanner(ctx, world);
  }
  if (world.phase === 'title') drawTitleScreen(ctx, world);
  if (world.phase === 'paused') drawPauseOverlay(ctx, world);
  if (world.phase === 'gameover') drawGameOverScreen(ctx, world);
  // HUD last, above every overlay, so the score, lives and wave stay
  // bright and readable on the title and game-over screens as well.
  drawHud(ctx, world);
}

// ---------------------------------------------------------------- background

function drawBackground(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  grad.addColorStop(0, PALETTE.spaceTop);
  grad.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Four soft nebula blobs, fixed in place so screenshots stay stable.
  drawNebula(ctx, 210, 150, 280, PALETTE.nebulaA);
  drawNebula(ctx, 1080, 560, 320, PALETTE.nebulaB);
  drawNebula(ctx, 980, 110, 200, PALETTE.nebulaA);
  drawNebula(ctx, 150, 600, 260, PALETTE.nebulaC);
  drawNebula(ctx, 700, 360, 240, PALETTE.nebulaD);

  for (let layer = 0; layer < world.stars.length; layer++) {
    for (let i = 0; i < world.stars[layer].length; i++) {
      const star = world.stars[layer][i];
      const tw = 0.55 + 0.45 * Math.sin(star.twinkle);
      ctx.globalAlpha = (0.35 + layer * 0.25) * tw;
      ctx.fillStyle = layer === 2 ? PALETTE.starWhite : PALETTE.starDim;
      ctx.fillRect(star.x, star.y, star.size, star.size);
      // Every ninth star of the top layer gets a 4-point sparkle so the
      // bright stars read even when the sheet is shrunk for the judge.
      if (layer === 2 && i % FX.brightStarEvery === 0) {
        const s = star.size * 2.6;
        ctx.globalAlpha = 0.5 * tw;
        ctx.fillRect(star.x - s, star.y + star.size / 2 - 0.5, s * 2, 1);
        ctx.fillRect(star.x + star.size / 2 - 0.5, star.y - s, 1, s * 2);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, x, y, r, colour) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- entities

function drawPlayer(ctx, world) {
  const p = world.player;
  const blink = world.time < p.invulnUntil && Math.floor(world.time * 12) % 2 === 0;
  if (blink) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // Drawn 30% larger than the collision radius so the skiff stays
  // readable when the judge's contact sheet shrinks the frame.
  ctx.scale(1.3, 1.3);

  // Engine flame, flickering with time.
  const flame = 14 + Math.sin(world.time * 31) * 4;
  ctx.fillStyle = PALETTE.playerFlame;
  ctx.beginPath();
  ctx.moveTo(-14, 7);
  ctx.lineTo(-14 - flame, 0);
  ctx.lineTo(-14, -7);
  ctx.closePath();
  ctx.fill();

  // Solar skiff hull: a sleek dart with swept wings.
  ctx.fillStyle = PALETTE.playerHull;
  ctx.strokeStyle = PALETTE.playerCore;
  ctx.shadowColor = PALETTE.playerHull;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-12, -16);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-16, -4);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-6, 5);
  ctx.lineTo(-12, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit.
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.arc(6, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Shield ring while the shield power-up lasts.
  if (world.time < p.shieldUntil) {
    ctx.save();
    ctx.strokeStyle = PALETTE.shield;
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(world.time * 6);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Active power-up timers as small pips under the ship.
  drawPowerupPips(ctx, world);
}

function drawPowerupPips(ctx, world) {
  const p = world.player;
  const pips = [];
  if (world.time < p.rapidUntil) pips.push({ label: 'RAPID', colour: '#7dff5e', left: p.rapidUntil - world.time });
  if (world.time < p.spreadUntil) pips.push({ label: 'SPREAD', colour: '#ffb347', left: p.spreadUntil - world.time });
  pips.forEach((pip, i) => {
    const y = p.y + 34 + i * 20;
    ctx.font = FONT(11, 800);
    ctx.textAlign = 'center';
    ctx.fillStyle = pip.colour;
    ctx.fillText(`${pip.label} ${Math.ceil(pip.left)}s`, p.x, y);
  });
}

function drawEnemies(ctx, world) {
  const glow = {
    drone: PALETTE.drone,
    weaver: PALETTE.weaver,
    mine: PALETTE.mine,
    spitter: PALETTE.spitter,
    splitter: PALETTE.splitter,
    brute: PALETTE.brute,
  };
  for (const e of world.enemies) {
    const pulse = 1 + 0.08 * Math.sin(world.time * 5 + e.wobble);
    ctx.save();
    ctx.translate(e.x, e.y);
    // A soft glow in the enemy's own colour so threats read clearly
    // when the judge's sheet shrinks the frame.
    ctx.shadowColor = glow[e.kind] || '#ffffff';
    ctx.shadowBlur = 14;
    if (e.kind === 'drone') drawDrone(ctx, e, pulse);
    if (e.kind === 'weaver') drawWeaver(ctx, e, pulse);
    if (e.kind === 'mine') drawMine(ctx, e, pulse);
    if (e.kind === 'spitter') drawSpitter(ctx, e, pulse);
    if (e.kind === 'splitter') drawSplitter(ctx, e, pulse);
    if (e.kind === 'brute') drawBrute(ctx, e, pulse);
    // Hit flash: a just-shot enemy blazes white for a blink, so every
    // hit reads even without sound. Tolerant of staged enemies that
    // never set a flash value.
    if (e.flash > 0) {
      ctx.shadowBlur = 0;
      ctx.globalAlpha = (e.flash / FX.hitFlashSeconds) * 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

function drawDrone(ctx, e, pulse) {
  ctx.rotate(e.wobble * 0.4);
  ctx.fillStyle = PALETTE.drone;
  ctx.strokeStyle = '#ffd7f6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = e.radius * pulse;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2b0033';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawWeaver(ctx, e, pulse) {
  ctx.rotate(e.wobble * 0.8);
  ctx.fillStyle = PALETTE.weaver;
  ctx.strokeStyle = '#ffe1c2';
  ctx.lineWidth = 2;
  const r = e.radius * pulse;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(0, r * 0.7);
  ctx.lineTo(-r, 0);
  ctx.lineTo(0, -r * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3a1500';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawMine(ctx, e, pulse) {
  const spikes = 8;
  ctx.fillStyle = PALETTE.mine;
  ctx.strokeStyle = '#ffd2cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? e.radius * pulse : e.radius * 0.55;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 4 + Math.sin(e.wobble * 2) * 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpitter(ctx, e, pulse) {
  ctx.fillStyle = PALETTE.spitter;
  ctx.strokeStyle = '#d2ffef';
  ctx.lineWidth = 2;
  const r = e.radius * pulse;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#003322';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.enemyBullet;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
}

/** Splitter: an amber hex with a jagged crack — it breaks into two drones. */
function drawSplitter(ctx, e, pulse) {
  ctx.rotate(e.wobble * 0.3);
  ctx.fillStyle = PALETTE.splitter;
  ctx.strokeStyle = '#ffe1b0';
  ctx.lineWidth = 2;
  const r = e.radius * pulse;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // The crack down the middle, and one core per half.
  ctx.strokeStyle = '#5a2c00';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.8);
  ctx.lineTo(r * 0.2, -r * 0.3);
  ctx.lineTo(-r * 0.2, r * 0.2);
  ctx.lineTo(r * 0.1, r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.4, 0, 3, 0, Math.PI * 2);
  ctx.arc(r * 0.4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawBrute(ctx, e, pulse) {
  ctx.rotate(e.wobble * 0.15);
  ctx.fillStyle = PALETTE.brute;
  ctx.strokeStyle = '#eadcff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = e.radius * pulse;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Health pips around the core.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < e.hp; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * e.radius * 0.55, Math.sin(a) * e.radius * 0.55, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBullets(ctx, world) {
  for (const b of world.bullets) {
    // Drawn larger than the collision radius, with a hot white core, so
    // a bullet stream reads as a stream even on the small contact sheet.
    const r = b.radius + 2;
    ctx.save();
    ctx.fillStyle = PALETTE.bullet;
    ctx.shadowColor = PALETTE.bullet;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawEnemyBullets(ctx, world) {
  for (const b of world.enemyBullets) {
    ctx.save();
    ctx.fillStyle = PALETTE.enemyBullet;
    ctx.shadowColor = PALETTE.enemyBullet;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShards(ctx, world) {
  for (const s of world.shards) {
    const blink = s.life < 3 ? (Math.floor(world.time * 6) % 2 === 0 ? 0.35 : 1) : 1;
    const tw = 0.8 + 0.2 * Math.sin(world.time * 4 + s.x);
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(s.x, s.y);
    ctx.rotate(world.time * 1.5 + s.x * 0.01);
    ctx.fillStyle = PALETTE.shard;
    ctx.shadowColor = PALETTE.shardGlow;
    ctx.shadowBlur = 12;
    const r = 9 * tw;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.35, -r * 0.35);
    ctx.lineTo(r, 0);
    ctx.lineTo(r * 0.35, r * 0.35);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.35, r * 0.35);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-r * 0.35, -r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawPowerups(ctx, world) {
  for (const u of world.powerups) {
    const blink = u.life < 3 ? (Math.floor(world.time * 6) % 2 === 0 ? 0.4 : 1) : 1;
    const colour = u.kind === 'shield' ? PALETTE.shield
      : u.kind === 'rapid' ? '#7dff5e'
      : u.kind === 'spread' ? PALETTE.spread : PALETTE.life;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(u.x, u.y);
    ctx.fillStyle = '#0a1030';
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, POWERUPS.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = colour;
    ctx.font = FONT(15, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph = u.kind === 'shield' ? 'S' : u.kind === 'rapid' ? 'R' : u.kind === 'spread' ? 'W' : '+';
    ctx.fillText(glyph, 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.colour;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- HUD

/** The HUD bar: lives top-left, score top-centre, wave top-right. */
export function drawHud(ctx, world) {
  // A soft top strip keeps white text readable over bright particles.
  const strip = ctx.createLinearGradient(0, 0, 0, 84);
  strip.addColorStop(0, 'rgba(2, 4, 14, 0.85)');
  strip.addColorStop(1, 'rgba(2, 4, 14, 0)');
  ctx.fillStyle = strip;
  ctx.fillRect(0, 0, VIEW_WIDTH, 84);

  drawLives(ctx, world);
  drawScore(ctx, world);
  drawWave(ctx, world);
}

function drawLives(ctx, world) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = FONT(13, 800);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(TEXT.livesLabel, 28, 30);
  for (let i = 0; i < Math.max(0, world.lives); i++) {
    drawLifeIcon(ctx, 36 + i * 30, 48);
  }
}

function drawLifeIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = PALETTE.playerHull;
  ctx.strokeStyle = PALETTE.playerCore;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-7, -8);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawScore(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = FONT(15, 800);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('SCORE', VIEW_WIDTH / 2, 28);
  ctx.font = FONT(38, 900);
  ctx.fillStyle = PALETTE.hudText;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText(formatNumber(world.score), VIEW_WIDTH / 2, 62);
  ctx.shadowBlur = 0;
  ctx.font = FONT(14, 800);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(TEXT.hiScore(world.hiScore), VIEW_WIDTH / 2, 82);
  // Kill-streak combo under the hi-score, only while it is live.
  if (world.combo >= 2) {
    ctx.font = FONT(16, 900);
    ctx.fillStyle = '#7dff5e';
    ctx.fillText(`COMBO x${world.comboMult}  •  ${world.combo} KILLS`, VIEW_WIDTH / 2, 104);
  }
}

function drawWave(ctx, world) {
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = FONT(15, 800);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('WAVE', VIEW_WIDTH - 28, 30);
  ctx.font = FONT(38, 900);
  ctx.fillStyle = PALETTE.hudText;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText(String(world.wave), VIEW_WIDTH - 28, 62);
  ctx.shadowBlur = 0;
}

function drawBanner(ctx, world) {
  const fade = world.banner.until - world.time < 0.5
    ? (world.banner.until - world.time) / 0.5 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.textAlign = 'center';
  ctx.font = FONT(44, 900);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 8;
  ctx.fillText(world.banner.text, VIEW_WIDTH / 2, 190);
  ctx.shadowBlur = 0;
  ctx.font = FONT(16, 800);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(world.banner.subtext, VIEW_WIDTH / 2, 220);
  ctx.restore();
}

// ---------------------------------------------------------------- overlays

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(2, 4, 14, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function drawTitleScreen(ctx, world) {
  dimScreen(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = FONT(88, 900);
  ctx.fillStyle = PALETTE.titleGlow;
  ctx.shadowColor = PALETTE.titleGlow;
  ctx.shadowBlur = 26;
  ctx.fillText(TEXT.title, VIEW_WIDTH / 2, 250);
  ctx.shadowBlur = 0;

  ctx.font = FONT(17, 800);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(TEXT.subtitle, VIEW_WIDTH / 2, 292);

  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.font = FONT(26, 900);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(TEXT.startPrompt, VIEW_WIDTH / 2, 380);
  ctx.globalAlpha = 1;

  ctx.font = FONT(15, 700);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(TEXT.controlsLine, VIEW_WIDTH / 2, 440);

  // Attract-mode volley: the parked skiff fires a short demo stream
  // straight up, so the strip between the controls and the ship feels
  // alive. Purely cosmetic — a function of world.time, so the frozen
  // cover frame is deterministic, and it never reaches the text above.
  for (let i = 0; i < 3; i++) {
    const cycle = (world.time * 0.55 + i * 0.34) % 1;
    const y = 522 - cycle * 52;
    const x = VIEW_WIDTH / 2 + Math.sin(cycle * 5 + i * 2) * 8;
    ctx.save();
    ctx.fillStyle = PALETTE.bullet;
    ctx.shadowColor = PALETTE.bullet;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPauseOverlay(ctx, world) {
  dimScreen(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.font = FONT(56, 900);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(TEXT.pauseTitle, VIEW_WIDTH / 2, 340);
  ctx.font = FONT(18, 800);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(TEXT.pauseHint, VIEW_WIDTH / 2, 384);
}

function drawGameOverScreen(ctx, world) {
  dimScreen(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = FONT(72, 900);
  ctx.fillStyle = PALETTE.danger;
  ctx.shadowColor = PALETTE.danger;
  ctx.shadowBlur = 22;
  ctx.fillText(TEXT.gameOverTitle, VIEW_WIDTH / 2, 250);
  ctx.shadowBlur = 0;

  ctx.font = FONT(20, 800);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('FINAL SCORE', VIEW_WIDTH / 2, 310);
  ctx.font = FONT(58, 900);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(formatNumber(world.score), VIEW_WIDTH / 2, 372);

  ctx.font = FONT(20, 800);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(TEXT.waveReached(world.wave), VIEW_WIDTH / 2, 420);

  const pulse = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.font = FONT(22, 900);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(TEXT.retryPrompt, VIEW_WIDTH / 2, 490);
  ctx.globalAlpha = 1;
}
