// STARSHARD — game/src/main.js
// One job: wire everything together — the canvas, the input, the audio,
// the world and the renderer — and run the frame loop. Two modes:
//   * play mode  — requestAnimationFrame, title -> playing -> paused -> gameover.
//   * shot mode  — ?shot=<name>&seed=<n> renders ONE frozen frame from
//     shots.js and stops: no animation loop, so screenshots are exact.
//
// Hi-score is kept in localStorage when the browser allows it; the game
// never depends on it.

import { VIEW_WIDTH, VIEW_HEIGHT } from './config.js';
import { createWorld, startGame, updateWorld } from './world.js';
import { drawFrame } from './render.js';
import { createInput, moveAxis, wasPressed } from './input.js';
import { createAudio } from './audio.js';
import { buildShotScene } from './shots.js';

const HI_SCORE_KEY = 'starshard-hiscore';

function loadHiScore() {
  try {
    const raw = window.localStorage.getItem(HI_SCORE_KEY);
    const n = raw === null ? 0 : parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (err) {
    return 0;
  }
}

function saveHiScore(score) {
  try {
    window.localStorage.setItem(HI_SCORE_KEY, String(score));
  } catch (err) {
    // Private mode / headless: the score just is not persisted.
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seedRaw = parseInt(params.get('seed') || '', 10);
  const seed = Number.isFinite(seedRaw) ? seedRaw : 7;

  // ---- shot mode: one deterministic frame, then stop. ----
  if (shotName) {
    const { world } = buildShotScene(shotName, seed);
    drawFrame(ctx, world);
    document.title = `STARSHARD — shot ${shotName}`;
    return;
  }

  // ---- play mode ----
  const input = createInput();
  input.attach(canvas);
  const audio = createAudio();
  const world = createWorld((Date.now() % 2147483647) || 1, { hiScore: loadHiScore() });

  // Unlock audio on the first gesture; browsers block it before that.
  const unlockOnce = () => {
    audio.unlock();
    audio.startMusic();
  };
  window.addEventListener('keydown', unlockOnce, { once: true });
  canvas.addEventListener('mousedown', unlockOnce, { once: true });

  let last = performance.now();
  let savedHi = world.hiScore;

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;

    if (wasPressed(input, 'KeyM')) audio.toggleMute();

    if (world.phase === 'title' && wasPressed(input, 'Enter')) {
      audio.unlock();
      audio.startMusic();
      startGame(world);
    } else if (world.phase === 'playing' && wasPressed(input, 'KeyP')) {
      world.phase = 'paused';
      audio.stopMusic();
    } else if (world.phase === 'paused' && wasPressed(input, 'KeyP')) {
      world.phase = 'playing';
      audio.startMusic();
    } else if (world.phase === 'gameover' && wasPressed(input, 'Enter')) {
      audio.unlock();
      audio.startMusic();
      startGame(world);
    }

    if (world.phase === 'playing') {
      const axis = moveAxis(input);
      updateWorld(world, dt, {
        moveX: axis.x,
        moveY: axis.y,
        aimX: input.mouse.x,
        aimY: input.mouse.y,
        firing: input.mouse.down,
      }, audio);
      if (world.score > savedHi) {
        savedHi = world.score;
        saveHiScore(savedHi);
      }
    } else if (world.phase === 'title' || world.phase === 'gameover') {
      // Keep the backdrop alive behind the overlays.
      updateWorld(world, dt, {
        moveX: 0, moveY: 0, aimX: VIEW_WIDTH / 2, aimY: 300, firing: false,
      }, null);
    }

    drawFrame(ctx, world);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

boot();
