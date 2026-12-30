import * as THREE from 'three';

export function createWeather(scene) {
  const MAX_PARTICLES = 2600;
  let particleCount = MAX_PARTICLES;
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const area = 95;
  const height = 45;

  for (let i = 0; i < MAX_PARTICLES; i++) {
    positions[i * 3] = (Math.random() - 0.5) * area;
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * area;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // Vertical streak sprite so rain reads as falling streaks, not dots
  const streakCanvas = document.createElement('canvas');
  streakCanvas.width = 16;
  streakCanvas.height = 64;
  const sctx = streakCanvas.getContext('2d');
  const sgrad = sctx.createLinearGradient(0, 0, 0, 64);
  sgrad.addColorStop(0, 'rgba(255,255,255,0)');
  sgrad.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  sgrad.addColorStop(1, 'rgba(255,255,255,0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(7, 0, 2, 64);
  const streakTex = new THREE.CanvasTexture(streakCanvas);

  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.35,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  points.visible = false;
  scene.add(points);

  let mode = 'none'; // 'none' | 'snow' | 'rain'

  function setMode(nextMode) {
    mode = nextMode;
    if (mode === 'none') {
      points.visible = false;
      return;
    }
    points.visible = true;
    if (mode === 'snow') {
      mat.color.setHex(0xf8fafc);
      mat.map = null;
      mat.size = 0.42;
      mat.opacity = 0.85;
    } else if (mode === 'rain') {
      mat.color.setHex(0xa8c8e8);
      mat.map = streakTex;
      mat.size = 1.15;
      mat.opacity = 0.55;
    }
    mat.needsUpdate = true;
  }

  function update(dt, carPos, elapsed) {
    if (!points.visible) return;

    points.position.set(carPos.x, 0, carPos.z);
    const attr = geo.attributes.position;
    const arr = attr.array;

    const fallSpeed = mode === 'rain' ? 42 : 5.2;
    const driftX = mode === 'rain' ? -3.5 : Math.sin(elapsed * 0.8) * 1.4;

    for (let i = 0; i < particleCount; i++) {
      const idx = i * 3;
      arr[idx] += driftX * dt;
      arr[idx + 1] -= fallSpeed * dt;

      if (arr[idx + 1] < 0) {
        arr[idx + 1] = height;
        arr[idx] = (Math.random() - 0.5) * area;
        arr[idx + 2] = (Math.random() - 0.5) * area;
      }
    }
    attr.needsUpdate = true;
  }

  function setGraphicsQuality(quality) {
    // Low ekebare low: a quarter of the particles; High: full storm
    particleCount = quality === 'low' ? 500 : MAX_PARTICLES;
    geo.setDrawRange(0, particleCount);
  }

  return {
    setMode,
    setGraphicsQuality,
    update,
  };
}
