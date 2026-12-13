import type {
  CargoCrateState,
  CargoStackState,
  FallenWorldCrate,
  VehicleState,
} from './types';

export const FALLEN_CRATE_TTL_SECONDS = 45;
export const MAX_FALLEN_CRATES = 24;

const CRATE_PALETTE = [
  0xd99b52, // oiled pine crate
  0x7fb3d5, // glazed ice box
  0xe2e8f0, // waxed milk tub
  0xc9644f, // buttered tin box
  0x5f9278, // frosted gear case
  0xe6b85c, // honeyed parcel
  0x9fb8cc, // slick aluminum case
];

let nextFallenCrateUid = 1;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Tall 7-crate slippery stack anchored inside the 1.52m x 1.88m kei truck flatbed
export function createCargoStack(count = 7): CargoStackState {
  const crates: CargoCrateState[] = [];
  for (let i = 0; i < count; i++) {
    // Tall vertical stack: wide bottom base tapering gently to tall slick upper crates
    const layer = i;
    const taper = Math.max(0.58, 1 - layer * 0.052);
    const width = 1.2 * taper;
    const height = 0.44 + (layer % 2) * 0.06;
    const depth = 1.26 * taper;

    crates.push({
      index: i,
      offsetX: (layer % 2 === 0 ? 1 : -1) * 0.025,
      offsetZ: -0.78 + ((layer % 3) - 1) * 0.04,
      vx: 0,
      vz: 0,
      tiltX: 0,
      tiltZ: 0,
      // Upper crates remain slicker than bottom crates, while bottom crates grip the bed mat better
      slipFriction: Math.max(2.9, 4.45 - layer * 0.22),
      width,
      height,
      depth,
      color: CRATE_PALETTE[i % CRATE_PALETTE.length],
      fallen: false,
    });
  }

  return {
    crates,
    totalCount: count,
    intactCount: count,
    maxLeanRatio: 0,
    justDroppedCount: 0,
  };
}

export interface StepCargoResult {
  stack: CargoStackState;
  spawnedFallen: FallenWorldCrate[];
}

