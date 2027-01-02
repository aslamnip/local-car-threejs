import * as THREE from 'three';

const TIME_PRESETS = {
  morning: {
    sunPos: new THREE.Vector3(140, 52, -110),
    sunColor: 0xffd29d,
    sunIntensity: 2.1,
    hemiSky: 0xbae6fd,
    hemiGround: 0x4d7c0f,
    hemiIntensity: 0.85,
    skyTop: 0x0284c7,
    skyHorizon: 0xfef08a,
    fogColor: 0xfde68a,
    fogDensity: 0.0015,
    starsOpacity: 0.0,
    isDark: false,
  },
  day: {
    sunPos: new THREE.Vector3(90, 175, 70),
    sunColor: 0xfff8eb,
    sunIntensity: 2.5,
    hemiSky: 0x93c5fd,
    hemiGround: 0x3f6212,
    hemiIntensity: 0.9,
    skyTop: 0x1d6fe8,
    skyHorizon: 0xbae6fd,
    fogColor: 0xbde0fe,
    fogDensity: 0.0014,
    starsOpacity: 0.0,
    isDark: false,
  },
  evening: {
    sunPos: new THREE.Vector3(-160, 28, -90),
    sunColor: 0xff8c42,
    sunIntensity: 2.1,
    hemiSky: 0xfb923c,
    hemiGround: 0x3b2f4a,
    hemiIntensity: 0.72,
    skyTop: 0x312e81,
    skyHorizon: 0xfb923c,
    fogColor: 0xfdba74,
    fogDensity: 0.0018,
    starsOpacity: 0.25,
    isDark: true,
  },
  night: {
    sunPos: new THREE.Vector3(-80, 140, 100),
    sunColor: 0xbfdbfe,
    sunIntensity: 0.95,
    hemiSky: 0x334155,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.78,
    skyTop: 0x020617,
    skyHorizon: 0x1e293b,
    fogColor: 0x0f172a,
    fogDensity: 0.0014,
    starsOpacity: 0.95,
    isDark: true,
  },
};

// Deep-dusk target the evening preset sinks toward in Dynamic mode only.
// Night itself always uses the approved night preset above, unchanged.
const DUSK_DEEP = {
  sunPos: new THREE.Vector3(-195, 9, -95),
  sunColor: 0xff5a1f,
  sunIntensity: 1.25,
  hemiSky: 0x8a5a7a,
  hemiGround: 0x2a2138,
  hemiIntensity: 0.52,
  skyTop: 0x171233,
  skyHorizon: 0xc7511f,
  fogColor: 0xa85f38,
  starsOpacity: 0.65,
};

// Main cycles Dynamic presets every 65s; the sun arcs across one phase.
const DYNAMIC_PHASE_SECONDS = 65;
const DYNAMIC_NEXT = { morning: 'day', day: 'evening' };

const SEASON_PRESETS = {
  summer: {
    groundColor: 0x4c8a42,
    foliageColor: 0x2d5a27,
    grassColor: 0x4d8c3f,
    showFlowers: true,
    windStrength: 1.0,
    waterColor: 0x0c4a6e,
    roadRoughness: 0.78,
    fogMultiplier: 1.0,
    weather: 'none',
    grip: 1.0,
  },
  winter: {
    groundColor: 0xf8fafc,
    foliageColor: 0xc3cfdd,
    grassColor: 0xf1f5f9,
    showFlowers: false,
    windStrength: 1.5,
    waterColor: 0x1e3a5f,
    roadRoughness: 0.45,
    fogMultiplier: 1.55,
    weather: 'snow',
    grip: 0.76,
  },
  autumn: {
    groundColor: 0x9a6b32,
    foliageColor: 0xd97706,
    grassColor: 0xa16207,
    showFlowers: true,
    windStrength: 1.3,
    waterColor: 0x155e75,
    roadRoughness: 0.8,
    fogMultiplier: 1.15,
    weather: 'none',
    grip: 0.95,
  },
  rainy: {
    groundColor: 0x356035,
    foliageColor: 0x1e3f20,
    grassColor: 0x2f6b2f,
    showFlowers: true,
    windStrength: 2.1,
    waterColor: 0x0f172a,
    roadRoughness: 0.22, // Glossy wet asphalt reflections
    fogMultiplier: 1.65,
    weather: 'rain',
    grip: 0.84,
  },
};

