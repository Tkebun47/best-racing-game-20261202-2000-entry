// Synthesised sound only: a WebAudio engine hum that follows speed, tyre
// noise for drifting and grass, and short beeps/chimes for the race events.
// No audio files, no network. Created lazily on the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let noiseGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      // Looping white-noise buffer for skid / grass rumble.
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 700;
      band.Q.value = 0.8;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(band);
      band.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
    /** Engine hum follows speedRatio 0..1; skid 0..1 is tyre/grass noise. */
    setEngine(speedRatio, skid, racing) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const target = racing ? 0.045 + speedRatio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, t, 0.08);
      const freq = 55 + speedRatio * 165;
      engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
      engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.06);
      engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.1);
      noiseGain.gain.setTargetAtTime(Math.min(0.12, skid * 0.12), t, 0.06);
    },
    countBeep(final) {
      beep(final ? 880 : 440, final ? 0.35 : 0.16, 'square', 0.14);
    },
    checkpoint() {
      beep(660, 0.1, 'sine', 0.14);
      beep(990, 0.16, 'sine', 0.12, 0.08);
    },
    lap() {
      beep(523, 0.12, 'sine', 0.16);
      beep(659, 0.12, 'sine', 0.16, 0.1);
      beep(784, 0.22, 'sine', 0.16, 0.2);
    },
    thud() {
      beep(90, 0.14, 'triangle', 0.22);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.28, 'triangle', 0.15, i * 0.13));
    },
  };
}
