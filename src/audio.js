export function createAudio() {
  let ctx = null;
  let subOsc = null;
  let midOsc = null;
  let growlOsc = null;
  let turboOsc = null;
  let turboGain = null;
  let engineFilter = null;
  let engineGain = null;
  let noiseBuffer = null;
  let rainGain = null;
  let rainSource = null;
  let isMuted = false;
  let lastCrashTime = 0;
  let wasAccelerating = false;

  function makeDistortionCurve(amount = 18) {
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  function createNoiseBuffer(audioCtx) {
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    noiseBuffer = createNoiseBuffer(ctx);

    // BMW M / Supercar Exhaust Synth (Sub + Mid + Fifth Growl -> Warm Saturation -> Lowpass)
    subOsc = ctx.createOscillator();
    midOsc = ctx.createOscillator();
    growlOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    midOsc.type = 'triangle';
    growlOsc.type = 'sawtooth';

    subOsc.frequency.value = 42;
    midOsc.frequency.value = 84;
    growlOsc.frequency.value = 126;

    const midGain = ctx.createGain();
    midGain.gain.value = 0.45;
    const growlGain = ctx.createGain();
    growlGain.gain.value = 0.14;

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(14);
    shaper.oversample = '2x';

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 210;
    engineFilter.Q.value = 1.8;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;

    subOsc.connect(shaper);
    midOsc.connect(midGain);
    midGain.connect(shaper);
    growlOsc.connect(growlGain);
    growlGain.connect(shaper);
    shaper.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);

    subOsc.start();
    midOsc.start();
    growlOsc.start();

    // Subtle Turbo Spool Whine at high speed
    turboOsc = ctx.createOscillator();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 1800;
    turboGain = ctx.createGain();
    turboGain.gain.value = 0;
    turboOsc.connect(turboGain);
    turboGain.connect(ctx.destination);
    turboOsc.start();

    // Ambient rain loop
    rainSource = ctx.createBufferSource();
    rainSource.buffer = noiseBuffer;
    rainSource.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.6;

    rainGain = ctx.createGain();
    rainGain.gain.value = 0;

    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(ctx.destination);
    rainSource.start();
  }

  function playExhaustPop() {
    if (!ctx || !noiseBuffer || isMuted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.09);
  }

  function update(speedKmh, isAccelerating, isBraking, isPlaying, season) {
    if (!ctx || !engineGain) return;

    if (!isPlaying || isMuted) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      if (turboGain) turboGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      if (rainGain) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      return;
    }

    // Exhaust burble/pop when lifting off throttle at high speed (like BMW M / Supercar)
    if (wasAccelerating && !isAccelerating && speedKmh > 75) {
      playExhaustPop();
    }
    wasAccelerating = isAccelerating;

    const now = ctx.currentTime;
    const gearSpeed = (speedKmh % 42) / 42;
    const gearIndex = Math.min(5, Math.floor(speedKmh / 42));
    const rpmFactor = speedKmh < 3 ? 0.06 : 0.3 + gearSpeed * 0.64 + gearIndex * 0.05;

    const baseFreq = 40 + rpmFactor * 86 + (isAccelerating ? 12 : 0);
    subOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    midOsc.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.06);
    growlOsc.frequency.setTargetAtTime(baseFreq * 2.98, now, 0.06);
    engineFilter.frequency.setTargetAtTime(190 + rpmFactor * 420 + (isAccelerating ? 140 : 0), now, 0.07);

    const targetVol = 0.036 + rpmFactor * 0.048 + (isAccelerating ? 0.018 : 0);
    engineGain.gain.setTargetAtTime(targetVol, now, 0.08);

    if (turboGain && turboOsc) {
      const turboVol = speedKmh > 90 && isAccelerating ? Math.min(0.012, (speedKmh - 90) * 0.0001) : 0;
      turboOsc.frequency.setTargetAtTime(1800 + rpmFactor * 1400, now, 0.1);
      turboGain.gain.setTargetAtTime(turboVol, now, 0.1);
    }

    if (rainGain) {
      const targetRain = season === 'rainy' ? 0.038 : 0;
      rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    }

    if (isBraking && speedKmh > 35 && Math.random() < 0.25) {
      playBrakeTick();
    }
  }

  function playBrakeTick() {
    if (!ctx || !noiseBuffer || isMuted) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1700;
    filter.Q.value = 4.0;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.1);
  }

  function playHorn() {
    if (!ctx || isMuted) return;
    const now = ctx.currentTime;
    [415, 523].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.02);
      gain.gain.setValueAtTime(0.07, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  function playCashChime() {
    if (!ctx || isMuted) return;
    const now = ctx.currentTime;
    [587, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.3);
    });
  }

  function playCollision() {
    if (!ctx || !noiseBuffer || isMuted) return;
    const nowMs = performance.now();
    if (nowMs - lastCrashTime < 220) return;
    lastCrashTime = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function setMuted(val) {
    isMuted = val;
  }

  return {
    init,
    update,
    playHorn,
    playCashChime,
    playCollision,
    setMuted,
    get isMuted() {
      return isMuted;
    },
  };
}
