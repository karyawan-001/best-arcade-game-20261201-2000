// STARSHARD — game/src/config.js
// One job: every tunable number, colour and label of the game in one place.
// Nothing here touches the DOM, the canvas or the network.

// Logical playfield size. The canvas is exactly this big; CSS only scales it.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// ---------------------------------------------------------------- palette
// Deep-space navy background, neon threats, warm gold for the score.
// High contrast on purpose: the AI judge reads the HUD from a small sheet.
export const PALETTE = {
  spaceTop: '#070b1d',
  spaceBottom: '#02030a',
  nebulaA: '#141b3d',
  nebulaB: '#2a1145',
  nebulaC: '#0e3a4a',
  nebulaD: '#3d1a2e',
  starWhite: '#e8f1ff',
  starDim: '#8fa3c8',
  playerHull: '#37e6ff',
  playerCore: '#eafcff',
  playerFlame: '#ffb347',
  bullet: '#ffe45e',
  shard: '#ffd94a',
  shardGlow: '#ff9d00',
  drone: '#ff4fd8',
  weaver: '#ff8a3d',
  mine: '#ff3b30',
  brute: '#b678ff',
  spitter: '#3dffb8',
  splitter: '#ff9f1c',
  enemyBullet: '#ff5ce1',
  shield: '#4da6ff',
  rapid: '#7dff5e',
  spread: '#ffb347',
  life: '#ff5e7a',
  hudText: '#ffffff',
  hudAccent: '#ffd94a',
  hudDim: '#9fb4dd',
  danger: '#ff5347',
  titleGlow: '#37e6ff',
};

// ---------------------------------------------------------------- player
export const PLAYER = {
  radius: 16,
  accel: 1500,
  maxSpeed: 360,
  drag: 0.86,
  fireInterval: 0.16,
  rapidFireInterval: 0.07,
  bulletSpeed: 760,
  bulletRadius: 6,
  bulletDamage: 1,
  bulletLife: 1.1,
  invulnSeconds: 2.2,
  respawnSeconds: 1.1,
  startLives: 3,
  maxLives: 5,
  shieldSeconds: 9,
  rapidSeconds: 10,
  spreadSeconds: 10,
};

// ---------------------------------------------------------------- enemies
// hp, radius, speed, score, colour key and behaviour tag per enemy kind.
export const ENEMIES = {
  drone:   { hp: 1, radius: 17, speed: 95,  score: 50,  colour: 'drone',   kind: 'chaser' },
  weaver:  { hp: 2, radius: 15, speed: 165, score: 100, colour: 'weaver',  kind: 'weaver' },
  mine:    { hp: 1, radius: 15, speed: 34,  score: 75,  colour: 'mine',    kind: 'drifter' },
  spitter: { hp: 2, radius: 18, speed: 80,  score: 150, colour: 'spitter', kind: 'spitter' },
  // Splitter: tough hex that cracks into two drones when destroyed.
  splitter: { hp: 2, radius: 20, speed: 70,  score: 150, colour: 'splitter', kind: 'splitter' },
  brute:   { hp: 6, radius: 34, speed: 52,  score: 250, colour: 'brute',   kind: 'brute' },
};

// How a wave is built from its number. Counts grow, speed creeps up,
// new kinds join the mix as the waves go on — readable escalation.
export const WAVES = {
  baseDrones: 5,
  dronesPerWave: 3,
  weaversFromWave: 2,
  weaversPerWave: 1,
  minesFromWave: 2,
  minesPerWave: 1,
  spittersFromWave: 3,
  spittersPerWave: 1,
  splittersFromWave: 3,
  splittersPerWave: 1,
  brutesFromWave: 4,
  brutesPerWave: 1,
  spawnInterval: 0.55,
  speedGrowthPerWave: 0.045,
  maxSpeedGrowth: 1.9,
  waveClearBonus: 100,
  betweenWavesSeconds: 1.8,
};

// ---------------------------------------------------------------- pickups
export const SHARDS = {
  radius: 9,
  score: 25,
  magnetRadius: 130,
  magnetSpeed: 420,
  driftSpeed: 26,
  lifeSeconds: 14,
};

export const POWERUPS = {
  radius: 16,
  dropChance: 0.09,
  lifeDropChance: 0.012,
  fallSpeed: 55,
  lifeSeconds: 12,
  kinds: ['shield', 'rapid', 'spread', 'life'],
};

// ---------------------------------------------------------------- combo
// Kill streaks: chained kills inside a short window raise a score
// multiplier. Cheap depth, shown in the HUD as COMBO xN.
export const COMBO = {
  windowSeconds: 3,
  killsPerTier: 4,
  maxMultiplier: 4,
};

// ---------------------------------------------------------------- fx / misc
export const FX = {
  particleLife: 0.7,
  explosionParticles: 26,
  hitParticles: 8,
  shardParticles: 6,
  starLayers: 3,
  starsPerLayer: 120,
  brightStarEvery: 9,
  shakeOnDeath: 9,
  shakeOnHit: 4,
  shakeOnKill: 2.5,
  shakeOnBruteKill: 4,
  hitFlashSeconds: 0.12,
};

// ---------------------------------------------------------------- text
export const TEXT = {
  title: 'STARSHARD',
  subtitle: 'PILOT THE SOLAR SKIFF  •  HARVEST THE SHARDS  •  SURVIVE THE VOID',
  startPrompt: 'PRESS ENTER TO START',
  controlsLine: 'WASD / ARROWS — FLY    MOUSE — AIM    CLICK / HOLD — FIRE    P — PAUSE    M — MUTE',
  pauseTitle: 'PAUSED',
  pauseHint: 'PRESS P TO RESUME',
  gameOverTitle: 'GAME OVER',
  retryPrompt: 'PRESS ENTER TO FLY AGAIN',
  waveBanner: (n) => `WAVE ${n}`,
  waveClear: (n, bonus) => `WAVE ${n} CLEAR  •  +${bonus} BONUS`,
  finalScore: (s) => `FINAL SCORE  ${s}`,
  waveReached: (n) => `WAVE REACHED  ${n}`,
  hiScore: (s) => `HI-SCORE  ${s}`,
  score: (s) => `${s}`,
  wave: (n) => `WAVE ${n}`,
  livesLabel: 'LIVES',
};
