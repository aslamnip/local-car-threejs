export function createAudio() {
  let ctx = null;
  let subOsc = null;
  let midOsc = null;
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

    // Clean, deep, smooth car hum (no harsh sawtooth/pipe whistle/resonance)
    subOsc = ctx.createOscillator();
    midOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    midOsc.type = 'triangle';
    subOsc.frequency.value = 36;
    midOsc.frequency.value = 72;

    const midGain = ctx.createGain();
    midGain.gain.value = 0.25;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 150;
    engineFilter.Q.value = 0.6;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;

    subOsc.connect(engineFilter);
    midOsc.connect(midGain);
    midGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);

    subOsc.start();
    midOsc.start();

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
    const rpmFactor = speedKmh < 3 ? 0.05 : 0.25 + gearSpeed * 0.6 + gearIndex * 0.05;

    const baseFreq = 34 + rpmFactor * 56 + (isAccelerating ? 6 : 0);
    subOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
    midOsc.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.08);
    engineFilter.frequency.setTargetAtTime(125 + rpmFactor * 180 + (isAccelerating ? 45 : 0), now, 0.09);

    const targetVol = 0.028 + rpmFactor * 0.034 + (isAccelerating ? 0.012 : 0);
    engineGain.gain.setTargetAtTime(targetVol, now, 0.09);

    if (rainGain) {
      const targetRain = season === 'rainy' ? 0.038 : 0;
      rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    }

    if (isBraking && speedKmh > 40 && Math.random() < 0.22) {
      playBrakeTick();
    }
  }

  function playBrakeTick() {
    if (!ctx || !noiseBuffer || isMuted) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1600;
    filter.Q.value = 3.5;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.09);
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
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
    gain.gain.setValueAtTime(0.2, now);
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