export function stepCargoStackPhysics(
  stack: CargoStackState,
  prevVehicle: VehicleState,
  nextVehicle: VehicleState,
  dt: number,
  orderId = 0,
): StepCargoResult {
  const clampedDt = clamp(dt, 0, 0.05);
  if (clampedDt <= 0) {
    return {
      stack: { ...stack, justDroppedCount: 0 },
      spawnedFallen: [],
    };
  }

  // Compute truck longitudinal & lateral acceleration in truck-local space, clamped to avoid dt spikes
  const dVx = (nextVehicle.vx - prevVehicle.vx) / clampedDt;
  const dVz = (nextVehicle.vz - prevVehicle.vz) / clampedDt;

  const sinH = Math.sin(nextVehicle.heading);
  const cosH = Math.cos(nextVehicle.heading);
  // Local forward (+Z) and local right (+X = cosH, -sinH)
  const accelFwd = clamp(dVx * sinH + dVz * cosH, -24, 24);
  const accelRight = clamp(dVx * cosH - dVz * sinH, -24, 24);

  // Add gravity pull from chassis slope pitch/roll + suspension tilt
  const pitchGravityPull =
    Math.sin(nextVehicle.terrainPitch * 0.5 + nextVehicle.bodyPitch) * 7.5;
  const rollGravityPull =
    Math.sin(nextVehicle.terrainRoll * 0.5 + nextVehicle.bodyRoll) * 8.2;
  const impactJolt = clamp(nextVehicle.lastImpactStrength, 0, 14) * 1.4;

  let intactCount = 0;
  let maxLeanRatio = 0;
  let justDroppedCount = 0;
  const spawnedFallen: FallenWorldCrate[] = [];

  let cumulativeY = 0.66; // Bed floor height

  const crates = stack.crates.map((crate) => {
    if (crate.fallen) {
      return crate;
    }

    // Top crates experience noticeably more sway leverage than base crates
    const heightLeverage = 0.42 + crate.index * 0.09;
    const rawForceX =
      (-accelRight + rollGravityPull) * heightLeverage +
      (crate.index % 2 === 0 ? 1 : -1) * impactJolt * 0.45;
    const rawForceZ =
      (-accelFwd + pitchGravityPull) * heightLeverage - impactJolt * 0.75;

    // Static grip threshold: straight launches & smooth corners stay planted; sharp swerves, hard brakes, drifts & impacts break grip
    const staticGrip = Math.max(6.2, 9.8 - crate.index * 0.5);
    const forceMag = Math.hypot(rawForceX, rawForceZ);
    let netForceX = 0;
    let netForceZ = 0;
    if (forceMag > staticGrip) {
      const excessScale = (forceMag - staticGrip) / forceMag;
      netForceX = rawForceX * excessScale;
      netForceZ = rawForceZ * excessScale;
    }

    let vx = crate.vx + netForceX * clampedDt;
    let vz = crate.vz + netForceZ * clampedDt;

    // Restoring stiffness: lower crates sit inside steel bed rails; tall upper crates sway wider before tipping
    const railSpring = crate.index < 2 ? 7.2 : 4.2;
    vx -= crate.offsetX * railSpring * clampedDt;
    vz -= (crate.offsetZ + 0.78) * railSpring * clampedDt;

    const damp = Math.exp(-crate.slipFriction * clampedDt);
    vx *= damp;
    vz *= damp;

    const offsetX = crate.offsetX + vx * clampedDt;
    const offsetZ = crate.offsetZ + vz * clampedDt;

    const tiltX = clamp(vz * 0.16 + rawForceZ * 0.012, -0.48, 0.48);
    const tiltZ = clamp(-vx * 0.16 - rawForceX * 0.012, -0.48, 0.48);

    // Bed overhang limit before crate tips off the stack
    const maxLat = crate.index <= 1 ? 0.94 : 0.8;
    const maxLong = crate.index <= 1 ? 1.06 : 0.9;
    const latRatio = Math.abs(offsetX) / maxLat;
    const longRatio = Math.abs(offsetZ + 0.78) / maxLong;
    const leanRatio = Math.max(latRatio, longRatio);

    const crateCenterY = nextVehicle.y + cumulativeY + crate.height * 0.5;
    cumulativeY += crate.height;

    if (leanRatio >= 1.0) {
      justDroppedCount++;
      const wx = nextVehicle.x + sinH * offsetZ + cosH * offsetX;
      const wz = nextVehicle.z + cosH * offsetZ - sinH * offsetX;
      const ejectX = cosH * vx + sinH * vz;
      const ejectZ = -sinH * vx + cosH * vz;

      spawnedFallen.push({
        uid: nextFallenCrateUid++,
        orderId,
        crateIndex: crate.index,
        width: crate.width,
        height: crate.height,
        depth: crate.depth,
        color: crate.color,
        x: wx,
        y: crateCenterY,
        z: wz,
        vx: nextVehicle.vx * 0.78 + ejectX * 1.25,
        vy: 1.6,
        vz: nextVehicle.vz * 0.78 + ejectZ * 1.25,
        rotX: tiltX,
        rotY: nextVehicle.heading + (crate.index % 2 === 0 ? 0.12 : -0.12),
        rotZ: tiltZ,
        angVx: (ejectZ * 0.9 + (crate.index % 2 === 0 ? 1.4 : -1.4)),
        angVy: (crate.index % 2 === 0 ? 1 : -1) * 1.1,
        angVz: (-ejectX * 0.9 + (crate.index % 3 - 1) * 1.2),
        grounded: false,
        ttlRemaining: FALLEN_CRATE_TTL_SECONDS,
      });

      return {
        ...crate,
        offsetX,
        offsetZ,
        vx,
        vz,
        tiltX,
        tiltZ,
        fallen: true,
      };
    }

    intactCount++;
    if (leanRatio > maxLeanRatio) maxLeanRatio = leanRatio;

    return {
      ...crate,
      offsetX,
      offsetZ,
      vx,
      vz,
      tiltX,
      tiltZ,
    };
  });

  return {
    stack: {
      crates,
      totalCount: stack.totalCount,
      intactCount,
      maxLeanRatio,
      justDroppedCount,
    },
    spawnedFallen,
  };
}

