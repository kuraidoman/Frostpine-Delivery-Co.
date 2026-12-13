import * as THREE from 'three';
import type { ProceduralTextures } from '../textures';
import type { CatStation, DeliveryStop } from '../types';
import { getStopBuildingPosition, groundHeightAt } from '../world';

export interface StopVisual {
  stop: DeliveryStop;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beaconBeam: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  floatingCrate: THREE.Mesh;
}

export interface AnimatedProp {
  mesh: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

function buildStandardDeliveryPad(
  stop: DeliveryStop,
  baseY: number,
): { padGroup: THREE.Group; visual: StopVisual } {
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
    new THREE.CylinderGeometry(1.15, 2.2, 24, 16, 1, true),
    beaconMat,
  );
  beaconBeam.position.y = 12;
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

  return {
    padGroup,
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

function buildExtrudedGableRoof(width: number, height: number, length: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(0, height);
  shape.lineTo(width * 0.5, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -length * 0.5);
  return geo;
}

export function createUniqueStopBuilding(
  stop: DeliveryStop,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): { group: THREE.Group; visual: StopVisual; animated: AnimatedProp[] } {
  const root = new THREE.Group();
  const animated: AnimatedProp[] = [];
  const padY = groundHeightAt(stop.x, stop.z);
  const { padGroup, visual } = buildStandardDeliveryPad(stop, padY);

  const bPos = getStopBuildingPosition(stop);
  const by = groundHeightAt(bPos.x, bPos.z);

  const cabinGroup = new THREE.Group();
  cabinGroup.position.set(bPos.x, by, bPos.z);
  cabinGroup.rotation.y = stop.cabinRotation;

  const wallMat = new THREE.MeshStandardMaterial({
    color: stop.wallColor,
    map: textures.woodColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd3,
    roughness: 0.85,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: stop.roofColor,
    roughness: 0.62,
    metalness: 0.08,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef5fb,
    roughness: 0.9,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b2d23,
    roughness: 0.85,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x6c7580,
    roughness: 0.92,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x455363,
    roughness: 0.45,
    metalness: 0.55,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd580,
    emissive: 0xffaa3b,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });

  if (stop.id === 'depot') {
    // 1. Pinecrest Depot: Twin-bay dispatch garage + fueling canopy + twin pumps + spare tires + radio mast
    const base = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.5, 6.4), stoneMat);
    base.position.y = 0.25;
    base.receiveShadow = true;
    cabinGroup.add(base);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.6, 5.4), wallMat);
    hall.position.y = 2.3;
    hall.castShadow = true;
    hall.receiveShadow = true;
    cabinGroup.add(hall);

    const roofGeo = buildExtrudedGableRoof(9.4, 2.0, 6.2);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 4.05;
    roof.castShadow = true;
    cabinGroup.add(roof);
    const snowCap = new THREE.Mesh(roofGeo, snowMat);
    snowCap.scale.set(0.98, 1.03, 0.99);
    snowCap.position.y = 4.2;
    cabinGroup.add(snowCap);

    // Garage shutter door + glowing dispatch window
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.4, 0.16), steelMat);
    shutter.position.set(-2.0, 1.7, 2.72);
    cabinGroup.add(shutter);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.3, 0.16), windowGlowMat);
    win.position.set(2.1, 2.25, 2.72);
    cabinGroup.add(win);

    // Front fuel canopy supported by two timber pillars + twin red fuel pumps
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 3.2), roofMat);
    canopy.position.set(0, 3.25, 4.2);
    canopy.castShadow = true;
    cabinGroup.add(canopy);
    const canopySnow = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.14, 3.0), snowMat);
    canopySnow.position.set(0, 3.42, 4.2);
    cabinGroup.add(canopySnow);
    for (const px of [-3.1, 3.1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.2, 0.26), trimMat);
      post.position.set(px, 1.6, 5.4);
      cabinGroup.add(post);
    }
    const pumpRed = new THREE.MeshStandardMaterial({ color: 0xc94a3f, roughness: 0.45 });
    for (const fx of [-1.2, 1.2]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.65, 0.55), pumpRed);
      pump.position.set(fx, 0.85, 4.4);
      pump.castShadow = true;
      cabinGroup.add(pump);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.08), windowGlowMat);
      screen.position.set(fx, 1.25, 4.7);
      cabinGroup.add(screen);
    }

    // Dispatch antenna mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8), steelMat);
    mast.position.set(2.9, 6.2, -1.2);
    cabinGroup.add(mast);
  } else if (stop.id === 'bakery') {
    // 2. Frosty Hearth Bakery: Plaster-and-timber shop + protruding brick bread-oven dome + striped awning + firewood rack
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.5, 6.0), stoneMat);
    plinth.position.y = 0.25;
    cabinGroup.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(7.4, 3.4, 5.2), plasterMat);
    body.position.y = 2.2;
    body.castShadow = true;
    body.receiveShadow = true;
    cabinGroup.add(body);

    const roofGeo = buildExtrudedGableRoof(8.4, 2.5, 6.0);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 3.88;
    roof.castShadow = true;
    cabinGroup.add(roof);
    const snowCap = new THREE.Mesh(roofGeo, snowMat);
    snowCap.scale.set(0.98, 1.03, 0.99);
    snowCap.position.y = 4.04;
    cabinGroup.add(snowCap);

    // Brick hearth dome oven projecting on right side + tall brick chimney
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xa14d3d, roughness: 0.85 });
    const ovenDome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), brickMat);
    ovenDome.position.set(3.6, 0.5, 0);
    ovenDome.castShadow = true;
    cabinGroup.add(ovenDome);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.95), brickMat);
    chimney.position.set(3.5, 3.8, -0.3);
    cabinGroup.add(chimney);

    // Shop bay window + striped canopy
    const bayWin = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 18), windowGlowMat);
    bayWin.rotation.x = Math.PI / 2;
    bayWin.position.set(-1.7, 2.1, 2.62);
    cabinGroup.add(bayWin);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.18), trimMat);
    door.position.set(1.4, 1.65, 2.62);
    cabinGroup.add(door);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.2, 1.9), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }));
    awning.position.set(0, 3.25, 3.35);
    awning.rotation.x = 0.24;
    cabinGroup.add(awning);

    // Firewood stack by left wall
    const logMat = new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.9 });
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 7), logMat);
        log.rotation.x = Math.PI / 2;
        log.position.set(-4.0 - col * 0.28, 0.65 + row * 0.26, 0.4);
        cabinGroup.add(log);
      }
    }
  } else if (stop.id === 'lodge') {
    // 3. Cedar Springs Lodge: Steep iconic A-frame chalet + upper balcony deck + crossed skis + river-stone chimney
    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.65, 7.6), trimMat);
    deck.position.set(0, 0.325, 0.4);
    cabinGroup.add(deck);

    const aFrameGeo = buildExtrudedGableRoof(8.8, 6.8, 6.8);
    const aFrame = new THREE.Mesh(aFrameGeo, roofMat);
    aFrame.position.y = 0.62;
    aFrame.castShadow = true;
    aFrame.receiveShadow = true;
    cabinGroup.add(aFrame);
    const snowA = new THREE.Mesh(aFrameGeo, snowMat);
    snowA.scale.set(0.99, 1.02, 0.99);
    snowA.position.y = 0.78;
    cabinGroup.add(snowA);

    // Front timber core + upper loft windows
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 0.35), wallMat);
    frontWall.position.set(0, 2.75, 3.22);
    cabinGroup.add(frontWall);
    for (const wx of [-1.4, 1.4]) {
      const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 0.15), windowGlowMat);
      lowerWin.position.set(wx, 1.8, 3.42);
      cabinGroup.add(lowerWin);
    }
    const loftWin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 0.15), windowGlowMat);
    loftWin.position.set(0, 4.3, 2.95);
    cabinGroup.add(loftWin);

    // Balcony railing
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 1.3), trimMat);
    balcony.position.set(0, 3.1, 3.9);
    cabinGroup.add(balcony);

    // River-stone side chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.4, 1.4), stoneMat);
    chimney.position.set(3.4, 3.4, -0.8);
    cabinGroup.add(chimney);

    // Crossed alpine skis out front
    const skiMat = new THREE.MeshStandardMaterial({ color: 0xe05a47, roughness: 0.35 });
    for (const s of [-1, 1]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 0.06), skiMat);
      ski.position.set(-3.2, 1.5, 3.6);
      ski.rotation.z = s * 0.22;
      cabinGroup.add(ski);
    }
  } else if (stop.id === 'lookout') {
    // 4. Summit Weather Post: Elevated steel-stilt research station + radar dome + spinning anemometer + solar rack
    const stiltGeo = new THREE.CylinderGeometry(0.18, 0.24, 2.2, 8);
    for (const sx of [-2.8, 2.8]) {
      for (const sz of [-2.0, 2.0]) {
        const stilt = new THREE.Mesh(stiltGeo, steelMat);
        stilt.position.set(sx, 1.1, sz);
        cabinGroup.add(stilt);
      }
    }
    const platform = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.3, 5.8), steelMat);
    platform.position.y = 2.15;
    cabinGroup.add(platform);

    const pod = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.9, 4.6), wallMat);
    pod.position.y = 3.75;
    pod.castShadow = true;
    cabinGroup.add(pod);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.45, 5.2), roofMat);
    roof.position.y = 5.35;
    cabinGroup.add(roof);
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 5.0), snowMat);
    roofSnow.position.y = 5.65;
    cabinGroup.add(roofSnow);

    // Glowing panoramic strip window
    const stripWin = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.9, 4.72), windowGlowMat);
    stripWin.position.y = 4.0;
    cabinGroup.add(stripWin);

    // Weather radar dome + spinning anemometer rotor
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), plasterMat);
    dome.position.set(-1.3, 6.2, -0.5);
    cabinGroup.add(dome);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.0, 8), steelMat);
    pole.position.set(1.7, 6.6, 0.6);
    cabinGroup.add(pole);

    const rotor = new THREE.Group();
    rotor.position.set(1.7, 7.6, 0.6);
    for (let a = 0; a < 3; a++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.06), steelMat);
      arm.rotation.y = (a * Math.PI * 2) / 3;
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), roofMat);
      cup.position.set(Math.cos((a * Math.PI * 2) / 3) * 0.6, 0, Math.sin((a * Math.PI * 2) / 3) * 0.6);
      rotor.add(arm, cup);
    }
    cabinGroup.add(rotor);
    animated.push({ mesh: rotor, axis: 'y', speed: 2.6 });

    // Front wooden ramp steps
    const steps = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 2.4), trimMat);
    steps.position.set(0, 1.0, 3.6);
    steps.rotation.x = 0.65;
    cabinGroup.add(steps);
  } else if (stop.id === 'mill') {
    // 5. Old Timber Mill: Tall saw hall + side lean-to shed + spinning waterwheel + log pile + smokestack
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.6, 6.6), stoneMat);
    base.position.y = 0.3;
    cabinGroup.add(base);

    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.4, 5.8), wallMat);
    mainHall.position.set(-0.6, 2.8, 0);
    mainHall.castShadow = true;
    cabinGroup.add(mainHall);

    const roofGeo = buildExtrudedGableRoof(7.0, 2.3, 6.4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(-0.6, 4.95, 0);
    cabinGroup.add(roof);
    const snowCap = new THREE.Mesh(roofGeo, snowMat);
    snowCap.scale.set(0.98, 1.03, 0.99);
    snowCap.position.set(-0.6, 5.12, 0);
    cabinGroup.add(snowCap);

    // Side lean-to shed
    const shed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 4.4), trimMat);
    shed.position.set(3.3, 1.8, -0.3);
    cabinGroup.add(shed);

    // Animated spinning mill wheel mounted on left wall!
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-4.05, 2.45, 0.2);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.18, 8, 16), trimMat);
    rim.rotation.y = Math.PI / 2;
    wheelGroup.add(rim);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.1, 0.24), wallMat);
      spoke.rotation.x = (s * Math.PI) / 4;
      wheelGroup.add(spoke);
    }
    cabinGroup.add(wheelGroup);
    animated.push({ mesh: wheelGroup, axis: 'x', speed: 1.1 });

    // Tall smokestack & glowing mill windows
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.5, 10), stoneMat);
    stack.position.set(2.0, 5.2, -1.8);
    cabinGroup.add(stack);
    for (const wx of [-1.7, 0.5]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 0.16), windowGlowMat);
      win.position.set(wx, 2.3, 2.94);
      cabinGroup.add(win);
    }
  } else {
    // 6. Lakeside Post Cabin: Cedar post office + curved porch canopy + cobalt mailbox + snow dock pier
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.5, 5.8), stoneMat);
    plinth.position.y = 0.25;
    cabinGroup.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(7.0, 3.2, 5.0), wallMat);
    body.position.y = 2.1;
    body.castShadow = true;
    cabinGroup.add(body);

    const roofGeo = buildExtrudedGableRoof(7.8, 2.1, 5.8);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 3.7;
    cabinGroup.add(roof);
    const snowCap = new THREE.Mesh(roofGeo, snowMat);
    snowCap.scale.set(0.98, 1.03, 0.99);
    snowCap.position.y = 3.86;
    cabinGroup.add(snowCap);

    // Classic cobalt-blue post box out front + parcel window
    const postBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });
    const mailbox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.65), postBlue);
    mailbox.position.set(-2.5, 0.95, 3.25);
    cabinGroup.add(mailbox);

    const parcelWin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.15, 0.15), windowGlowMat);
    parcelWin.position.set(0.9, 2.1, 2.54);
    cabinGroup.add(parcelWin);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.1, 0.16), trimMat);
    door.position.set(-1.3, 1.55, 2.54);
    cabinGroup.add(door);

    // Wooden dock pier out back
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 4.2), trimMat);
    pier.position.set(0, 0.45, -4.4);
    cabinGroup.add(pier);
  }

  if (!isSoftwareGl && stop.id === 'depot') {
    const warmLight = new THREE.PointLight(0xffb55a, 4.2, 24, 1.5);
    warmLight.position.set(0, 3.2, 4.4);
    cabinGroup.add(warmLight);
  }

  root.add(cabinGroup);
  root.add(padGroup);

  return { group: root, visual, animated };
}

