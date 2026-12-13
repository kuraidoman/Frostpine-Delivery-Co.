export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type ShiftOutcome = 'victory' | 'out_of_fuel' | null;

export type SurfaceType = 'road' | 'snow' | 'ice';

export type CameraPreset = 'chase' | 'hood' | 'scenic';

export type DriverMode = 'truck' | 'cat';

export interface Vec2 {
  x: number;
  z: number;
}

export interface InputState {
  throttle: number; // -1..1
  steer: number; // -1..1 (positive = steer left, negative = steer right)
  handbrake: boolean;
}

export interface VehicleState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number; // radians, 0 = +Z forward, PI = -Z
  angularVel: number;
  steerAngle: number;
  wheelSpin: number;
  bodyPitch: number;
  bodyRoll: number;
  terrainPitch: number;
  terrainRoll: number;
  speed: number; // signed forward speed in m/s
  lateralSpeed: number;
  isDrifting: boolean;
  surface: SurfaceType;
  fuel: number; // 0..100
  headlightsOn: boolean;
  braking: boolean;
  lastImpactStrength: number;
}

export interface CatDriverState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  walkCycle: number;
  grounded: boolean;
  carryingCrateIndex: number | null;
  hunger: number; // 0..100
  thirst: number; // 0..100
  energy: number; // 0..100
  isSleeping: boolean;
  activeCareAction: 'eat' | 'drink' | 'sleep' | null;
}

export interface CatStation {
  id: string;
  name: string;
  x: number;
  z: number;
  cabinRotation: number;
  eatSpot: Vec2;
  drinkSpot: Vec2;
  sleepSpot: Vec2;
}

export interface CargoCrateState {
  index: number;
  offsetX: number; // lateral offset on flatbed (m)
  offsetZ: number; // longitudinal offset on flatbed (m)
  vx: number;
  vz: number;
  tiltX: number;
  tiltZ: number;
  slipFriction: number; // lower = more slippery!
  width: number;
  height: number;
  depth: number;
  color: number;
  fallen: boolean;
}

export interface FallenWorldCrate {
  uid: number;
  orderId: number;
  crateIndex: number;
  width: number;
  height: number;
  depth: number;
  color: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  angVx: number;
  angVy: number;
  angVz: number;
  grounded: boolean;
  ttlRemaining: number; // despawns after 45s (within 30-60s budget)
}

export interface CargoStackState {
  crates: CargoCrateState[];
  totalCount: number;
  intactCount: number;
  maxLeanRatio: number; // 0..1 danger meter for HUD
  justDroppedCount: number;
}

export interface DeliveryStop {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  zoneRadius: number;
  hasFuelPump?: boolean;
  cabinRotation: number;
  roofColor: number;
  wallColor: number;
  cargoItems: string[];
}

export interface DeliveryOrder {
  id: number;
  pickupStopId: string;
  dropoffStopId: string;
  cargoName: string;
  status: 'to_pickup' | 'to_dropoff';
  reward: number;
  bonusTimeRemaining: number;
  bonusTimeTotal: number;
  distanceMeters: number;
}

export interface ColliderCircle {
  x: number;
  z: number;
  radius: number;
  label: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: ShiftOutcome;
  driverMode: DriverMode;
  speedKmh: number;
  gear: 'D' | 'R' | 'N';
  fuel: number;
  surface: SurfaceType;
  isDrifting: boolean;
  headlightsOn: boolean;
  muted: boolean;
  musicEnabled: boolean;
  cameraPreset: CameraPreset;
  earnings: number;
  deliveriesCompleted: number;
  shiftGoal: number;
  streak: number;
  elapsedSeconds: number;
  activeOrder: DeliveryOrder | null;
  cargoTotal: number;
  cargoIntact: number;
  cargoRisk: number; // 0..100%
  catCarryingCrate: boolean;
  catHunger: number; // 0..100
  catThirst: number; // 0..100
  catEnergy: number; // 0..100
  catCareAction: 'eat' | 'drink' | 'sleep' | null;
  canToggleDriver: boolean;
  nearFallenCrate: boolean;
  targetName: string;
  targetDistance: number;
  targetAngleRad: number;
  routePoints: Vec2[];
  playerX: number;
  playerZ: number;
  playerHeading: number;
  truckX: number;
  truckZ: number;
  toastText: string | null;
  nearFuelPump: boolean;
}