export function createEnvironment(scene, world, weather, car, renderer) {
  let graphicsQuality = 'high';
  // Exponential Fog
  const fog = new THREE.FogExp2(0xbde0fe, 0.0014);
  scene.fog = fog;

  // PMREMGenerator for realistic sky reflections on car paint, glass & water
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  let envRT = null;

  // Sky Dome Shader
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x1d6fe8) },
    horizonColor: { value: new THREE.Color(0xbae6fd) },
    sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    sunColor: { value: new THREE.Color(0xfff8eb) },
  };

  const skyGeo = new THREE.SphereGeometry(1200, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vLocalPos;
      void main() {
        vec3 dir = normalize(vLocalPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, pow(h, 0.55));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += sunColor * pow(sunAmt, 48.0) * 0.65;
        col += sunColor * pow(sunAmt, 6.0) * 0.14;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Clone sky dome inside envScene for PMREM sky reflections
  const envSkyMesh = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(envSkyMesh);

  // Glowing Sun / Moon Disc in the Sky
  const sunDiscGeo = new THREE.SphereGeometry(28, 16, 16);
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff8eb });
  const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  scene.add(sunDisc);

  // Moon: plain pale disc + soft glow, fixed south-east (evening/night)
  const moonGroup = new THREE.Group();
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(24, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xf1f5f9, fog: false })
  );
  moonGroup.add(moonDisc);
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  const grad = gctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(226,232,240,0.55)');
  grad.addColorStop(0.45, 'rgba(203,213,225,0.20)');
  grad.addColorStop(1, 'rgba(203,213,225,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true, depthWrite: false, fog: false,
  }));
  moonGlow.scale.set(190, 190, 1);
  moonGroup.add(moonGlow);
  moonGroup.visible = false;
  scene.add(moonGroup);

  // Night Starfield
  const starCount = 700;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.85 + 0.15);
    const r = 1050;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Directional Sun/Moon Light with Shadows following the car
  const sunLight = new THREE.DirectionalLight(0xfff8eb, 2.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const d = 95;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0006;
  scene.add(sunLight, sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x3f6212, 0.9);
  scene.add(hemiLight);

  let currentTime = 'day';
  let currentSeason = 'summer';

  // Dynamic-mode sun arc state (manual presets never touch these).
  let dynamicPhaseStart = null;
  let dynamicPhaseTime = null;
  let wasDynamic = false;
  const _sunPos = new THREE.Vector3();
  const _cA = new THREE.Color();
  const _cB = new THREE.Color();

  function lerpHex(target, aHex, bHex, f) {
    _cA.setHex(aHex);
    _cB.setHex(bHex);
    target.copy(_cA).lerp(_cB, f);
  }

  // Fog density for a time preset in the current season. Winter is foggier
  // overall and much foggier on a winter morning; winter night keeps its
  // previous density so the approved night look does not change.
  function fogDensityFor(timeKey) {
    const t = TIME_PRESETS[timeKey];
    const s = SEASON_PRESETS[currentSeason];
    if (currentSeason === 'winter') {
      if (timeKey === 'night') return t.fogDensity * 1.35;
      if (timeKey === 'morning') return t.fogDensity * s.fogMultiplier * 1.5;
    }
    return t.fogDensity * s.fogMultiplier;
  }

  function applySettings() {
    const t = TIME_PRESETS[currentTime];
    const s = SEASON_PRESETS[currentSeason];

    // Sky & Fog
    skyUniforms.topColor.value.setHex(t.skyTop);
    skyUniforms.horizonColor.value.setHex(t.skyHorizon);
    skyUniforms.sunColor.value.setHex(t.sunColor);
    skyUniforms.sunDir.value.copy(t.sunPos).normalize();

    fog.color.setHex(t.fogColor);
    fog.density = fogDensityFor(currentTime);
    sunLight.shadow.normalBias = 0;
    starMat.opacity = t.starsOpacity;

    // Lights
    sunLight.color.setHex(t.sunColor);
    sunLight.intensity = currentSeason === 'rainy' ? t.sunIntensity * 0.6 : t.sunIntensity;
    hemiLight.color.setHex(t.hemiSky);
    hemiLight.groundColor.setHex(t.hemiGround);
    hemiLight.intensity = t.hemiIntensity;

    // World Street Lamps + lit house windows at night (bloom picks these up on High)
    world.bulbMat.emissiveIntensity = t.isDark ? 3.4 : 0;
    (world.facadeMats || []).forEach((mat) => {
      mat.emissiveIntensity = t.isDark ? 1.25 : 0;
    });

    // Seasonal Materials & Grip
    world.groundMat.color.setHex(s.groundColor);
    world.foliageMat.color.setHex(s.foliageColor);
    world.grassMat.color.setHex(s.grassColor);
    if (world.setSeasonVisuals) world.setSeasonVisuals(currentSeason);
    world.flowerInst.visible = s.showFlowers;
    world.windUniforms.uWindStrength.value = graphicsQuality === 'low' ? 0 : s.windStrength;
    world.waterMat.color.setHex(s.waterColor);
    // Wet look: darker + glossy in rain so puddles/lanes streak-reflect lights
    const wet = currentSeason === 'rainy';
    // Snow lightly whitens the road too (not full white: asphalt + tyre
    // tracks still read through the pale tint).
    const roadTint = wet ? 0x8b95a5 : currentSeason === 'winter' ? 0xdfe9f2 : 0xffffff;
    world.roadMat.roughness = s.roadRoughness;
    world.roadMat.color.setHex(roadTint);
    world.roadMat.envMapIntensity = wet ? 1.6 : 0.9;
    if (world.localRoadMat && world.localRoadMat !== world.roadMat) {
      world.localRoadMat.roughness = wet ? 0.3 : 0.9;
      world.localRoadMat.color.setHex(roadTint);
      world.localRoadMat.envMapIntensity = wet ? 1.4 : 0.7;
    }
    car.state.gripFactor = s.grip;

    // Weather Particles
    weather.setMode(s.weather);

    // Sun/Moon Disc & Dynamic Sky Reflection Map
    sunDiscMat.color.setHex(t.sunColor);
    if (graphicsQuality === 'low') {
      // Ekebare low: no PMREM environment reflections at all
      scene.environment = null;
      sunLight.castShadow = false;
    } else {
      sunLight.castShadow = true;
      if (envRT) envRT.dispose();
      envRT = pmremGenerator.fromScene(envScene, 0.04);
      scene.environment = envRT.texture;
    }
  }

  function setTime(timeName) {
    if (!TIME_PRESETS[timeName]) return;
    currentTime = timeName;
    dynamicPhaseStart = null;
    dynamicPhaseTime = null;
    applySettings();
  }

  function setSeason(seasonName) {
    if (!SEASON_PRESETS[seasonName]) return;
    currentSeason = seasonName;
    applySettings();
  }

  // update(carPos, elapsed, dynamicMode): with dynamicMode on, the sun
  // slowly arcs from the current preset toward the next one across the
  // phase, so shadow direction/length keep changing and evening sinks
  // into deep dusk. Night is left exactly on its approved preset.
  // Old one-argument calls and manual presets behave as before.
  function update(carPos, elapsed = 0, dynamicMode = false) {
    const t = TIME_PRESETS[currentTime];
    skyMesh.position.copy(carPos);
    stars.position.copy(carPos);

    _sunPos.copy(t.sunPos);

    if (dynamicMode && currentTime !== 'night' && Number.isFinite(elapsed)) {
      if (!wasDynamic || dynamicPhaseTime !== currentTime ||
          dynamicPhaseStart === null || elapsed < dynamicPhaseStart) {
        dynamicPhaseStart = elapsed;
        dynamicPhaseTime = currentTime;
      }
      const progress = Math.min(1, Math.max(0,
        (elapsed - dynamicPhaseStart) / DYNAMIC_PHASE_SECONDS));
      const nextKey = DYNAMIC_NEXT[currentTime];
      const to = nextKey ? TIME_PRESETS[nextKey] : DUSK_DEEP;
      // Day holds its colours for the first half, then dusk deepens;
      // morning warms up and evening deepens across the whole phase.
      const rawMix = currentTime === 'day'
        ? Math.min(1, Math.max(0, (progress - 0.5) / 0.5))
        : progress;
      const mix = rawMix * rawMix * (3 - 2 * rawMix); // smoothstep

      // Sun arc: direction lerps preset -> next, kept at a fixed distance
      // so elevation (shadow length) and azimuth (shadow direction) drift
      // continuously instead of jumping at the preset switch.
      _sunPos.copy(t.sunPos).lerp(to.sunPos, progress).normalize()
        .multiplyScalar(210);
      // Grazing dusk light needs more normal bias or shadows acne.
      const elevation = _sunPos.y / 210;
      sunLight.shadow.normalBias = 0.03 + Math.max(0, 0.35 - elevation) * 0.3;

      lerpHex(skyUniforms.topColor.value, t.skyTop, to.skyTop, mix);
      lerpHex(skyUniforms.horizonColor.value, t.skyHorizon, to.skyHorizon, mix);
      lerpHex(skyUniforms.sunColor.value, t.sunColor, to.sunColor, mix);
      lerpHex(fog.color, t.fogColor, to.fogColor, mix);
      fog.density = nextKey
        ? fogDensityFor(currentTime) +
          (fogDensityFor(nextKey) - fogDensityFor(currentTime)) * mix
        : fogDensityFor(currentTime) * (1 + 0.3 * progress);
      starMat.opacity = t.starsOpacity + (to.starsOpacity - t.starsOpacity) * mix;

      lerpHex(sunLight.color, t.sunColor, to.sunColor, mix);
      const sunIntensity = t.sunIntensity +
        (to.sunIntensity - t.sunIntensity) * mix;
      sunLight.intensity = currentSeason === 'rainy' ? sunIntensity * 0.6 : sunIntensity;
      lerpHex(hemiLight.color, t.hemiSky, to.hemiSky, mix);
      lerpHex(hemiLight.groundColor, t.hemiGround, to.hemiGround, mix);
      hemiLight.intensity = t.hemiIntensity +
        (to.hemiIntensity - t.hemiIntensity) * mix;
      lerpHex(sunDiscMat.color, t.sunColor, to.sunColor, mix);

      // Street lamps / lit windows fade in as dynamic day turns to dusk
      // (evening/night presets already switch them fully on).
      if (currentTime === 'day') {
        const lamp = Math.min(1, Math.max(0, (mix - 0.7) / 0.3));
        world.bulbMat.emissiveIntensity = 3.4 * lamp;
        (world.facadeMats || []).forEach((mat) => {
          mat.emissiveIntensity = 1.25 * lamp;
        });
      }
    } else if (wasDynamic && !dynamicMode) {
      // Back to manual: restore the exact preset look.
      applySettings();
    }
    wasDynamic = Boolean(dynamicMode);

    skyUniforms.sunDir.value.copy(_sunPos).normalize();
    sunDisc.position.copy(carPos).addScaledVector(skyUniforms.sunDir.value, 900);

    // Moon: fixed in the south-east night sky (~39 deg elevation), no clock in game
    const showMoon = currentTime === 'night' || currentTime === 'evening';
    moonGroup.visible = showMoon;
    if (showMoon) {
      moonGroup.position.set(carPos.x + 565, 650, carPos.z + 565);
    }

    // Keep shadow frustum centered around the car
    sunLight.position.copy(carPos).add(_sunPos);
    sunLight.target.position.copy(carPos);
    sunLight.target.updateMatrixWorld();
  }

  applySettings();

  function setGraphicsQuality(quality) {
    graphicsQuality = quality === 'low' ? 'low' : 'high';
    applySettings();
  }

  return {
    setTime,
    setSeason,
    setGraphicsQuality,
    update,
    get isDark() {
      return TIME_PRESETS[currentTime].isDark;
    },
    get currentTime() {
      return currentTime;
    },
    get currentSeason() {
      return currentSeason;
    },
  };
}
