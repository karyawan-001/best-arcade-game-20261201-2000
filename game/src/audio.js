// STARSHARD — game/src/audio.js
// One job: every sound the game makes, synthesised live with WebAudio
// oscillators — no audio files, no network. Everything is guarded:
// in a headless browser (or before the first user gesture) the audio
// context may not exist, and the game must keep running silently.

const MUSIC_BASS = [110.0, 110.0, 130.81, 98.0, 110.0, 146.83, 130.81, 98.0];
const MUSIC_ARP = [440.0, 523.25, 659.25, 523.25, 440.0, 659.25, 783.99, 659.25];

/** Create the audio engine. Call unlock() from a user gesture. */
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    unlock,
    toggleMute,
    shoot,
    explosion,
    hit,
    pickup,
    powerup,
    waveClear,
    gameOver,
    startMusic,
    stopMusic,
  };

  /** Create (or resume) the AudioContext. Safe to call any time. */
  function unlock() {
    try {
      if (!audio.ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        audio.ctx = new Ctor();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = 0.5;
        audio.master.connect(audio.ctx.destination);
      }
      if (audio.ctx.state === 'suspended' && typeof audio.ctx.resume === 'function') {
        const resumed = audio.ctx.resume();
        if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
      }
    } catch (err) {
      audio.ctx = null;
    }
  }

  function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  }

  /** One oscillator blip: frequency glide, gain envelope, then stop. */
  function blip(type, fromHz, toHz, seconds, volume, when = 0) {
    if (!audio.ctx || !audio.master || audio.muted) return;
    try {
      const t0 = audio.ctx.currentTime + when;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(1, fromHz), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), t0 + seconds);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch (err) {
      // A failed blip must never break the game loop.
    }
  }

  /** Short filtered noise burst for explosions. */
  function noiseBurst(seconds, volume) {
    if (!audio.ctx || !audio.master || audio.muted) return;
    try {
      const len = Math.max(1, Math.floor(audio.ctx.sampleRate * seconds));
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.ctx.createBufferSource();
      src.buffer = buffer;
      const gain = audio.ctx.createGain();
      gain.gain.value = volume;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      src.start();
    } catch (err) {
      // Silent fallback.
    }
  }

  function shoot() {
    blip('square', 880, 220, 0.08, 0.12);
  }

  function explosion(big = false) {
    noiseBurst(big ? 0.5 : 0.28, big ? 0.5 : 0.3);
    blip('sine', big ? 160 : 220, 40, big ? 0.5 : 0.3, 0.35);
  }

  function hit() {
    blip('sawtooth', 320, 60, 0.25, 0.3);
    noiseBurst(0.15, 0.2);
  }

  function pickup() {
    blip('sine', 880, 880, 0.07, 0.18);
    blip('sine', 1318, 1318, 0.1, 0.18, 0.06);
  }

  function powerup() {
    blip('triangle', 523, 523, 0.09, 0.22);
    blip('triangle', 659, 659, 0.09, 0.22, 0.08);
    blip('triangle', 784, 784, 0.14, 0.22, 0.16);
  }

  function waveClear() {
    blip('triangle', 392, 392, 0.1, 0.2);
    blip('triangle', 523, 523, 0.1, 0.2, 0.09);
    blip('triangle', 659, 659, 0.16, 0.2, 0.18);
  }

  function gameOver() {
    blip('triangle', 392, 392, 0.22, 0.25);
    blip('triangle', 311, 311, 0.22, 0.25, 0.2);
    blip('triangle', 233, 196, 0.5, 0.25, 0.4);
  }

  /** Tiny bass + arpeggio loop, one step every 180 ms. */
  function startMusic() {
    if (audio.musicTimer) return;
    unlock();
    if (!audio.ctx) return;
    // resume() may not exist on very old engines; never throw here.
    if (audio.ctx.state === 'suspended' && typeof audio.ctx.resume === 'function') {
      const resumed = audio.ctx.resume();
      if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
    }
    audio.musicStep = 0;
    audio.musicTimer = setInterval(() => {
      if (!audio.ctx || audio.muted) return;
      const i = audio.musicStep % 8;
      blip('triangle', MUSIC_BASS[i], MUSIC_BASS[i], 0.17, 0.16);
      if (audio.musicStep % 2 === 0) {
        blip('sine', MUSIC_ARP[i], MUSIC_ARP[i], 0.12, 0.07);
      }
      audio.musicStep += 1;
    }, 180);
  }

  function stopMusic() {
    if (audio.musicTimer) {
      clearInterval(audio.musicTimer);
      audio.musicTimer = null;
    }
  }

  return audio;
}
