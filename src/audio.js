export function createAudio() {
  let ctx = null;
  let masterCompressor = null;
  let subOsc = null;
  let midOsc = null;
  let engineFilter = null;
  let engineGain = null;
  let engineNoiseSource = null; // off-road roughness layer
  let engineNoiseFilter = null;
  let engineNoiseGain = null;
  let noiseBuffer = null;
  let rainGain = null;
  let rainSource = null;
  let rainLowGain = null; // low body under the rain hiss
  let windGain = null; // soft village wind
  let leavesGain = null; // faint leaves rustle over the wind
  let isMuted = false;
  let lastCrashTime = 0;
  let sirenOsc = null;
  let sirenLfo = null;
  let sirenGain = null;
  let sirenOn = false;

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

    // Master limiter/compressor so loud car audio stays punchy without clipping
    masterCompressor = ctx.createDynamicsCompressor();
    masterCompressor.threshold.value = -10;
    masterCompressor.knee.value = 12;
    masterCompressor.ratio.value = 6;
    masterCompressor.attack.value = 0.005;
    masterCompressor.release.value = 0.15;
    masterCompressor.connect(ctx.destination);

    // Clean, deep, loud car hum
    subOsc = ctx.createOscillator();
    midOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    midOsc.type = 'triangle';
    subOsc.frequency.value = 40;
    midOsc.frequency.value = 80;

    const midGain = ctx.createGain();
    midGain.gain.value = 0.45;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 220;
    engineFilter.Q.value = 0.7;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;

    subOsc.connect(engineFilter);
    midOsc.connect(midGain);
    midGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterCompressor);

    subOsc.start();
    midOsc.start();

    // Off-road roughness: looped noise through a low bandpass, gain driven
    // by update()'s offroad parameter (silent on tarmac).
    engineNoiseSource = ctx.createBufferSource();
    engineNoiseSource.buffer = noiseBuffer;
    engineNoiseSource.loop = true;
    engineNoiseFilter = ctx.createBiquadFilter();
    engineNoiseFilter.type = 'bandpass';
    engineNoiseFilter.frequency.value = 420;
    engineNoiseFilter.Q.value = 0.8;
    engineNoiseGain = ctx.createGain();
    engineNoiseGain.gain.value = 0;
    engineNoiseSource.connect(engineNoiseFilter);
    engineNoiseFilter.connect(engineNoiseGain);
    engineNoiseGain.connect(masterCompressor);
    engineNoiseSource.start();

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

    // Ambient village layer (noise only: no azan, bird or animal sounds).
    // Rain gets a low rumble body; otherwise a soft wind with a faint
    // leaves rustle on top. Gains are driven by update()'s season.
    const rainLowSource = ctx.createBufferSource();
    rainLowSource.buffer = noiseBuffer;
    rainLowSource.loop = true;
    rainLowSource.playbackRate.value = 0.5;
    const rainLowFilter = ctx.createBiquadFilter();
    rainLowFilter.type = 'lowpass';
    rainLowFilter.frequency.value = 650;
    rainLowGain = ctx.createGain();
    rainLowGain.gain.value = 0;
    rainLowSource.connect(rainLowFilter);
    rainLowFilter.connect(rainLowGain);
    rainLowGain.connect(masterCompressor);
    rainLowSource.start();

    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    windSource.playbackRate.value = 0.7;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.4;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterCompressor);
    windSource.start();

    const leavesSource = ctx.createBufferSource();
    leavesSource.buffer = noiseBuffer;
    leavesSource.loop = true;
    leavesSource.playbackRate.value = 1.35;
    const leavesFilter = ctx.createBiquadFilter();
    leavesFilter.type = 'bandpass';
    leavesFilter.frequency.value = 2800;
    leavesFilter.Q.value = 0.45;
    leavesGain = ctx.createGain();
    leavesGain.gain.value = 0;
    leavesSource.connect(leavesFilter);
    leavesFilter.connect(leavesGain);
    leavesGain.connect(masterCompressor);
    leavesSource.start();
  }

  // offroad (optional, 0..1): engine load + roughness noise off tarmac.
  // Existing 5-argument calls keep working (offroad defaults to 0).
  function update(speedKmh, isAccelerating, isBraking, isPlaying, season, offroad = 0) {
    if (!ctx || !engineGain) return;

    if (!isPlaying || isMuted) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      if (engineNoiseGain) engineNoiseGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      if (rainGain) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      if (rainLowGain) rainLowGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      if (windGain) windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      if (leavesGain) leavesGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      return;
    }

    const now = ctx.currentTime;
    const rough = Math.min(1, Math.max(0, Number(offroad) || 0));
    const gearSpeed = (speedKmh % 42) / 42;
    const gearIndex = Math.min(5, Math.floor(speedKmh / 42));
    // Idle still revs a little on the throttle, even standing still.
    const rpmFactor = speedKmh < 3
      ? 0.07 + (isAccelerating ? 0.23 : 0)
      : 0.25 + gearSpeed * 0.6 + gearIndex * 0.05;

    // Pitch climbs with rpm/throttle; off-road load strains it slightly.
    const baseFreq = 40 + rpmFactor * 66 + (isAccelerating ? 9 : 0) + rough * 4;
    subOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
    midOsc.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.08);
    engineFilter.frequency.setTargetAtTime(
      190 + rpmFactor * 390 + (isAccelerating ? 90 : 0) + rough * 60, now, 0.09
    );

    // Idle is audible whenever playing; volume swells with speed/throttle.
    const activity = Math.min(1, speedKmh / 20 + (isAccelerating ? 0.6 : 0));
    const idleVol = 0.15;
    const activeVol = 0.36 + rpmFactor * 0.46 + (isAccelerating ? 0.14 : 0) + rough * 0.05;
    const targetVol = Math.min(0.95, idleVol + (activeVol - idleVol) * activity);
    engineGain.gain.setTargetAtTime(targetVol, now, 0.09);

    // Roughness noise: only off-road and rolling, brighter with speed.
    if (engineNoiseGain && engineNoiseFilter) {
      const rolling = Math.min(1, speedKmh / 45);
      engineNoiseGain.gain.setTargetAtTime(rough * rolling * 0.16, now, 0.1);
      engineNoiseFilter.frequency.setTargetAtTime(320 + speedKmh * 6 + rough * 180, now, 0.1);
    }

    // Ambient: rain noise in the rainy season, soft village wind/leaves
    // otherwise. Slow combined-sine gusts keep it from sounding looped.
    const gust = 0.75 + 0.25 * Math.sin(now * 0.13) +
      0.15 * Math.sin(now * 0.041 + 1.7);
    if (rainGain) {
      const targetRain = season === 'rainy' ? 0.35 : 0;
      rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    }
    if (rainLowGain) {
      rainLowGain.gain.setTargetAtTime(season === 'rainy' ? 0.07 : 0, now, 0.3);
    }
    if (windGain) {
      const baseWind = season === 'winter' ? 0.06
        : season === 'autumn' ? 0.048
        : season === 'rainy' ? 0.042
        : 0.034; // summer
      const speedWind = Math.min(1, speedKmh / 120) * 0.018;
      windGain.gain.setTargetAtTime((baseWind + speedWind) * gust, now, 0.4);
    }
    if (leavesGain) {
      const baseLeaves = season === 'autumn' ? 0.024
        : season === 'winter' ? 0.006
        : season === 'rainy' ? 0.008
        : 0.012; // summer
      leavesGain.gain.setTargetAtTime(baseLeaves * gust, now, 0.4);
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
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterCompressor);
    src.start(now);
    src.stop(now + 0.09);
  }

  // Continuous horn: startHorn() sounds while held, stopHorn() releases.
  // playHorn() is the short tap version. Multitouch-safe: the button uses
  // its own pointer, independent of GAS/BRK/steer pointers.
  let hornNodes = null;
  function startHorn() {
    if (!ctx || isMuted || hornNodes) return;
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    filter.connect(masterCompressor);
    hornNodes = [415, 523].map((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 0.02);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(now);
      return { osc, gain };
    });
    hornNodes.filter = filter;
  }
  function stopHorn() {
    if (!ctx || !hornNodes) return;
    const now = ctx.currentTime;
    const nodes = hornNodes;
    hornNodes = null;
    nodes.forEach(({ osc, gain }) => {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.stop(now + 0.1);
    });
  }
  function playHorn() {
    startHorn();
    setTimeout(stopHorn, 260);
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
      gain.gain.linearRampToValueAtTime(0.55, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.28);
      osc.connect(gain);
      gain.connect(masterCompressor);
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
    gain.gain.setValueAtTime(0.85, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(masterCompressor);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  // Police two-tone siren (WebAudio): fast police hi-lo swept 700<->1200Hz at 2.8Hz (not slow ambulance wail) by a
  // square LFO. Moderate volume, respects mute, explicit start/stop.
  function startSiren() {
    init();
    if (!ctx || sirenOn) return;
    sirenOn = true;
    sirenOsc = ctx.createOscillator();
    sirenOsc.type = 'triangle';
    sirenOsc.frequency.value = 950;
    sirenLfo = ctx.createOscillator();
    sirenLfo.type = 'square';
    sirenLfo.frequency.value = 2.8;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 250;
    sirenLfo.connect(lfoGain);
    lfoGain.connect(sirenOsc.frequency);
    sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    sirenGain.gain.setTargetAtTime(isMuted ? 0 : 0.12, ctx.currentTime, 0.1);
    sirenOsc.connect(sirenGain);
    sirenGain.connect(masterCompressor);
    sirenOsc.start();
    sirenLfo.start();
  }

  function stopSiren() {
    if (!sirenOn) return;
    sirenOn = false;
    if (ctx && sirenGain) sirenGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    const osc = sirenOsc; const lfo = sirenLfo;
    setTimeout(() => { try { osc.stop(); lfo.stop(); } catch {} }, 250);
    sirenOsc = null; sirenLfo = null; sirenGain = null;
  }

  function setMuted(val) {
    isMuted = val;
    if (sirenGain && ctx) sirenGain.gain.setTargetAtTime(isMuted ? 0 : 0.12, ctx.currentTime, 0.05);
    if (isMuted && ctx && engineGain) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      if (engineNoiseGain) engineNoiseGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      if (rainGain) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      if (rainLowGain) rainLowGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      if (windGain) windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      if (leavesGain) leavesGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    }
  }

  function suspend() {
    if (!ctx) return;
    if (engineGain) engineGain.gain.setValueAtTime(0, ctx.currentTime);
    if (engineNoiseGain) engineNoiseGain.gain.setValueAtTime(0, ctx.currentTime);
    if (rainGain) rainGain.gain.setValueAtTime(0, ctx.currentTime);
    if (rainLowGain) rainLowGain.gain.setValueAtTime(0, ctx.currentTime);
    if (windGain) windGain.gain.setValueAtTime(0, ctx.currentTime);
    if (leavesGain) leavesGain.gain.setValueAtTime(0, ctx.currentTime);
    if (ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function resume() {
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  return {
    init,
    update,
    playHorn,
    startHorn,
    stopHorn,
    playCashChime,
    playCollision,
    startSiren,
    stopSiren,
    get sirenOn() { return sirenOn; },
    setMuted,
    suspend,
    resume,
    get isMuted() {
      return isMuted;
    },
  };
}
