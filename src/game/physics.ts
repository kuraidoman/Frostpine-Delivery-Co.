import type { ColliderCircle, InputState, SurfaceType, VehicleState } from './types';
import { WORLD_RADIUS, getSurfaceAt, groundHeightAt, groundSlopeAt } from './world';

export interface SurfaceHandling {
  lateralGrip: number;
  rollingDrag: number;
  maxSpeed: number;
  enginePower: number;
}

export const SURFACE_HANDLING: Record<SurfaceType, SurfaceHandling> = {
  road: {
    lateralGrip: 7.4,
    rollingDrag: 1.15,
    maxSpeed: 24.0,
    enginePower: 18.5,
  },
  snow: {
    lateralGrip: 4.1,
    rollingDrag: 2.35,
    maxSpeed: 16.8,
    enginePower: 15.2,
  },
  ice: {
    lateralGrip: 1.35,
    rollingDrag: 0.45,
    maxSpeed: 22.0,
    enginePower: 11.0,
  },
};

function sampleChassisPose(
  x: number,
  z: number,
  heading: number,
): { y: number; terrainPitch: number; terrainRoll: number } {
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  const halfWheelbase = 1.15;
  const halfTrack = 0.85;

  const hFront = groundHeightAt(x + sinH * halfWheelbase, z + cosH * halfWheelbase);
  const hRear = groundHeightAt(x - sinH * halfWheelbase, z - cosH * halfWheelbase);
  const hRight = groundHeightAt(x + cosH * halfTrack, z - sinH * halfTrack);
  const hLeft = groundHeightAt(x - cosH * halfTrack, z + sinH * halfTrack);

  // In Three.js YXZ order: negative X rotation pitches +Z (front) UP (+Y) for uphill (hFront > hRear)
  const terrainPitch = Math.max(-0.55, Math.min(0.55, Math.atan2(hRear - hFront, halfWheelbase * 2)));
  // Positive Z rotation lifts local +X (hRight > hLeft) UP (+Y)
  const terrainRoll = Math.max(-0.45, Math.min(0.45, Math.atan2(hRight - hLeft, halfTrack * 2)));
  const y = (hFront + hRear + hRight + hLeft) * 0.25;

  return { y, terrainPitch, terrainRoll };
}

export function createInitialVehicleState(x: number, z: number, heading: number): VehicleState {
  const pose = sampleChassisPose(x, z, heading);
  return {
    x,
    y: pose.y,
    z,
    vx: 0,
    vz: 0,
    heading,
    angularVel: 0,
    steerAngle: 0,
    wheelSpin: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    terrainPitch: pose.terrainPitch,
    terrainRoll: pose.terrainRoll,
    speed: 0,
    lateralSpeed: 0,
    isDrifting: false,
    surface: getSurfaceAt(x, z),
    fuel: 100,
    headlightsOn: true,
    braking: false,
    lastImpactStrength: 0,
  };
}

function expDamp(current: number, target: number, lambda: number, dt: number): number {
  const alpha = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * alpha;
}