export function createCatRestDen(
  station: CatStation,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): THREE.Group {
  const root = new THREE.Group();
  const baseY = groundHeightAt(station.x, station.z);

  const cottage = new THREE.Group();
  cottage.position.set(station.x, baseY, station.z);
  cottage.rotation.y = station.cabinRotation;

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd9a16c,
    map: textures.woodColor,
    roughness: 0.78,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xb85248,
    roughness: 0.62,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef5fb,
    roughness: 0.9,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffe29a,
    emissive: 0xffad42,
    emissiveIntensity: 1.85,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x453124,
    roughness: 0.85,
  });

  // Cozy cat cottage with signature cat-ear roof dormers
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 4.6), trimMat);
  plinth.position.y = 0.2;
  cottage.add(plinth);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.6, 4.0), woodMat);
  walls.position.y = 1.7;
  walls.castShadow = true;
  cottage.add(walls);

  const roofGeo = buildExtrudedGableRoof(5.8, 1.9, 4.6);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 2.98;
  cottage.add(roof);
  const roofSnow = new THREE.Mesh(roofGeo, snowMat);
  roofSnow.scale.set(0.98, 1.03, 0.99);
  roofSnow.position.y = 3.12;
  cottage.add(roofSnow);

  // Iconic twin triangular Cat Ears on the roofline!
  const earGeo = new THREE.ConeGeometry(0.65, 1.15, 4);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, roofMat);
    ear.position.set(s * 1.45, 4.25, 1.4);
    ear.rotation.y = Math.PI / 4;
    ear.rotation.z = -s * 0.18;
    cottage.add(ear);
  }

  // Warm hearth doorway & circular cat window
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.8, 0.16), glowMat);
  door.position.set(0, 1.3, 2.02);
  cottage.add(door);
  const win = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 14), glowMat);
  win.rotation.x = Math.PI / 2;
  win.position.set(0, 3.6, 2.04);
  cottage.add(win);

  if (!isSoftwareGl) {
    const hearthLight = new THREE.PointLight(0xffb56b, 3.2, 18, 1.6);
    hearthLight.position.set(0, 2.2, 3.4);
    cottage.add(hearthLight);
  }
  root.add(cottage);

  // 1. EAT STATION: Salmon kibble bowl + amber care ring
  const eatY = groundHeightAt(station.eatSpot.x, station.eatSpot.z);
  const eatGroup = new THREE.Group();
  eatGroup.position.set(station.eatSpot.x, eatY + 0.05, station.eatSpot.z);
  const eatRing = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.35, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  eatRing.rotation.x = -Math.PI / 2;
  eatGroup.add(eatRing);
  const foodBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.65, 0.34, 14),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 }),
  );
  foodBowl.position.y = 0.17;
  eatGroup.add(foodBowl);
  const kibble = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.75 }),
  );
  kibble.position.y = 0.25;
  eatGroup.add(kibble);
  root.add(eatGroup);

  // 2. DRINK STATION: Fresh water / warm milk dish + cyan care ring
  const drinkY = groundHeightAt(station.drinkSpot.x, station.drinkSpot.z);
  const drinkGroup = new THREE.Group();
  drinkGroup.position.set(station.drinkSpot.x, drinkY + 0.05, station.drinkSpot.z);
  const drinkRing = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.35, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  drinkRing.rotation.x = -Math.PI / 2;
  drinkGroup.add(drinkRing);
  const waterBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.65, 0.34, 14),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 }),
  );
  waterBowl.position.y = 0.17;
  drinkGroup.add(waterBowl);
  const waterFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.08, 14),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.1 }),
  );
  waterFill.position.y = 0.31;
  drinkGroup.add(waterFill);
  root.add(drinkGroup);

  // 3. SLEEP STATION: Plush round quilted cat nap bed + lavender care ring
  const sleepY = groundHeightAt(station.sleepSpot.x, station.sleepSpot.z);
  const sleepGroup = new THREE.Group();
  sleepGroup.position.set(station.sleepSpot.x, sleepY + 0.05, station.sleepSpot.z);
  const sleepRing = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 1.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  );
  sleepRing.rotation.x = -Math.PI / 2;
  sleepGroup.add(sleepRing);
  const bedRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.24, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0xc94a3f, roughness: 0.88 }),
  );
  bedRim.rotation.x = Math.PI / 2;
  bedRim.position.y = 0.22;
  sleepGroup.add(bedRim);
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.78, 0.22, 18),
    new THREE.MeshStandardMaterial({ color: 0xfaf0e1, roughness: 0.92 }),
  );
  cushion.position.y = 0.14;
  sleepGroup.add(cushion);
  root.add(sleepGroup);

  return root;
}
