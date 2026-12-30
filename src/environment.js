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
    fogMultiplier: 1.35,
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
        vec3 col = mix(horizonColor, topColor, pow(h, 0.5));
        col += horizonColor * pow(1.0 - h, 6.0) * 0.35;
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += sunColor * pow(sunAmt, 350.0) * 2.4;
        col += sunColor * pow(sunAmt, 48.0) * 0.7;
        col += sunColor * pow(sunAmt, 6.0) * 0.16;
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

  function applySettings() {
    const t = TIME_PRESETS[currentTime];
    const s = SEASON_PRESETS[currentSeason];

    // Sky & Fog
    skyUniforms.topColor.value.setHex(t.skyTop);
    skyUniforms.horizonColor.value.setHex(t.skyHorizon);
    skyUniforms.sunColor.value.setHex(t.sunColor);
    skyUniforms.sunDir.value.copy(t.sunPos).normalize();

    fog.color.setHex(t.fogColor);
    fog.density = t.fogDensity * s.fogMultiplier;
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
    world.roadMat.roughness = s.roadRoughness;
    world.roadMat.color.setHex(wet ? 0x8b95a5 : 0xffffff);
    world.roadMat.envMapIntensity = wet ? 1.6 : 0.9;
    if (world.localRoadMat && world.localRoadMat !== world.roadMat) {
      world.localRoadMat.roughness = wet ? 0.3 : 0.9;
      world.localRoadMat.color.setHex(wet ? 0x8b95a5 : 0xffffff);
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
    applySettings();
  }

  function setSeason(seasonName) {
    if (!SEASON_PRESETS[seasonName]) return;
    currentSeason = seasonName;
    applySettings();
  }

  function update(carPos) {
    const t = TIME_PRESETS[currentTime];
    skyMesh.position.copy(carPos);
    stars.position.copy(carPos);

    const sunDir = t.sunPos.clone().normalize();
    sunDisc.position.copy(carPos).addScaledVector(sunDir, 900);

    // Moon: fixed in the south-east night sky (~39 deg elevation), no clock in game
    const showMoon = currentTime === 'night' || currentTime === 'evening';
    moonGroup.visible = showMoon;
    if (showMoon) {
      moonGroup.position.set(carPos.x + 565, 650, carPos.z + 565);
    }

    // Keep shadow frustum centered around the car
    sunLight.position.copy(carPos).add(t.sunPos);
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