export function stepVehiclePhysics(
  state: VehicleState,
  input: InputState,
  dt: number,
  colliders: ColliderCircle[],
): VehicleState {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  if (clampedDt <= 0) {
    return { ...state, lastImpactStrength: 0 };
  }

  const surface = getSurfaceAt(state.x, state.z);
  const handling = SURFACE_HANDLING[surface];

  // Smooth front wheel steer angle
  const maxSteer = 0.54;
  const targetSteer = input.steer * maxSteer;
  const steerAngle = expDamp(state.steerAngle, targetSteer, 11.0, clampedDt);

  // Forward & right unit vectors in XZ plane (heading=0 points +Z)
  const sinH = Math.sin(state.heading);
  const cosH = Math.cos(state.heading);
  const fwdX = sinH;
  const fwdZ = cosH;
  const rightX = cosH;
  const rightZ = -sinH;

  let forwardSpeed = state.vx * fwdX + state.vz * fwdZ;
  let lateralSpeed = state.vx * rightX + state.vz * rightZ;

  const hasFuel = state.fuel > 0;
  const throttle = hasFuel ? Math.max(-1, Math.min(1, input.throttle)) : 0;

  // Braking detection (pressing reverse while moving forward, or handbrake)
  const braking =
    input.handbrake ||
    (throttle < -0.1 && forwardSpeed > 0.6) ||
    (throttle > 0.1 && forwardSpeed < -0.6);

  // Engine longitudinal force
  let accel = 0;
  if (throttle > 0.05) {
    if (forwardSpeed < -0.5) {
      accel = 28.0; // strong brake from reverse
    } else {
      const speedRatio = Math.max(0, forwardSpeed / handling.maxSpeed);
      accel = throttle * handling.enginePower * Math.max(0.18, 1 - speedRatio * 0.82);
    }
  } else if (throttle < -0.05) {
    if (forwardSpeed > 0.5) {
      accel = -28.0; // brake from forward
    } else {
      const revMax = 10.5;
      const revRatio = Math.max(0, -forwardSpeed / revMax);
      accel = throttle * 12.5 * Math.max(0.2, 1 - revRatio * 0.85);
    }
  }

  // Slope gravity projection along forward axis
  const slope = groundSlopeAt(state.x, state.z);
  const slopeAlongFwd = -(slope.nx * fwdX + slope.nz * fwdZ) * 14.0;
  forwardSpeed += (accel + slopeAlongFwd) * clampedDt;

  // Handbrake + rolling resistance
  const dragRate = input.handbrake ? handling.rollingDrag + 4.5 : handling.rollingDrag;
  if (Math.abs(throttle) < 0.05 || input.handbrake) {
    forwardSpeed *= Math.exp(-dragRate * clampedDt);
  } else {
    forwardSpeed *= Math.exp(-handling.rollingDrag * 0.28 * clampedDt);
  }

  // Cap top speed gently
  if (forwardSpeed > handling.maxSpeed) {
    forwardSpeed = expDamp(forwardSpeed, handling.maxSpeed, 4.0, clampedDt);
  } else if (forwardSpeed < -11) {
    forwardSpeed = expDamp(forwardSpeed, -11, 4.0, clampedDt);
  }

  // Lateral grip: drop rear grip during handbrake for crisp cozy snow drifts!
  const activeGrip = input.handbrake ? handling.lateralGrip * 0.18 : handling.lateralGrip;
  lateralSpeed *= Math.exp(-activeGrip * clampedDt);

  // Reconstruct world velocity BEFORE rotating heading so the chassis rotates into a drift
  let vx = fwdX * forwardSpeed + rightX * lateralSpeed;
  let vz = fwdZ * forwardSpeed + rightZ * lateralSpeed;

  // Steering & yaw rate (scales cleanly with speed; flips when reversing)
  const absFwd = Math.abs(forwardSpeed);
  const steerAuthority = Math.min(1, absFwd / 3.2);
  const reverseSign = forwardSpeed >= -0.2 ? 1 : -1;
  const handbrakeYawBoost = input.handbrake ? 1.45 : 1.0;
  const targetAngularVel =
    steerAngle * 4.15 * steerAuthority * reverseSign * handbrakeYawBoost;

  const angularVel = expDamp(state.angularVel, targetAngularVel, 9.5, clampedDt);
  const heading = state.heading + angularVel * clampedDt;

  // Measure actual lateral slip relative to the new heading
  const nSin = Math.sin(heading);
  const nCos = Math.cos(heading);
  const newForwardSpeed = vx * nSin + vz * nCos;
  const newLateralSpeed = vx * nCos - vz * nSin;
  forwardSpeed = newForwardSpeed;
  lateralSpeed = newLateralSpeed;

  let x = state.x + vx * clampedDt;
  let z = state.z + vz * clampedDt;

  // Resolve building / prop circle collisions
  const truckRadius = 1.65;
  let impactStrength = 0;
  for (const col of colliders) {
    const dx = x - col.x;
    const dz = z - col.z;
    const dist = Math.hypot(dx, dz);
    const minDist = col.radius + truckRadius;
    if (dist < minDist && dist > 1e-5) {
      const nx = dx / dist;
      const nz = dz / dist;
      x = col.x + nx * minDist;
      z = col.z + nz * minDist;
      const vn = vx * nx + vz * nz;
      if (vn < 0) {
        impactStrength = Math.max(impactStrength, Math.abs(vn));
        vx -= 1.35 * vn * nx;
        vz -= 1.35 * vn * nz;
        vx *= 0.82;
        vz *= 0.82;
      }
    }
  }

  // Soft outer valley boundary (mountain rim)
  const distFromCenter = Math.hypot(x, z);
  const maxPlayable = WORLD_RADIUS - 14;
  if (distFromCenter > maxPlayable) {
    const nx = x / distFromCenter;
    const nz = z / distFromCenter;
    x = nx * maxPlayable;
    z = nz * maxPlayable;
    const vn = vx * nx + vz * nz;
    if (vn > 0) {
      impactStrength = Math.max(impactStrength, vn);
      vx -= 1.2 * vn * nx;
      vz -= 1.2 * vn * nz;
    }
  }

  // Stop micro-creep when parked
  if (Math.hypot(vx, vz) < 0.08 && Math.abs(throttle) < 0.05) {
    vx = 0;
    vz = 0;
    forwardSpeed = 0;
    lateralSpeed = 0;
  }

  const pose = sampleChassisPose(x, z, heading);
  const y = pose.y;
  const wheelSpin = state.wheelSpin + forwardSpeed * clampedDt * 2.2;

  // Smooth terrain alignment (uphill nose-up, downhill nose-down, side-slope bank)
  const terrainPitch = expDamp(state.terrainPitch, pose.terrainPitch, 14.0, clampedDt);
  const terrainRoll = expDamp(state.terrainRoll, pose.terrainRoll, 14.0, clampedDt);

  // Suspension pitch (squat on accel, dive on brake) & body roll on turns
  const targetPitch = Math.max(-0.075, Math.min(0.075, -accel * 0.0022));
  const targetRoll = Math.max(-0.11, Math.min(0.11, lateralSpeed * 0.016));
  const bodyPitch = expDamp(state.bodyPitch, targetPitch, 10.0, clampedDt);
  const bodyRoll = expDamp(state.bodyRoll, targetRoll, 9.0, clampedDt);

  // Fuel consumption: gentle idle + throttle burn (~100 seconds of active driving per full tank)
  const burnRate = hasFuel
    ? 0.14 + Math.abs(throttle) * 0.85 + (surface === 'snow' ? 0.18 : 0)
    : 0;
  const fuel = Math.max(0, state.fuel - burnRate * clampedDt);

  const isDrifting =
    (Math.abs(lateralSpeed) > 2.6 || (input.handbrake && absFwd > 4.5)) && absFwd > 2.2;

  return {
    x,
    y,
    z,
    vx,
    vz,
    heading,
    angularVel,
    steerAngle,
    wheelSpin,
    bodyPitch,
    bodyRoll,
    terrainPitch,
    terrainRoll,
    speed: forwardSpeed,
    lateralSpeed,
    isDrifting,
    surface,
    fuel,
    headlightsOn: state.headlightsOn,
    braking,
    lastImpactStrength: impactStrength,
  };
}
