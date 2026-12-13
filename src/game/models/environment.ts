import * as THREE from 'three';
import {
  FROZEN_POND,
  ROAD_HALF_WIDTH,
  ROAD_LOOP_POINTS,
  ROAD_SPUR_PATHS,
  STOPS,
  WORLD_RADIUS,
  distanceToRoad,
  groundHeightAt,
  isOnFrozenPond,
} from '../world';
import type { ProceduralTextures } from '../textures';
import type { DeliveryStop, Vec2 } from '../types';

export interface StopVisual {
  stop: DeliveryStop;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beaconBeam: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  floatingCrate: THREE.Mesh;
}

export interface ParticlePool {
  update: (
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerHeading: number,
    isDrifting: boolean,
    speed: number,
  ) => void;
}

export interface WinterEnvironment {
  stopVisuals: Map<string, StopVisual>;
  particles: ParticlePool;
  updateStops: (activeStopId: string | null, mode: 'pickup' | 'dropoff' | 'idle', elapsed: number) => void;
  updateRouteArrows: (routePoints: Vec2[], mode: 'pickup' | 'dropoff' | 'idle', elapsed: number) => void;
}

function buildRoadRibbonGeometry(points: Vec2[], closed: boolean, halfWidth: number): THREE.BufferGeometry {
  const sampleCount = closed ? points.length * 6 : (points.length - 1) * 6;
  const curvePts = points.map((p) => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts, closed, 'centripetal', 0.45);
  const sampled = curve.getPoints(sampleCount);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accumDist = 0;
  for (let i = 0; i < sampled.length; i++) {
    const curr = sampled[i];
    const prev = sampled[i === 0 ? (closed ? sampled.length - 2 : 0) : i - 1];
    const next = sampled[i === sampled.length - 1 ? (closed ? 1 : sampled.length - 1) : i + 1];

    if (i > 0) {
      accumDist += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }

    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    // Left & right perpendicular in XZ
    const nx = -tz / len;
    const nz = tx / len;

    const lx = curr.x + nx * halfWidth;
    const lz = curr.z + nz * halfWidth;
    const rx = curr.x - nx * halfWidth;
    const rz = curr.z - nz * halfWidth;

    const ly = groundHeightAt(lx, lz) + 0.14;
    const ry = groundHeightAt(rx, rz) + 0.14;

    positions.push(lx, ly, lz, rx, ry, rz);
    uvs.push(0, accumDist * 0.14, 1, accumDist * 0.14);

    if (i < sampled.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCozyCabin(
  stop: DeliveryStop,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): { group: THREE.Group; visual: StopVisual } {
  const group = new THREE.Group();
  const baseY = groundHeightAt(stop.x, stop.z);
  group.position.set(stop.x, baseY, stop.z);

  // Offset cabin slightly behind the stop's pickup pad along its local -Z
  const cabinGroup = new THREE.Group();
  const dirX = Math.sin(stop.cabinRotation);
  const dirZ = Math.cos(stop.cabinRotation);
  const cabinOffsetDist = 9.5;
  const cx = stop.x - dirX * cabinOffsetDist;
  const cz = stop.z - dirZ * cabinOffsetDist;
  const cy = groundHeightAt(cx, cz);

  cabinGroup.position.set(cx, cy, cz);
  cabinGroup.rotation.y = stop.cabinRotation;

  const wallMat = new THREE.MeshStandardMaterial({
    color: stop.wallColor,
    map: textures.woodColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: stop.roofColor,
    roughness: 0.65,
    metalness: 0.08,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xeef5fb,
    roughness: 0.88,
    metalness: 0.02,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd580,
    emissive: 0xffaa3b,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b2d23,
    roughness: 0.85,
  });

  // 1. Stone foundation plinth
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.55, 6.4), trimMat);
  foundation.position.y = 0.275;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  cabinGroup.add(foundation);

  // 2. Main timber cabin body
  const walls = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.4, 5.8), wallMat);
  walls.position.y = 2.25;
  walls.castShadow = true;
  walls.receiveShadow = true;
  cabinGroup.add(walls);

  // 3. Pitched gable roof + thick snow cap
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.3, 0);
  roofShape.lineTo(0, 2.35);
  roofShape.lineTo(4.3, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 6.5,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -3.25);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.9;
  roof.castShadow = true;
  cabinGroup.add(roof);

  const snowCap = new THREE.Mesh(roofGeo, snowRoofMat);
  snowCap.scale.set(0.98, 1.02, 0.99);
  snowCap.position.y = 4.06;
  cabinGroup.add(snowCap);

  // 4. Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.4, 0.95), trimMat);
  chimney.position.set(2.3, 5.3, -1.1);
  chimney.castShadow = true;
  cabinGroup.add(chimney);

  // 5. Warm glowing amber windows + front door
  for (const wx of [-2.1, 2.1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.14), windowGlowMat);
    win.position.set(wx, 2.25, 2.92);
    cabinGroup.add(win);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.2, 0.16), trimMat);
  door.position.set(0, 1.65, 2.92);
  cabinGroup.add(door);

  // 6. Front porch awning + warm lantern light
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 1.8), roofMat);
  porchRoof.position.set(0, 3.05, 3.7);
  porchRoof.rotation.x = 0.18;
  cabinGroup.add(porchRoof);

  const porchLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), windowGlowMat);
  porchLight.position.set(0, 2.75, 4.1);
  cabinGroup.add(porchLight);

  if (!isSoftwareGl && stop.id === 'depot') {
    const warmLight = new THREE.PointLight(0xffb55a, 4.5, 24, 1.5);
    warmLight.position.set(0, 3.2, 4.4);
    cabinGroup.add(warmLight);
  }

  // Fuel pump kiosk at Pinecrest Depot
  if (stop.hasFuelPump) {
    const pumpBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 0.8), roofMat);
    pumpBase.position.set(-4.9, 0.925, 3.4);
    pumpBase.castShadow = true;
    cabinGroup.add(pumpBase);

    const pumpScreen = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.1), windowGlowMat);
    pumpScreen.position.set(-4.9, 1.35, 3.82);
    cabinGroup.add(pumpScreen);
  }

  // Delivery Zone Pad (ring + glowing beacon beam + floating rotating parcel)
  const padGroup = new THREE.Group();
  padGroup.position.set(stop.x, baseY + 0.08, stop.z);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(stop.zoneRadius - 0.55, stop.zoneRadius, 36),
    ringMat,
  );
  ringMesh.rotation.x = -Math.PI / 2;
  padGroup.add(ringMesh);

  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.6, 16, 16, 1, true),
    beaconMat,
  );
  beaconBeam.position.y = 8;
  beaconBeam.visible = false;
  padGroup.add(beaconBeam);

  const crateMat = new THREE.MeshStandardMaterial({
    color: 0xe3a857,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });
  const floatingCrate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), crateMat);
  floatingCrate.position.y = 2.6;
  floatingCrate.visible = false;
  padGroup.add(floatingCrate);

  const root = new THREE.Group();
  root.add(cabinGroup);
  root.add(padGroup);

  return {
    group: root,
    visual: {
      stop,
      ringMesh,
      ringMat,
      beaconBeam,
      beaconMat,
      floatingCrate,
    },
  };
}

