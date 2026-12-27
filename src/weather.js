import * as THREE from 'three';

export function createWeather(scene) {
  const particleCount = 1200;
  const positions = new Float32Array(particleCount * 3);
  const area = 95;
  const height = 45;

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * area;
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * area;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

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
      mat.size = 0.42;
      mat.opacity = 0.85;
    } else if (mode === 'rain') {
      mat.color.setHex(0x93c5fd);
      mat.size = 0.24;
      mat.opacity = 0.65;
    }
  }

  function update(dt, carPos, elapsed) {
    if (!points.visible) return;

    points.position.set(carPos.x, 0, carPos.z);
    const attr = geo.attributes.position;
    const arr = attr.array;

    const fallSpeed = mode === 'rain' ? 36 : 5.2;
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

  return {
    setMode,
    update,
  };
}
