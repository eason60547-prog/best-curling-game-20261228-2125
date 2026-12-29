// Procedural WebAudio: stone rumble on pebbled ice, granite clicks on
// contact, brush swishes while sweeping, and a little end-of-end chime.
// Everything is synthesised; the game ships no audio files.

let ctx = null;
let rumbleGain = null;
let rumbleFilter = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  // Looping filtered noise = the low roar of a stone on pebble.
  const buffer = noiseBuffer(ctx, 2);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = "lowpass";
  rumbleFilter.frequency.value = 320;
  rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0;
  source.connect(rumbleFilter).connect(rumbleGain).connect(ctx.destination);
  source.start();
  return ctx;
}

function noiseBuffer(audioCtx, seconds) {
  const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * seconds, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04; // brown-ish
    data[i] = last * 3.2;
  }
  return buffer;
}

export function setRumble(speed, muted) {
  if (!ctx || !rumbleGain) return;
  const target = muted ? 0 : Math.min(0.16, speed / 2600);
  rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  rumbleFilter.frequency.setTargetAtTime(240 + speed * 0.9, ctx.currentTime, 0.1);
}

export function stoneClick(strength, muted) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.07);
  gain.gain.setValueAtTime(Math.min(0.5, 0.08 + strength / 420), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.13);
}

export function brushSwish(muted) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 0.18);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2600;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.07, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

export function releaseWhoosh(muted) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 0.4);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.exponentialRampToValueAtTime(1500, t + 0.25);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.09, t + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
}

export function scoreChime(good, muted) {
  if (!ctx || muted) return;
  const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}