export function buildWinterWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): WinterEnvironment {
  // 1. Snow terrain mesh with vertex colors (subtle cool snow & elevation shade)
  const segs = 110;
  const size = WORLD_RADIUS * 2.15;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color(0xb8cee3);
  const cHigh = new THREE.Color(0xedf4fb);
  const cAlpineRock = new THREE.Color(0x637a91);
  const cRoadEdge = new THREE.Color(0x9fb5cb);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    let vy = groundHeightAt(vx, vz);

    const dRoad = distanceToRoad(vx, vz);
    const radial = Math.hypot(vx, vz);
    const driftShade = 0.5 + 0.5 * Math.sin(vx * 0.08 + vz * 0.06);
    const tHeight = Math.min(1, Math.max(0, (vy + 4) / 18));
    tmpColor.copy(cLow).lerp(cHigh, tHeight * 0.72 + driftShade * 0.28);

    if (radial > 100) {
      // Cool slate alpine granite showing through snow on outer mountain slopes
      const rimShade = Math.min(0.62, (radial - 100) / 38);
      tmpColor.lerp(cAlpineRock, rimShade);
    }
    if (dRoad < ROAD_HALF_WIDTH + 2.8) {
      tmpColor.lerp(cRoadEdge, 0.32);
    }
    if (dRoad < ROAD_HALF_WIDTH + 0.5) {
      // Slightly recess terrain vertices under cleared roadbeds so road ribbons never clip
      const blend = 1 - Math.max(0, dRoad - ROAD_HALF_WIDTH * 0.5) / (ROAD_HALF_WIDTH * 0.5 + 0.5);
      vy -= 0.18 * blend;
    }
    posAttr.setY(i, vy);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: textures.snowBump,
    bumpScale: 0.2,
    roughness: 0.94,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 2. Cleared road ribbons (loop + shortcut spurs) + gravel aprons at stops
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roadColor,
    bumpMap: textures.roadBump,
    bumpScale: 0.05,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const loopGeo = buildRoadRibbonGeometry(ROAD_LOOP_POINTS, true, ROAD_HALF_WIDTH);
  const loopMesh = new THREE.Mesh(loopGeo, roadMat);
  loopMesh.receiveShadow = true;
  scene.add(loopMesh);

  for (const spur of ROAD_SPUR_PATHS) {
    const spurGeo = buildRoadRibbonGeometry(spur, false, ROAD_HALF_WIDTH * 0.88);
    const spurMesh = new THREE.Mesh(spurGeo, roadMat);
    spurMesh.receiveShadow = true;
    scene.add(spurMesh);
  }

  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x525d6b,
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (const stop of STOPS) {
    const apron = new THREE.Mesh(
      new THREE.CircleGeometry(stop.zoneRadius + 2.2, 28),
      apronMat,
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(stop.x, groundHeightAt(stop.x, stop.z) + 0.03, stop.z);
    apron.receiveShadow = true;
    scene.add(apron);
  }

  // 3. Frozen Ice Pond (glossy reflective winter ice patch!)
  const iceGeo = new THREE.CircleGeometry(1, 36);
  iceGeo.rotateX(-Math.PI / 2);
  iceGeo.scale(FROZEN_POND.rx, 1, FROZEN_POND.rz);
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0x9fd0ea,
    roughness: 0.14,
    metalness: 0.18,
  });
  const icePond = new THREE.Mesh(iceGeo, iceMat);
  icePond.position.set(
    FROZEN_POND.x,
    groundHeightAt(FROZEN_POND.x, FROZEN_POND.z) + 0.05,
    FROZEN_POND.z,
  );
  icePond.receiveShadow = true;
  scene.add(icePond);

  // 4. Six Cozy Delivery Cabins & Depots
  const stopVisuals = new Map<string, StopVisual>();
  for (const stop of STOPS) {
    const { group, visual } = createCozyCabin(stop, textures, isSoftwareGl);
    scene.add(group);
    stopVisuals.set(stop.id, visual);
  }

  // 5. Instanced Snow-Capped Pine Trees (3-part composite appearance via 3 synced InstancedMeshes!)
  const treeCoords: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 400; i++) {
    // Deterministic golden-angle scatter across valley & gentle slopes
    const angle = i * 2.3999632;
    const radius = 16 + Math.sqrt(i / 400) * (WORLD_RADIUS - 28);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;

    if (distanceToRoad(tx, tz) < ROAD_HALF_WIDTH + 4.4) continue;
    if (isOnFrozenPond(tx, tz)) continue;

    let nearStop = false;
    for (const s of STOPS) {
      if (Math.hypot(tx - s.x, tz - s.z) < 16) {
        nearStop = true;
        break;
      }
    }
    if (nearStop) continue;

    const scale = 0.85 + ((i * 37) % 31) / 100; // +-15% variation
    treeCoords.push({ x: tx, z: tz, scale });
  }

  const treeCount = treeCoords.length;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3627, roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const snowCrownMat = new THREE.MeshStandardMaterial({ color: 0xecf4fb, roughness: 0.9 });

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.8, 7);
  trunkGeo.translate(0, 0.8, 0);
  const foliageGeo = new THREE.ConeGeometry(1.75, 4.4, 7);
  foliageGeo.translate(0, 4.1, 0);
  const crownGeo = new THREE.ConeGeometry(1.15, 2.4, 7);
  crownGeo.translate(0, 5.4, 0);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const foliages = new THREE.InstancedMesh(foliageGeo, pineMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, snowCrownMat, treeCount);
  trunks.castShadow = true;
  foliages.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const t = treeCoords[i];
    const ty = groundHeightAt(t.x, t.z) - 0.35;
    dummy.position.set(t.x, ty, t.z);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(i, dummy.matrix);
    foliages.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);

    const gShift = ((i * 19) % 10) / 100;
    tint.setRGB(0.14 + gShift * 0.3, 0.31 + gShift, 0.24 + gShift * 0.4);
    foliages.setColorAt(i, tint);
  }
  trunks.computeBoundingSphere();
  foliages.computeBoundingSphere();
  crowns.computeBoundingSphere();
  scene.add(trunks, foliages, crowns);

  // 6. Instanced Snow-Dusted Perimeter Boulders
  const rockCount = 90;
  const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
  rockGeo.translate(0, 0.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  let placedRocks = 0;
  for (let i = 0; i < rockCount * 2 && placedRocks < rockCount; i++) {
    const a = i * 1.71;
    const r = 24 + ((i * 13) % 92);
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    if (distanceToRoad(rx, rz) < ROAD_HALF_WIDTH + 3.5 || isOnFrozenPond(rx, rz)) continue;
    const ry = groundHeightAt(rx, rz);
    dummy.position.set(rx, ry - 0.15, rz);
    dummy.rotation.set((i % 5) * 0.3, a, (i % 3) * 0.2);
    const s = 0.75 + ((i * 23) % 45) / 100;
    dummy.scale.set(s * 1.2, s * 0.75, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(placedRocks, dummy.matrix);
    const shade = 0.55 + ((i * 11) % 20) / 100;
    tint.setRGB(shade, shade + 0.04, shade + 0.08);
    rocks.setColorAt(placedRocks, tint);
    placedRocks++;
  }
  rocks.count = placedRocks;
  rocks.computeBoundingSphere();
  scene.add(rocks);

  // 7. Wooden Warm Streetlamps along the main loop
  const postMat = new THREE.MeshStandardMaterial({ color: 0x473326, roughness: 0.88 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a1,
    emissive: 0xffb347,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });
  const postGeo = new THREE.CylinderGeometry(0.1, 0.13, 3.8, 7);
  postGeo.translate(0, 1.9, 0);
  const armGeo = new THREE.BoxGeometry(0.9, 0.1, 0.1);
  const bulbGeo = new THREE.SphereGeometry(0.2, 8, 6);

  for (let i = 0; i < ROAD_LOOP_POINTS.length; i++) {
    const p = ROAD_LOOP_POINTS[i];
    const next = ROAD_LOOP_POINTS[(i + 1) % ROAD_LOOP_POINTS.length];
    const tx = next.x - p.x;
    const tz = next.z - p.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    const lx = p.x + nx * (ROAD_HALF_WIDTH + 1.4);
    const lz = p.z + nz * (ROAD_HALF_WIDTH + 1.4);
    const ly = groundHeightAt(lx, lz);

    const lamp = new THREE.Group();
    lamp.position.set(lx, ly, lz);
    lamp.rotation.y = Math.atan2(-nx, -nz);

    const pole = new THREE.Mesh(postGeo, postMat);
    const arm = new THREE.Mesh(armGeo, postMat);
    arm.position.set(0, 3.75, 0.35);
    arm.rotation.y = Math.PI / 2;
    const bulb = new THREE.Mesh(bulbGeo, lampGlowMat);
    bulb.position.set(0, 3.55, 0.72);
    lamp.add(pole, arm, bulb);
    scene.add(lamp);
  }

  // 8. Pooled Falling Snow + Tire Drift Spray Particles (Zero-GC in-place typed arrays)
  const snowCount = 520;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 90;
    snowPositions[i * 3 + 1] = Math.random() * 26;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    snowSpeeds[i] = 2.6 + Math.random() * 2.4;
  }
  const snowGeo = new THREE.BufferGeometry();
  const snowPosAttr = new THREE.BufferAttribute(snowPositions, 3);
  snowGeo.setAttribute('position', snowPosAttr);
  const snowMat = new THREE.PointsMaterial({
    color: 0xffffff,
    map: textures.snowflake,
    size: 0.48,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  scene.add(snowPoints);

  // Tire snow spray ring buffer
  const sprayCount = 60;
  const sprayPositions = new Float32Array(sprayCount * 3);
  const sprayVel = new Float32Array(sprayCount * 3);
  const sprayLife = new Float32Array(sprayCount);
  for (let i = 0; i < sprayCount; i++) {
    sprayPositions[i * 3 + 1] = -999;
    sprayLife[i] = 0;
  }
  let sprayCursor = 0;
  const sprayGeo = new THREE.BufferGeometry();
  const sprayPosAttr = new THREE.BufferAttribute(sprayPositions, 3);
  sprayGeo.setAttribute('position', sprayPosAttr);
  const sprayMat = new THREE.PointsMaterial({
    color: 0xeef6fc,
    map: textures.snowflake,
    size: 0.85,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const sprayPoints = new THREE.Points(sprayGeo, sprayMat);
  sprayPoints.frustumCulled = false;
  scene.add(sprayPoints);

  const particles: ParticlePool = {
    update: (dt, px, py, pz, heading, isDrifting, speed) => {
      // Wrap falling snowflakes inside a 90x90m box centered on the truck
      for (let i = 0; i < snowCount; i++) {
        const idx = i * 3;
        snowPositions[idx] += Math.sin(snowPositions[idx + 1] * 0.4 + i) * 0.65 * dt;
        snowPositions[idx + 1] -= snowSpeeds[i] * dt;

        // Keep relative to player so snowfall follows everywhere
        const dx = snowPositions[idx] - px;
        const dz = snowPositions[idx + 2] - pz;
        if (dx > 45) snowPositions[idx] -= 90;
        else if (dx < -45) snowPositions[idx] += 90;
        if (dz > 45) snowPositions[idx + 2] -= 90;
        else if (dz < -45) snowPositions[idx + 2] += 90;

        if (snowPositions[idx + 1] < py - 1) {
          snowPositions[idx + 1] = py + 22 + Math.random() * 6;
        }
      }
      snowPosAttr.needsUpdate = true;

      // Spawn rear-tire snow kick when drifting or driving fast on snow
      if ((isDrifting || Math.abs(speed) > 9) && Math.abs(speed) > 2.2) {
        const rearX = px - Math.sin(heading) * 1.15;
        const rearZ = pz - Math.cos(heading) * 1.15;
        const sideOffset = (sprayCursor % 2 === 0 ? 1 : -1) * 0.78;
        const rx = rearX + Math.cos(heading) * sideOffset;
        const rz = rearZ - Math.sin(heading) * sideOffset;

        const idx = sprayCursor * 3;
        sprayPositions[idx] = rx;
        sprayPositions[idx + 1] = py + 0.25;
        sprayPositions[idx + 2] = rz;
        sprayVel[idx] = (Math.random() - 0.5) * 2.2 - Math.sin(heading) * 1.5;
        sprayVel[idx + 1] = 1.6 + Math.random() * 1.8;
        sprayVel[idx + 2] = (Math.random() - 0.5) * 2.2 - Math.cos(heading) * 1.5;
        sprayLife[sprayCursor] = 0.55;
        sprayCursor = (sprayCursor + 1) % sprayCount;
      }

      for (let i = 0; i < sprayCount; i++) {
        if (sprayLife[i] > 0) {
          sprayLife[i] -= dt;
          const idx = i * 3;
          sprayPositions[idx] += sprayVel[idx] * dt;
          sprayPositions[idx + 1] += sprayVel[idx + 1] * dt;
          sprayPositions[idx + 2] += sprayVel[idx + 2] * dt;
          sprayVel[idx + 1] -= 4.8 * dt;
          if (sprayLife[i] <= 0) {
            sprayPositions[idx + 1] = -999;
          }
        }
      }
      sprayPosAttr.needsUpdate = true;
    },
  };

  const updateStops = (
    activeStopId: string | null,
    mode: 'pickup' | 'dropoff' | 'idle',
    elapsed: number,
  ) => {
    for (const [id, vis] of stopVisuals) {
      const isTarget = id === activeStopId;
      const targetColor = mode === 'dropoff' ? 0x34d399 : 0xf59e0b;

      if (isTarget) {
        vis.ringMat.color.setHex(targetColor);
        vis.ringMat.opacity = 0.65 + Math.sin(elapsed * 4.5) * 0.25;
        vis.beaconMat.color.setHex(targetColor);
        vis.beaconBeam.visible = true;
        vis.floatingCrate.visible = true;
        vis.floatingCrate.position.y = 2.6 + Math.sin(elapsed * 2.8) * 0.35;
        vis.floatingCrate.rotation.y = elapsed * 1.4;
      } else {
        vis.ringMat.color.setHex(vis.stop.hasFuelPump ? 0x60a5fa : 0x94a3b8);
        vis.ringMat.opacity = vis.stop.hasFuelPump ? 0.42 : 0.18;
        vis.beaconBeam.visible = false;
        vis.floatingCrate.visible = false;
      }
    }
  };

  // 9. Pooled Glowing 3D Road-Lane Navigation Chevrons along active route
  const ARROW_COUNT = 28;
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.9);
  arrowShape.lineTo(0.85, -0.35);
  arrowShape.lineTo(0.38, -0.35);
  arrowShape.lineTo(0, 0.25);
  arrowShape.lineTo(-0.38, -0.35);
  arrowShape.lineTo(-0.85, -0.35);
  arrowShape.closePath();

  const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
    depth: 0.14,
    bevelEnabled: false,
  });
  arrowGeo.rotateX(Math.PI / 2);

  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const arrowMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < ARROW_COUNT; i++) {
    const m = new THREE.Mesh(arrowGeo, arrowMat);
    m.visible = false;
    scene.add(m);
    arrowMeshes.push(m);
  }

  const updateRouteArrows = (
    routePoints: Vec2[],
    mode: 'pickup' | 'dropoff' | 'idle',
    elapsed: number,
  ) => {
    if (mode === 'idle' || routePoints.length < 2) {
      for (const m of arrowMeshes) m.visible = false;
      return;
    }

    arrowMat.color.setHex(mode === 'dropoff' ? 0x34d399 : 0xfbbf24);
    arrowMat.opacity = 0.68 + Math.sin(elapsed * 4.5) * 0.18;

    // Place chevron arrows every ~9m along the computed road route
    let arrowIdx = 0;
    const spacing = 9.0;
    let carry = 4.5;

    for (let s = 0; s < routePoints.length - 1 && arrowIdx < ARROW_COUNT; s++) {
      const a = routePoints[s];
      const b = routePoints[s + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.5) continue;

      const yaw = Math.atan2(dx, dz);
      let d = carry;
      while (d <= segLen && arrowIdx < ARROW_COUNT) {
        const t = d / segLen;
        const ax = a.x + dx * t;
        const az = a.z + dz * t;
        const ay = groundHeightAt(ax, az) + 0.42 + Math.sin(elapsed * 4 - arrowIdx * 0.5) * 0.06;

        const mesh = arrowMeshes[arrowIdx++];
        mesh.visible = true;
        mesh.position.set(ax, ay, az);
        mesh.rotation.set(0, yaw, 0);
        d += spacing;
      }
      carry = d - segLen;
    }

    for (let i = arrowIdx; i < ARROW_COUNT; i++) {
      arrowMeshes[i].visible = false;
    }
  };

  return {
    stopVisuals,
    particles,
    updateStops,
    updateRouteArrows,
  };
}
