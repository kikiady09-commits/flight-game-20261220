// audio.js — everything synthesised with WebAudio: twin-engine hum that
// follows the throttle, wind rush, ring chime, warning horn, touchdown thump.
let ctx = null, engineOsc = null, engineGain = null, windGain = null, master = null;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);

  // Two detuned saws through a low-pass = a lazy radial-engine drone.
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
  engineOsc = [0, 7].map((detune) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth"; osc.frequency.value = 62; osc.detune.value = detune;
    osc.connect(filter); osc.start(); return osc;
  });
  filter.connect(engineGain); engineGain.connect(master);

  // Filtered noise = slipstream, louder with speed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
  const band = ctx.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = 900;
  windGain = ctx.createGain(); windGain.gain.value = 0.0;
  noise.connect(band); band.connect(windGain); windGain.connect(master); noise.start();
}

/** Called every frame while flying; silent until startAudio() on a gesture. */
export function engineSound(throttle, speed, stalled) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const rpm = 52 + throttle * 88;
  for (const osc of engineOsc) osc.frequency.setTargetAtTime(rpm, t, 0.08);
  engineGain.gain.setTargetAtTime(0.05 + throttle * 0.13, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.16, speed / 900) + (stalled ? 0.05 : 0), t, 0.15);
}

function tone(freq, at, dur, type = "sine", gain = 0.22) {
  if (!ctx) return;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
  osc.connect(g); g.connect(master);
  osc.start(ctx.currentTime + at); osc.stop(ctx.currentTime + at + dur + 0.05);
}
export const chimeRing = (n) => { tone(660 + n * 55, 0, 0.35); tone(990 + n * 55, 0.09, 0.45); };
export const hornStall = () => tone(220, 0, 0.22, "square", 0.07);
export const thumpLanding = (hard) => tone(hard ? 58 : 84, 0, 0.4, "sine", hard ? 0.5 : 0.3);
export const fanfareHome = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.6, "triangle", 0.26));
export function silenceEngine() {
  if (!ctx) return;
  engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
}
