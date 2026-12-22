// Every sound is synthesized with WebAudio — engine, skids, item jingles,
// countdown beeps, a finish fanfare and a soft marimba loop. No audio files,
// no network. Audio only starts after the player's first gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let musicTimer = 0;
  let musicStep = 0;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);

    // The player's engine: a sawtooth through a low-pass, pitch follows speed.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();

    // Skid / wind noise from a looping white-noise buffer.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    skidSource = ctx.createBufferSource();
    skidSource.buffer = buffer;
    skidSource.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSource.connect(skidFilter).connect(skidGain).connect(master);
    skidSource.start();
    return true;
  }

  function tone(freq, when, duration, type = 'triangle', volume = 0.22, slideTo = null) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, when + duration);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain).connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function noiseBurst(duration, volume, freqFrom, freqTo) {
    if (!ctx) return;
    const source = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqFrom, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(freqTo, ctx.currentTime + duration);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start();
  }

  // A lazy pentatonic marimba loop under the race, two bars, never loud.
  const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99];
  const MELODY = [0, 2, 4, 3, 2, 1, 2, -1, 0, 2, 5, 4, 3, 2, 1, -1];

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Called every frame while racing: engine pitch, skid and the music clock. */
    update(dt, speedPercent, drifting, racing) {
      if (!ctx) return;
      const now = ctx.currentTime;
      const targetFreq = 55 + speedPercent * 165 + (drifting ? 18 : 0);
      engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.045 + speedPercent * 0.05 : 0, now, 0.1);
      skidGain.gain.setTargetAtTime(drifting && racing ? 0.07 : 0, now, 0.08);
      if (racing) {
        musicTimer -= dt;
        if (musicTimer <= 0) {
          musicTimer = 0.24;
          const note = MELODY[musicStep % MELODY.length];
          if (note >= 0) tone(SCALE[note], now, 0.32, 'sine', 0.055);
          if (musicStep % 8 === 0) tone(196, now, 0.5, 'triangle', 0.05);
          musicStep += 1;
        }
      }
    },
    countdown(final) {
      if (!ensure()) return;
      tone(final ? 880 : 440, ctx.currentTime, final ? 0.55 : 0.22, 'square', 0.12);
    },
    pickup() {
      if (!ensure()) return;
      const now = ctx.currentTime;
      tone(659.25, now, 0.12, 'triangle', 0.18);
      tone(987.77, now + 0.09, 0.2, 'triangle', 0.18);
    },
    boost() {
      if (!ensure()) return;
      noiseBurst(0.55, 0.22, 500, 2600);
      tone(220, ctx.currentTime, 0.5, 'sawtooth', 0.06, 660);
    },
    shield() {
      if (!ensure()) return;
      tone(523.25, ctx.currentTime, 0.4, 'sine', 0.16, 1046.5);
    },
    drop() {
      if (!ensure()) return;
      tone(392, ctx.currentTime, 0.18, 'triangle', 0.14, 196);
    },
    spin() {
      if (!ensure()) return;
      tone(700, ctx.currentTime, 0.55, 'square', 0.1, 140);
      noiseBurst(0.35, 0.14, 1800, 400);
    },
    bump() {
      if (!ensure()) return;
      noiseBurst(0.14, 0.2, 300, 120);
    },
    lap(finalLap) {
      if (!ensure()) return;
      const now = ctx.currentTime;
      tone(783.99, now, 0.16, 'triangle', 0.18);
      tone(finalLap ? 1174.66 : 987.77, now + 0.13, 0.3, 'triangle', 0.18);
    },
    finish(won) {
      if (!ensure()) return;
      const now = ctx.currentTime;
      const notes = won ? [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5] : [392, 440, 523.25, 659.25];
      notes.forEach((freq, i) => tone(freq, now + i * 0.16, 0.42, 'triangle', 0.2));
    },
    click() {
      if (!ensure()) return;
      tone(740, ctx.currentTime, 0.07, 'triangle', 0.12);
    },
  };
}
