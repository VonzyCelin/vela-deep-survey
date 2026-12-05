// audio.js — every sound is synthesized with WebAudio: no audio files, no
// network, nothing to load. A soft thrust hum, a scan ping, a discovery
// chime, a docking clunk and a hull alarm.

/** Create the sound engine. Call resume() from a user gesture to start it. */
export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    thrustNodes: null,
    enabled: false,
  };
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audio.ctx = new AC();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.5;
  audio.master.connect(audio.ctx.destination);
  return audio.ctx;
}

/** Start audio after a user gesture (browsers block sound before one). */
export function resumeAudio(audio) {
  const ctx = ensureContext(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  audio.enabled = true;
}

/** Toggle mute. Returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

function tone(audio, freq, dur, type, vol, when = 0, slideTo = null) {
  if (!audio.enabled || audio.muted) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** The scan ping: a bright two-note blip. */
export function playScan(audio) {
  tone(audio, 880, 0.18, 'sine', 0.25);
  tone(audio, 1320, 0.3, 'sine', 0.18, 0.09);
}

/** The discovery chime: a rising arpeggio when a survey completes. */
export function playDiscovery(audio) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => tone(audio, f, 0.35, 'triangle', 0.22, i * 0.09));
}

/** The docking clunk: a low thud plus a soft confirmation. */
export function playDock(audio) {
  tone(audio, 140, 0.25, 'sine', 0.4, 0, 70);
  tone(audio, 660, 0.2, 'sine', 0.15, 0.15);
}

/** The hull alarm: a short sawtooth warning when something hits. */
export function playAlarm(audio) {
  tone(audio, 220, 0.22, 'sawtooth', 0.16, 0, 180);
  tone(audio, 220, 0.22, 'sawtooth', 0.16, 0.26, 180);
}

/** The flare warning: a low pulsing tone. */
export function playFlare(audio) {
  tone(audio, 98, 0.6, 'sine', 0.3, 0, 65);
}

/** Continuous thrust hum, tied to the engine. Call every frame. */
export function updateThrustHum(audio, thrusting, boosting) {
  if (!audio.enabled || audio.muted) {
    stopThrustHum(audio);
    return;
  }
  const ctx = ensureContext(audio);
  if (!ctx) return;
  if (!thrusting) {
    stopThrustHum(audio);
    return;
  }
  if (!audio.thrustNodes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    gain.gain.value = 0.0;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    osc.start();
    audio.thrustNodes = { osc, gain, filter };
  }
  const target = boosting ? 0.11 : 0.06;
  audio.thrustNodes.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  audio.thrustNodes.osc.frequency.setTargetAtTime(boosting ? 82 : 55, ctx.currentTime, 0.1);
}

function stopThrustHum(audio) {
  if (!audio.thrustNodes) return;
  try {
    audio.thrustNodes.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
    const nodes = audio.thrustNodes;
    audio.thrustNodes = null;
    setTimeout(() => {
      try { nodes.osc.stop(); } catch { /* already stopped */ }
    }, 300);
  } catch { /* audio torn down */ }
}
