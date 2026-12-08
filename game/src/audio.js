// Every sound is synthesised live with WebAudio: no audio files, no network.
// The context is created on the first user gesture; before that every call is
// a no-op, so staged screenshots stay silent and deterministic.
export function createAudio() {
  return { ctx: null, master: null, muted: false, cheerNodes: [] };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
  } catch {
    return null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

function tone(audio, { freq, freqEnd, type, dur, gain, when = 0 }) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(audio, { dur, gain, filterFreq, type = 'bandpass', when = 0 }) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const t0 = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(audio.master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

/** A short thump when a foot meets the ball. */
export function playKick(audio, hard = false) {
  tone(audio, { freq: hard ? 150 : 110, freqEnd: 55, type: 'sine', dur: 0.12, gain: hard ? 0.5 : 0.32 });
  noise(audio, { dur: 0.06, gain: 0.12, filterFreq: 900, type: 'lowpass' });
}

/** A light click for a pass. */
export function playPass(audio) {
  tone(audio, { freq: 620, freqEnd: 380, type: 'triangle', dur: 0.07, gain: 0.16 });
}

/** A soft board bounce. */
export function playBounce(audio) {
  tone(audio, { freq: 190, freqEnd: 120, type: 'sine', dur: 0.08, gain: 0.14 });
}

/** The referee's whistle: one blast for kick-off, three for full time. */
export function playWhistle(audio, blasts = 1) {
  for (let i = 0; i < blasts; i += 1) {
    tone(audio, { freq: 2350, type: 'square', dur: 0.28, gain: 0.1, when: i * 0.36 });
    tone(audio, { freq: 2480, type: 'square', dur: 0.28, gain: 0.07, when: i * 0.36 });
  }
}

/** A rising crowd swell, used when the ball crosses the line. */
export function playCheer(audio) {
  noise(audio, { dur: 1.6, gain: 0.4, filterFreq: 1100 });
  noise(audio, { dur: 1.1, gain: 0.22, filterFreq: 2400, when: 0.08 });
  tone(audio, { freq: 392, type: 'triangle', dur: 0.5, gain: 0.12, when: 0.05 });
  tone(audio, { freq: 523, type: 'triangle', dur: 0.5, gain: 0.1, when: 0.05 });
}

/** A low horn for a goal. */
export function playHorn(audio) {
  tone(audio, { freq: 220, type: 'sawtooth', dur: 0.7, gain: 0.14 });
  tone(audio, { freq: 277, type: 'sawtooth', dur: 0.7, gain: 0.1, when: 0.02 });
}

/** A dull glove thud for a save. */
export function playSave(audio) {
  tone(audio, { freq: 95, freqEnd: 60, type: 'sine', dur: 0.16, gain: 0.4 });
  noise(audio, { dur: 0.1, gain: 0.15, filterFreq: 500, type: 'lowpass' });
}
