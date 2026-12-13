// Synthesized sound: WebAudio only, no audio files, no network.
let ctx = null, muted = false, musicTimer = null, step = 0;

export function setMuted(m) { muted = m; if (m && musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
export const isMuted = () => muted;

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const g = c.createGain(); g.gain.value = gain;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.07),
  move: () => { noise(0.12, 0.04); tone(220, 0.1, 'sine', 0.04, 60); },
  hit: () => { noise(0.16, 0.14); tone(140, 0.18, 'square', 0.07, -70); },
  crit: () => { tone(880, 0.22, 'sawtooth', 0.09, 440); noise(0.2, 0.12, 0.03); },
  death: () => tone(320, 0.5, 'triangle', 0.1, -240),
  heal: () => { tone(523, 0.18, 'sine', 0.08); tone(784, 0.24, 'sine', 0.08, 0, 0.1); },
  rally: () => { tone(392, 0.16, 'triangle', 0.1); tone(523, 0.16, 'triangle', 0.1, 0, 0.12); tone(659, 0.3, 'triangle', 0.1, 0, 0.24); },
  turn: () => tone(440, 0.08, 'triangle', 0.05),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, 0, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, 0, i * 0.17)),
  denied: () => tone(180, 0.12, 'square', 0.05),
};

// A slow banner-company march: plucked bass + sparse bell, looped.
const BASS = [110, 110, 131, 98, 110, 110, 147, 131];
const BELL = [440, 0, 523, 0, 659, 0, 523, 440];
export function startMusic() {
  if (musicTimer || muted) return;
  musicTimer = setInterval(() => {
    if (muted) return;
    const i = step++ % 8;
    tone(BASS[i], 0.42, 'triangle', 0.055);
    if (BELL[i]) tone(BELL[i], 0.5, 'sine', 0.03);
    if (i % 2 === 0) noise(0.05, 0.012);
  }, 460);
}
