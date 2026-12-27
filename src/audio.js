export function createAudio() {
  let ctx = null;
  let subOsc = null;
  let midOsc = null;
  let growlOsc = null;
  let engineFilter = null;
  let engineGain = null;
  let noiseBuffer = null;
  let rainGain = null;
  let rainSource = null;
  let isMuted = false;
  let lastCrashTime = 0;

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

    // Rich Supercar V8/V10 Exhaust Synth (deep sub + warm harmonic + sporty fifth growl)
    subOsc = ctx.createOscillator();
    midOsc = ctx.createOscillator();
    growlOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    midOsc.type = 'triangle';
    growlOsc.type = 'triangle';

    subOsc.frequency.value = 42;
    midOsc.frequency.value = 84;
    growlOsc.frequency.value = 126;

    const midGain = ctx.createGain();
    midGain.gain.value = 0.42;

    const growlGain = ctx.createGain();
    growlGain.gain.value = 0.22;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 190;
    engineFilter.Q.value = 1.6;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;

    subOsc.connect(engineFilter);
    midOsc.connect(midGain);
    midGain.connect(engineFilter);
    growlOsc.connect(growlGain);
    growlGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);

    subOsc.start();
    midOsc.start();
    growlOsc.start();

    // Ambient rain loop (preserved)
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

  function update(speedKmh, isAccelerating, isBraking, isPlaying, season) {
    if (!ctx || !engineGain) return;

    if (!isPlaying || isMuted) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      if (rainGain) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      return;
    }

    const now = ctx.currentTime;
    const gearSpeed = (speedKmh % 42) / 42;
    const gearIndex = Math.min(5, Math.floor(speedKmh / 42));
    const rpmFactor = speedKmh < 3 ? 0.06 : 0.3 + gearSpeed * 0.64 + gearIndex * 0.05;

    const baseFreq = 40 + rpmFactor * 82 + (isAccelerating ? 10 : 0);
    subOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    midOsc.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.06);
    growlOsc.frequency.setTargetAtTime(baseFreq * 3.01, now, 0.06);
    engineFilter.frequency.setTargetAtTime(175 + rpmFactor * 360 + (isAccelerating ? 110 : 0), now, 0.07);

    const targetVol = 0.036 + rpmFactor * 0.048 + (isAccelerating ? 0.018 : 0);
    engineGain.gain.setTargetAtTime(targetVol, now, 0.08);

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
