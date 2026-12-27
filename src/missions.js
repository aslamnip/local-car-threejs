import * as THREE from 'three';

const WALLET_KEY = 'hd3d_wallet_tk';

export function createMissionManager(scene, landmarks = []) {
  // Filter valid mission stops (schools, mosques, markets, houses, union, college)
  const stops = landmarks
    .filter((lm) => lm.label && lm.type !== 'bridge')
    .map((lm) => ({
      label: lm.label,
      x: lm.x,
      z: lm.z,
    }));

  // Ensure start-point pickup stop exists
  const startStop = {
    label: 'লক্ষিপাশা মোড় (Start)',
    x: 626,
    z: 56,
  };

  let walletTk = Number(localStorage.getItem(WALLET_KEY) || '0');
  let missionCount = 0;
  let phase = 'pickup'; // 'pickup' | 'dropoff'
  let pickupStop = startStop;
  let dropStop = stops.find((s) => s.label.includes('জামিনা')) || {
    label: 'জামিনা মোহাম্মাদ মাধ্যমিক বিদ্যালয়',
    x: -5,
    z: -16,
  };
  let currentReward = 10; // First mission pays 10 Tk
  let bonusTimeLeft = 45; // Seconds left for +20 Tk speed bonus

  // 3D Beacon Ring & Passenger Indicator
  const ringGeo = new THREE.RingGeometry(3.2, 4.4, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const beaconRing = new THREE.Mesh(ringGeo, ringMat);
  beaconRing.position.y = 0.22;
  scene.add(beaconRing);

  // Vertical glowing pillar beam so destination is easy to spot from afar
  const beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 18, 12, 1, true);
  beamGeo.translate(0, 9, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconBeam = new THREE.Mesh(beamGeo, beamMat);
  beaconRing.add(beaconBeam);

  function pickNextRandomMission() {
    if (stops.length < 2) return;
    const pIdx = Math.floor(Math.random() * stops.length);
    let dIdx = Math.floor(Math.random() * stops.length);
    while (dIdx === pIdx || Math.hypot(stops[dIdx].x - stops[pIdx].x, stops[dIdx].z - stops[pIdx].z) < 80) {
      dIdx = Math.floor(Math.random() * stops.length);
      if (stops.length < 3) break;
    }
    pickupStop = stops[pIdx];
    dropStop = stops[dIdx];
    const dist = Math.hypot(dropStop.x - pickupStop.x, dropStop.z - pickupStop.z);
    // Random fair fare based on distance (15 to 120 Tk)
    currentReward = Math.max(15, Math.min(120, Math.round(dist * 0.04 + 10 + Math.random() * 25)));
    phase = 'pickup';
  }

  function getActiveTarget() {
    return phase === 'pickup' ? pickupStop : dropStop;
  }

  function update(carPos, elapsed, dt, onMissionEvent) {
    const target = getActiveTarget();
    beaconRing.position.set(target.x, 0.22, target.z);
    const pulse = 1 + Math.sin(elapsed * 4.5) * 0.1;
    beaconRing.scale.set(pulse, 1, pulse);

    const colorHex = phase === 'pickup' ? 0x22c55e : 0xf59e0b;
    ringMat.color.setHex(colorHex);
    beamMat.color.setHex(colorHex);

    if (phase === 'dropoff' && bonusTimeLeft > 0) {
      bonusTimeLeft = Math.max(0, bonusTimeLeft - dt);
    }

    const dist = Math.hypot(carPos.x - target.x, carPos.z - target.z);
    if (dist < 11) {
      if (phase === 'pickup') {
        phase = 'dropoff';
        const dropDist = Math.hypot(dropStop.x - pickupStop.x, dropStop.z - pickupStop.z);
        bonusTimeLeft = Math.max(25, Math.round(dropDist * 0.08 + 18));
        if (onMissionEvent) onMissionEvent('picked_up', dropStop.label, currentReward);
      } else {
        const speedBonus = bonusTimeLeft > 0 ? 20 : 0;
        const earned = currentReward + speedBonus;
        walletTk += earned;
        localStorage.setItem(WALLET_KEY, String(walletTk));
        missionCount++;
        pickNextRandomMission();
        if (onMissionEvent) onMissionEvent('dropped_off', pickupStop.label, earned, speedBonus);
      }
    }

    return {
      phase,
      targetLabel: target.label,
      distanceM: Math.round(dist),
      rewardTk: currentReward,
      bonusTimeLeft: Math.ceil(bonusTimeLeft),
      walletTk,
      missionCount,
      targetX: target.x,
      targetZ: target.z,
    };
  }

  function spendTk(amount) {
    if (walletTk < amount) return false;
    walletTk -= amount;
    localStorage.setItem(WALLET_KEY, String(walletTk));
    return true;
  }

  return {
    update,
    spendTk,
    getActiveTarget,
    get walletTk() {
      return walletTk;
    },
  };
}