export function stepFallenCratesPhysics(
  crates: FallenWorldCrate[],
  newlySpawned: FallenWorldCrate[],
  dt: number,
  groundHeightAt: (x: number, z: number) => number,
  groundSlopeAt: (x: number, z: number) => { nx: number; ny: number; nz: number },
  getSurfaceAt: (x: number, z: number) => 'road' | 'snow' | 'ice',
): FallenWorldCrate[] {
  const clampedDt = clamp(dt, 0, 0.05);
  let combined = newlySpawned.length > 0 ? [...crates, ...newlySpawned] : crates;
  if (combined.length > MAX_FALLEN_CRATES) {
    combined = combined.slice(combined.length - MAX_FALLEN_CRATES);
  }
  if (combined.length === 0 || clampedDt <= 0) {
    return combined;
  }

  const nextList: FallenWorldCrate[] = [];
  for (const c of combined) {
    const ttlRemaining = c.ttlRemaining - clampedDt;
    if (ttlRemaining <= 0) continue;

    let x = c.x + c.vx * clampedDt;
    let y = c.y + c.vy * clampedDt;
    let z = c.z + c.vz * clampedDt;
    let vx = c.vx;
    let vy = c.vy - 18.0 * clampedDt;
    let vz = c.vz;

    let rotX = c.rotX + c.angVx * clampedDt;
    let rotY = c.rotY + c.angVy * clampedDt;
    let rotZ = c.rotZ + c.angVz * clampedDt;
    let angVx = c.angVx;
    let angVy = c.angVy;
    let angVz = c.angVz;

    const floorY = groundHeightAt(x, z) + c.height * 0.48;
    let grounded = false;

    if (y <= floorY) {
      y = floorY;
      grounded = true;

      if (vy < -2.4) {
        // Real bounce with impact tumble transfer
        vy = -vy * 0.26;
        angVx += (vz * 0.35 - angVx) * 0.35;
        angVz += (-vx * 0.35 - angVz) * 0.35;
        angVy *= 0.6;
        grounded = false;
      } else {
        vy = 0;
      }

      const slope = groundSlopeAt(x, z);
      const surface = getSurfaceAt(x, z);
      // Downhill slope slide force on slick crates
      const gravitySlope = 14.5;
      vx += slope.nx * gravitySlope * clampedDt;
      vz += slope.nz * gravitySlope * clampedDt;

      // Surface sliding friction (ice slides much farther than deep snow!)
      const dragRate = surface === 'ice' ? 1.15 : surface === 'road' ? 3.2 : 5.2;
      const damp = Math.exp(-dragRate * clampedDt);
      vx *= damp;
      vz *= damp;

      // Roll angular velocity induced by horizontal sliding, damped to rest aligned with terrain slope
      const horizSpeed = Math.hypot(vx, vz);
      if (horizSpeed > 0.35) {
        angVx += (vz * 1.4 - angVx) * Math.min(1, clampedDt * 5);
        angVz += (-vx * 1.4 - angVz) * Math.min(1, clampedDt * 5);
        angVy *= Math.exp(-3.5 * clampedDt);
      } else {
        vx = 0;
        vz = 0;
        angVx *= Math.exp(-10 * clampedDt);
        angVy *= Math.exp(-10 * clampedDt);
        angVz *= Math.exp(-10 * clampedDt);

        // Settle cleanly toward nearest flat face aligned with slope
        const targetRotX = clamp(slope.nz * 0.85, -0.5, 0.5);
        const targetRotZ = clamp(-slope.nx * 0.85, -0.5, 0.5);
        const settleT = Math.min(1, clampedDt * 7.5);
        rotX += (targetRotX - rotX) * settleT;
        rotZ += (targetRotZ - rotZ) * settleT;
      }
    } else {
      // Air drag on angular velocity
      const airAngDamp = Math.exp(-0.5 * clampedDt);
      angVx *= airAngDamp;
      angVy *= airAngDamp;
      angVz *= airAngDamp;
    }

    nextList.push({
      ...c,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      rotX,
      rotY,
      rotZ,
      angVx,
      angVy,
      angVz,
      grounded,
      ttlRemaining,
    });
  }

  return nextList;
}

export function recoverFallenCrate(
  stack: CargoStackState,
  crateIndex: number,
): CargoStackState {
  let intactCount = 0;
  const crates = stack.crates.map((crate) => {
    if (crate.index === crateIndex && crate.fallen) {
      intactCount++;
      return {
        ...crate,
        fallen: false,
        offsetX: 0,
        offsetZ: -0.78,
        vx: 0,
        vz: 0,
        tiltX: 0,
        tiltZ: 0,
      };
    }
    if (!crate.fallen) intactCount++;
    return crate;
  });

  return {
    ...stack,
    crates,
    intactCount,
    justDroppedCount: 0,
  };
}
