import * as THREE from 'three';
import { MAX_FALLEN_CRATES } from '../cargo';
import type { CargoStackState, DriverMode, FallenWorldCrate, VehicleState } from '../types';

export interface KeiTruckRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  frontWheels: THREE.Group[];
  allWheelSpinners: THREE.Mesh[];
  headlightMeshes: THREE.Mesh[];
  headlightCones: THREE.Mesh[];
  headlightSpot: THREE.SpotLight;
  taillightMat: THREE.MeshStandardMaterial;
  cabCatGroup: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  syncCargo: (stack: CargoStackState | null, fallenCrates: FallenWorldCrate[]) => void;
  update: (
    state: VehicleState,
    driverMode: DriverMode,
    elapsed: number,
  ) => void;
}

export function createKeiTruck(
  scene: THREE.Scene,
  contactShadowTex: THREE.CanvasTexture,
  isSoftwareGl: boolean,
): KeiTruckRig {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x252d36,
    roughness: 0.85,
    metalness: 0.35,
  });
  const cabRedMat = new THREE.MeshStandardMaterial({
    color: 0xc94a3f,
    roughness: 0.42,
    metalness: 0.12,
  });
  const creamTopMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecdf,
    roughness: 0.52,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x89b3cc,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd4dde6,
    roughness: 0.22,
    metalness: 0.88,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e2229,
    roughness: 0.92,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c7,
    roughness: 0.35,
    metalness: 0.65,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffd27d,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xb52b2b,
    emissive: 0xff3b30,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // 1. Soft radial contact shadow beneath truck
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 5.1),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // 2. Chassis frame rails
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.2, 3.65), chassisMat);
  frame.position.set(0, 0.42, 0);
  frame.castShadow = true;
  bodyPivot.add(frame);

  // 3. Front cab lower body
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.72, 1.46), cabRedMat);
  cabLower.position.set(0, 0.88, 1.02);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  bodyPivot.add(cabLower);

  // 4. Cab upper cabin + cream roof cap
  const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.66, 1.24), cabRedMat);
  cabUpper.position.set(0, 1.54, 0.92);
  cabUpper.castShadow = true;
  bodyPivot.add(cabUpper);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.32), creamTopMat);
  cabRoof.position.set(0, 1.9, 0.91);
  cabRoof.castShadow = true;
  bodyPivot.add(cabRoof);

  // 5. Windshield & side cabin windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 0.08), glassMat);
  windshield.position.set(0, 1.52, 1.53);
  windshield.rotation.x = -0.14;
  bodyPivot.add(windshield);

  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.44, 0.72), glassMat);
  sideWindows.position.set(0, 1.54, 0.9);
  bodyPivot.add(sideWindows);

  // Miniature Cat Driver visible inside cab seat!
  const cabCatGroup = new THREE.Group();
  cabCatGroup.position.set(0.32, 1.42, 1.05);
  const catFurMat = new THREE.MeshStandardMaterial({ color: 0xd97d3a, roughness: 0.8 });
  const catScarfMat = new THREE.MeshStandardMaterial({ color: 0xc94a3f, roughness: 0.8 });
  const catHead = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.32), catFurMat);
  cabCatGroup.add(catHead);
  const catScarf = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.34), catScarfMat);
  catScarf.position.y = -0.16;
  cabCatGroup.add(catScarf);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), catFurMat);
    ear.position.set(s * 0.11, 0.21, 0);
    ear.rotation.y = Math.PI / 4;
    cabCatGroup.add(ear);
  }
  bodyPivot.add(cabCatGroup);

  // 6. Front bumper, chrome grille & side mirrors
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.2, 0.24), chromeMat);
  frontBumper.position.set(0, 0.52, 1.78);
  frontBumper.castShadow = true;
  bodyPivot.add(frontBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.06), chassisMat);
  grille.position.set(0, 0.82, 1.75);
  bodyPivot.add(grille);

  for (const side of [-1, 1]) {
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), chassisMat);
    mirrorArm.position.set(side * 0.86, 1.38, 1.44);
    bodyPivot.add(mirrorArm);

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.12), creamTopMat);
    mirrorHead.position.set(side * 0.94, 1.42, 1.44);
    bodyPivot.add(mirrorHead);
  }

  // 7. Flatbed cargo tray + hinged side walls + rear headache rack
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 2.04), chassisMat);
  bedFloor.position.set(0, 0.58, -0.78);
  bedFloor.castShadow = true;
  bedFloor.receiveShadow = true;
  bodyPivot.add(bedFloor);

  const sideRailGeo = new THREE.BoxGeometry(0.1, 0.36, 2.04);
  for (const side of [-1, 1]) {
    const sideRail = new THREE.Mesh(sideRailGeo, creamTopMat);
    sideRail.position.set(side * 0.79, 0.82, -0.78);
    sideRail.castShadow = true;
    bodyPivot.add(sideRail);
  }
  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.36, 0.1), creamTopMat);
  tailgate.position.set(0, 0.82, -1.75);
  tailgate.castShadow = true;
  bodyPivot.add(tailgate);

  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.65, 0.08), chassisMat);
  rack.position.set(0, 1.15, 0.22);
  bodyPivot.add(rack);

  // 8. Roof utility rack & amber delivery beacon
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.9), chassisMat);
  roofRack.position.set(0, 1.99, 0.88);
  bodyPivot.add(roofRack);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 12), beaconMat);
  beacon.position.set(0, 2.09, 1.06);
  bodyPivot.add(beacon);

  // 9. Dual round headlights + warm volumetric cones + directional SpotLight
  const headlightMeshes: THREE.Mesh[] = [];
  const headlightCones: THREE.Mesh[] = [];
  const headGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14);
  headGeo.rotateX(Math.PI / 2);
  const coneGeo = new THREE.ConeGeometry(1.6, 8.5, 16, 1, true);
  coneGeo.translate(0, -4.25, 0);
  coneGeo.rotateX(-Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(headGeo, headlightMat);
    lens.position.set(side * 0.56, 0.84, 1.75);
    bodyPivot.add(lens);
    headlightMeshes.push(lens);

    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(side * 0.56, 0.84, 1.78);
    bodyPivot.add(cone);
    headlightCones.push(cone);
  }

  const headlightSpot = new THREE.SpotLight(0xffe1a3, 4.5, 42, Math.PI / 4.5, 0.55, 1.3);
  headlightSpot.position.set(0, 1.1, 1.7);
  headlightSpot.target.position.set(0, 0.1, 14);
  bodyPivot.add(headlightSpot);
  bodyPivot.add(headlightSpot.target);

  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.07), taillightMat);
    tail.position.set(side * 0.62, 0.58, -1.81);
    bodyPivot.add(tail);
  }

  // 10. Pooled Tall Slippery Cargo Stack Meshes + 24-slot persistent Fallen World Crate pool
  const MAX_BED_CRATES = 8;
  const bedCrateMeshes: THREE.Mesh[] = [];
  const fallenCrateMeshes: THREE.Mesh[] = [];
  const baseBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  for (let i = 0; i < MAX_BED_CRATES; i++) {
    // Glossy/slick finish on upper crates to telegraph slipperiness!
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0xd99b52,
      roughness: Math.max(0.18, 0.58 - i * 0.05),
      metalness: 0.1,
    });
    const bedMesh = new THREE.Mesh(baseBoxGeo, crateMat);
    bedMesh.castShadow = true;
    bedMesh.visible = false;
    bodyPivot.add(bedMesh);
    bedCrateMeshes.push(bedMesh);
  }

  for (let i = 0; i < MAX_FALLEN_CRATES; i++) {
    const worldMat = new THREE.MeshStandardMaterial({
      color: 0xd99b52,
      roughness: 0.36,
      metalness: 0.08,
    });
    const worldMesh = new THREE.Mesh(baseBoxGeo, worldMat);
    worldMesh.castShadow = true;
    worldMesh.visible = false;
    scene.add(worldMesh);
    fallenCrateMeshes.push(worldMesh);
  }

  // 11. Four wheels
  const frontWheels: THREE.Group[] = [];
  const allWheelSpinners: THREE.Mesh[] = [];
  const wheelPositions: Array<[number, number, number, boolean]> = [
    [0.84, 0.34, 1.08, true],
    [-0.84, 0.34, 1.08, true],
    [0.84, 0.34, -1.04, false],
    [-0.84, 0.34, -1.04, false],
  ];

  const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.255, 10);
  hubGeo.rotateZ(Math.PI / 2);

  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, rimMat);
    tire.add(hub);

    steerGroup.add(tire);
    root.add(steerGroup);

    if (isFront) frontWheels.push(steerGroup);
    allWheelSpinners.push(tire);
  }

  return {
    root,
    bodyPivot,
    frontWheels,
    allWheelSpinners,
    headlightMeshes,
    headlightCones,
    headlightSpot,
    taillightMat,
    cabCatGroup,
    beaconMat,
    syncCargo: (stack: CargoStackState | null, fallenCrates: FallenWorldCrate[]) => {
      if (!stack) {
        for (let i = 0; i < MAX_BED_CRATES; i++) {
          bedCrateMeshes[i].visible = false;
        }
      } else {
        let curY = 0.66;
        for (let i = 0; i < MAX_BED_CRATES; i++) {
          const crate = stack.crates[i];
          const bedMesh = bedCrateMeshes[i];
          if (!crate || crate.fallen) {
            bedMesh.visible = false;
            continue;
          }

          (bedMesh.material as THREE.MeshStandardMaterial).color.setHex(crate.color);
          bedMesh.visible = true;
          bedMesh.scale.set(crate.width, crate.height, crate.depth);
          bedMesh.position.set(
            crate.offsetX,
            curY + crate.height * 0.5,
            crate.offsetZ,
          );
          bedMesh.rotation.set(crate.tiltX, (i % 2 === 0 ? 1 : -1) * 0.04, crate.tiltZ);
          curY += crate.height;
        }
      }

      // Render all active persistent fallen crates in the world (with smooth despawn fade-scale at end of TTL)
      for (let i = 0; i < MAX_FALLEN_CRATES; i++) {
        const fc = fallenCrates[i];
        const worldMesh = fallenCrateMeshes[i];
        if (!fc) {
          worldMesh.visible = false;
          continue;
        }
        const fadeScale = fc.ttlRemaining < 1.2 ? Math.max(0.05, fc.ttlRemaining / 1.2) : 1;
        (worldMesh.material as THREE.MeshStandardMaterial).color.setHex(fc.color);
        worldMesh.visible = true;
        worldMesh.scale.set(
          fc.width * fadeScale,
          fc.height * fadeScale,
          fc.depth * fadeScale,
        );
        worldMesh.position.set(fc.x, fc.y, fc.z);
        worldMesh.rotation.set(fc.rotX, fc.rotY, fc.rotZ);
      }
    },
    update: (state: VehicleState, driverMode: DriverMode, elapsed: number) => {
      root.position.set(state.x, state.y, state.z);
      root.rotation.set(state.terrainPitch, state.heading, state.terrainRoll);

      const speedBob =
        Math.sin(elapsed * 14) * Math.min(0.02, Math.abs(state.speed) * 0.0012);
      bodyPivot.position.y = speedBob;
      bodyPivot.rotation.x = state.bodyPitch;
      bodyPivot.rotation.z = state.bodyRoll;

      for (const fw of frontWheels) {
        fw.rotation.y = state.steerAngle;
      }
      for (const wheel of allWheelSpinners) {
        wheel.rotation.x = state.wheelSpin;
      }

      cabCatGroup.visible = driverMode === 'truck';

      headlightMat.emissiveIntensity = state.headlightsOn ? 2.4 : 0.15;
      headlightSpot.intensity = state.headlightsOn ? 4.8 : 0;
      for (const cone of headlightCones) {
        cone.visible = state.headlightsOn;
      }

      taillightMat.emissiveIntensity = state.braking ? 3.2 : 0.7;
      beaconMat.emissiveIntensity = 0.7 + Math.sin(elapsed * 4.5) * 0.45;
    },
  };
}
