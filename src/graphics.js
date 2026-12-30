import * as THREE from 'three';

// Graphics Boost helpers: procedural PBR maps (no external assets) + optional
// UnrealBloom post-processing loaded from the three/addons CDN import map.

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function toTexture(canvas, { srgb = false, repeat = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const asphaltCache = {};
export function createAsphaltMaps(kind = 'highway') {
  if (asphaltCache[kind]) return asphaltCache[kind];
  const highway = kind === 'highway';
  const size = highway ? 512 : 256;
  const rand = seededRand(highway ? 424242 : 171717);
  const [mapC, m] = makeCanvas(size, size);
  const [norC, n] = makeCanvas(size, size);
  const [rghC, r] = makeCanvas(size, size);

  // Colour: dark asphalt with aggregate speckle
  m.fillStyle = highway ? '#20242c' : '#34343a';
  m.fillRect(0, 0, size, size);
  const speckles = highway ? 26000 : 9000;
  for (let i = 0; i < speckles; i++) {
    const v = 22 + Math.floor(rand() * 58);
    m.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    m.fillRect(rand() * size, rand() * size, 1.8, 1.8);
  }
  // Wheel-polished darker lanes
  for (const laneX of [0.28, 0.72]) {
    const grad = m.createLinearGradient(size * (laneX - 0.13), 0, size * (laneX + 0.13), 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = grad;
    m.fillRect(size * (laneX - 0.13), 0, size * 0.26, size);
  }
  // Tar patches
  for (let i = 0; i < 34; i++) {
    m.fillStyle = `rgba(8,10,14,${0.22 + rand() * 0.32})`;
    m.fillRect(size * 0.08 + rand() * size * 0.8, rand() * size, 14 + rand() * size * 0.16, 8 + rand() * size * 0.1);
  }
  // Puddles: darker, smoother (roughness map drops here -> sky/headlight streaks when wet)
  const puddles = [];
  for (let i = 0; i < (highway ? 9 : 6); i++) {
    puddles.push({
      x: size * (0.14 + rand() * 0.72),
      y: rand() * size,
      rx: 10 + rand() * size * 0.055,
      ry: 4 + rand() * size * 0.028,
      rot: rand() * 0.7 - 0.35,
    });
  }
  puddles.forEach((p) => {
    m.fillStyle = 'rgba(10,16,24,0.3)';
    m.beginPath(); m.ellipse(p.x, p.y, p.rx, p.ry, p.rot, 0, 6.29); m.fill();
    m.fillStyle = 'rgba(150,190,225,0.13)';
    m.beginPath(); m.ellipse(p.x - p.rx * 0.25, p.y - p.ry * 0.3, p.rx * 0.55, p.ry * 0.45, p.rot, 0, 6.29); m.fill();
  });
  // Cracks
  m.strokeStyle = 'rgba(6,8,12,0.7)';
  m.lineWidth = Math.max(1.2, size / 340);
  for (let i = 0; i < 18; i++) {
    let cx = size * 0.1 + rand() * size * 0.8;
    let cy = rand() * size;
    m.beginPath(); m.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) {
      cx += (rand() - 0.5) * size * 0.09;
      cy += size * (0.04 + rand() * 0.07);
      m.lineTo(cx, cy);
    }
    m.stroke();
  }
  if (!highway) {
    // Dusty shoulders on village roads
    for (let i = 0; i < 1600; i++) {
      const edge = rand() < 0.5 ? rand() * size * 0.1 : size - rand() * size * 0.1;
      m.fillStyle = 'rgba(168,144,104,0.5)';
      m.fillRect(edge, rand() * size, 2.4, 2.4);
    }
  }
  // Markings (worn: speckle erased back over them)
  const edgeW = size * 0.024;
  m.fillStyle = highway ? '#eef2f7' : 'rgba(226,232,240,0.8)';
  m.fillRect(size * 0.035, 0, edgeW, size);
  m.fillRect(size * 0.965 - edgeW, 0, edgeW, size);
  m.fillStyle = highway ? '#f5b921' : 'rgba(226,232,240,0.75)';
  const dashW = size * 0.026;
  m.fillRect(size * 0.5 - dashW / 2, size * 0.05, dashW, size * 0.36);
  m.fillRect(size * 0.5 - dashW / 2, size * 0.57, dashW, size * 0.36);
  for (let i = 0; i < 2600; i++) {
    const v = 24 + Math.floor(rand() * 40);
    m.fillStyle = `rgba(${v},${v + 2},${v + 6},0.8)`;
    m.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Normal map: aggregate bumps + crack grooves
  n.fillStyle = 'rgb(128,128,255)';
  n.fillRect(0, 0, size, size);
  for (let i = 0; i < speckles; i++) {
    const dx = 104 + Math.floor(rand() * 48);
    const dy = 104 + Math.floor(rand() * 48);
    n.fillStyle = `rgb(${dx},${dy},255)`;
    n.fillRect(rand() * size, rand() * size, 2, 2);
  }
  n.strokeStyle = 'rgba(70,70,255,0.8)';
  n.lineWidth = Math.max(1.2, size / 300);
  for (let i = 0; i < 18; i++) {
    let cx = size * 0.1 + rand() * size * 0.8;
    let cy = rand() * size;
    n.beginPath(); n.moveTo(cx, cy);
    for (let k = 0; k < 5; k++) {
      cx += (rand() - 0.5) * size * 0.09;
      cy += size * (0.04 + rand() * 0.07);
      n.lineTo(cx, cy);
    }
    n.stroke();
  }

  // Roughness map: mostly rough, polished lanes + puddles smooth
  r.fillStyle = 'rgb(232,232,232)';
  r.fillRect(0, 0, size, size);
  for (let i = 0; i < 7000; i++) {
    const v = 196 + Math.floor(rand() * 52);
    r.fillStyle = `rgb(${v},${v},${v})`;
    r.fillRect(rand() * size, rand() * size, 3, 3);
  }
  for (const laneX of [0.28, 0.72]) {
    const grad = r.createLinearGradient(size * (laneX - 0.13), 0, size * (laneX + 0.13), 0);
    grad.addColorStop(0, 'rgba(120,120,120,0)');
    grad.addColorStop(0.5, 'rgba(120,120,120,0.75)');
    grad.addColorStop(1, 'rgba(120,120,120,0)');
    r.fillStyle = grad;
    r.fillRect(size * (laneX - 0.13), 0, size * 0.26, size);
  }
  puddles.forEach((p) => {
    r.fillStyle = 'rgb(38,38,38)';
    r.beginPath(); r.ellipse(p.x, p.y, p.rx, p.ry, p.rot, 0, 6.29); r.fill();
  });

  const maps = {
    map: toTexture(mapC, { srgb: true }),
    normalMap: toTexture(norC),
    roughnessMap: toTexture(rghC),
  };
  asphaltCache[kind] = maps;
  return maps;
}

const facadeCache = {};
export function createFacadeMaps(floors = 2) {
  const key = floors >= 2 ? 2 : 1;
  if (facadeCache[key]) return facadeCache[key];
  const rand = seededRand(987654 + key * 111);
  const size = 256;
  const [mapC, m] = makeCanvas(size, size);
  const [emiC, e] = makeCanvas(size, size);
  const [norC, n] = makeCanvas(size, size);

  m.fillStyle = '#f4f1ea';
  m.fillRect(0, 0, size, size);
  for (let i = 0; i < 7000; i++) {
    const v = 218 + Math.floor(rand() * 34);
    m.fillStyle = `rgb(${v},${v - 4},${v - 13})`;
    m.fillRect(rand() * size, rand() * size, 2, 2);
  }
  // Weather streaks under the roof line
  for (let i = 0; i < 26; i++) {
    m.fillStyle = `rgba(120,105,85,${0.05 + rand() * 0.1})`;
    m.fillRect(rand() * size, 0, 3 + rand() * 7, 30 + rand() * 90);
  }
  m.fillStyle = 'rgba(148,120,90,0.6)';
  m.fillRect(0, 244, size, 12); // plinth
  if (key >= 2) {
    m.fillStyle = 'rgba(120,90,70,0.4)';
    m.fillRect(0, 118, size, 6); // floor band
  }

  e.fillStyle = '#000000';
  e.fillRect(0, 0, size, size);
  n.fillStyle = 'rgb(128,128,255)';
  n.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    const dx = 112 + Math.floor(rand() * 32);
    const dy = 112 + Math.floor(rand() * 32);
    n.fillStyle = `rgb(${dx},${dy},255)`;
    n.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const rows = key >= 2 ? [24, 142] : [84];
  for (const wx of [26, 104, 182]) {
    for (const wy of rows) {
      const lit = rand() < 0.62;
      // Frame + recessed glass (normal map: frame proud, glass sunken)
      m.fillStyle = '#6e5136';
      m.fillRect(wx - 4, wy - 4, 56, 74);
      const grad = m.createLinearGradient(wx, wy, wx + 48, wy + 66);
      if (lit) {
        grad.addColorStop(0, '#8a6a42');
        grad.addColorStop(0.5, '#5d4a33');
        grad.addColorStop(1, '#3d3428');
      } else {
        grad.addColorStop(0, '#a8c8de');
        grad.addColorStop(0.45, '#41627c');
        grad.addColorStop(1, '#1f3448');
      }
      m.fillStyle = grad;
      m.fillRect(wx, wy, 48, 66);
      // Curtain hint on lit windows
      if (lit) {
        m.fillStyle = 'rgba(255,214,150,0.35)';
        m.fillRect(wx + 3, wy + 3, 18, 60);
      }
      m.fillStyle = '#6e5136';
      m.fillRect(wx + 22, wy, 4, 66);
      m.fillRect(wx, wy + 31, 48, 4);
      // Sill shadow (fake AO under window)
      m.fillStyle = 'rgba(60,45,30,0.35)';
      m.fillRect(wx - 4, wy + 70, 56, 5);
      // Emissive: warm lit panes at night
      if (lit) {
        const eg = e.createLinearGradient(wx, wy, wx, wy + 66);
        eg.addColorStop(0, '#ffd9a0');
        eg.addColorStop(1, '#ff9d45');
        e.fillStyle = eg;
        e.fillRect(wx, wy, 48, 66);
        e.fillStyle = '#000000';
        e.fillRect(wx + 22, wy, 4, 66);
        e.fillRect(wx, wy + 31, 48, 4);
      }
      n.fillStyle = 'rgb(168,128,255)';
      n.fillRect(wx - 4, wy - 4, 56, 4);
      n.fillStyle = 'rgb(88,128,255)';
      n.fillRect(wx, wy, 48, 66);
    }
  }
  if (key < 2) {
    // Door replaces the middle ground-floor window area
    m.fillStyle = '#5d4128';
    m.fillRect(100, 146, 56, 102);
    m.fillStyle = '#6e4e30';
    m.fillRect(106, 154, 44, 88);
    m.fillStyle = 'rgba(0,0,0,0.25)';
    m.fillRect(126, 154, 3, 88);
    m.fillStyle = '#d9c27a';
    m.beginPath(); m.arc(142, 200, 4, 0, 6.29); m.fill();
    e.fillStyle = '#000000';
    e.fillRect(100, 146, 56, 102);
  }

  const maps = {
    map: toTexture(mapC, { srgb: true, repeat: false, anisotropy: 4 }),
    emissiveMap: toTexture(emiC, { srgb: true, repeat: false, anisotropy: 4 }),
    normalMap: toTexture(norC, { repeat: false, anisotropy: 4 }),
  };
  facadeCache[key] = maps;
  return maps;
}

let glowTex = null;
export function createGlowTexture() {
  if (glowTex) return glowTex;
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(canvas);
  return glowTex;
}

// UnrealBloom + vignette post chain (High only). Dynamic import so a CDN
// failure degrades to plain rendering instead of breaking the game.
export async function createPostFX(renderer, scene, camera) {
  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] =
      await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/ShaderPass.js'),
        import('three/addons/postprocessing/OutputPass.js'),
      ]);
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.5, // strength (raised at night / rain)
      0.65, // radius
      0.9 // threshold: only lights, signs, sun, lit windows glow
    );
    composer.addPass(bloom);
    const vignette = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uDarkness: { value: 0.42 },
        uOffset: { value: 1.12 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uDarkness;
        uniform float uOffset;
        varying vec2 vUv;
        void main(){
          vec4 col = texture2D(tDiffuse, vUv);
          float d = distance(vUv, vec2(0.5));
          float vig = smoothstep(uOffset, uOffset - 0.62, d);
          col.rgb = mix(col.rgb, col.rgb * (1.0 - uDarkness), 1.0 - vig);
          gl_FragColor = col;
        }`,
    });
    composer.addPass(vignette);
    composer.addPass(new OutputPass());
    return {
      render: () => composer.render(),
      setSize: (w, h, pixelRatio) => {
        composer.setPixelRatio(pixelRatio);
        composer.setSize(w, h);
      },
      setBloom: (strength) => { bloom.strength = strength; },
      setVignette: (darkness) => { vignette.uniforms.uDarkness.value = darkness; },
    };
  } catch (err) {
    console.warn('[graphics] bloom unavailable, plain rendering:', err);
    return null;
  }
}
