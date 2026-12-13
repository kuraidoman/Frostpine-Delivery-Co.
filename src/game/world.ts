import type {
  CatStation,
  ColliderCircle,
  DeliveryOrder,
  DeliveryStop,
  SurfaceType,
  Vec2,
} from './types';

export const WORLD_RADIUS = 145;
export const ROAD_HALF_WIDTH = 4.2;
export const SHIFT_DELIVERY_GOAL = 5;
export const CABIN_OFFSET_DIST = 12.8;

export function getStopBuildingPosition(stop: DeliveryStop): Vec2 {
  const dirX = Math.sin(stop.cabinRotation);
  const dirZ = Math.cos(stop.cabinRotation);
  return {
    x: Number((stop.x - dirX * CABIN_OFFSET_DIST).toFixed(2)),
    z: Number((stop.z - dirZ * CABIN_OFFSET_DIST).toFixed(2)),
  };
}

export const STOPS: DeliveryStop[] = [
  {
    id: 'depot',
    name: 'Pinecrest Depot',
    subtitle: 'Dispatch & Warm Fuel Pump',
    x: 0,
    z: 11.5,
    zoneRadius: 5.6,
    hasFuelPump: true,
    cabinRotation: 0,
    roofColor: 0x3b4d63,
    wallColor: 0xb87646,
    cargoItems: ['Iced Glass Bottles', 'Oiled Timber Crates', 'Glazed Lantern Oil'],
  },
  {
    id: 'bakery',
    name: 'Frosty Hearth Bakery',
    subtitle: 'Buttered Loaves & Frosting Tins',
    x: 44,
    z: 32,
    zoneRadius: 5.6,
    cabinRotation: Math.PI,
    roofColor: 0x8c3b38,
    wallColor: 0xd9c2a3,
    cargoItems: ['Slick Buttered Tins', 'Glazed Cinnamon Stack', 'Iced Cream Jugs'],
  },
  {
    id: 'lodge',
    name: 'Cedar Springs Lodge',
    subtitle: 'Waxed Skis & Cocoa Drums',
    x: 64,
    z: -24,
    zoneRadius: 5.6,
    cabinRotation: -Math.PI * 0.5,
    roofColor: 0x2f5241,
    wallColor: 0x9e633b,
    cargoItems: ['Waxed Cedar Skis', 'Oiled Cocoa Drums', 'Frosted Gear Cases'],
  },
  {
    id: 'lookout',
    name: 'Summit Weather Post',
    subtitle: 'Zigzag Peak Station',
    x: 6,
    z: -95,
    zoneRadius: 5.8,
    cabinRotation: 0,
    roofColor: 0xc2593f,
    wallColor: 0xcfd6de,
    cargoItems: ['Iced Battery Racks', 'Slick Barometer Cases', 'Thermal Ration Stack'],
  },
  {
    id: 'mill',
    name: 'Old Timber Mill',
    subtitle: 'Gorge Dip & Birch Stacks',
    x: -63,
    z: -24,
    zoneRadius: 5.6,
    cabinRotation: Math.PI * 0.5,
    roofColor: 0x5c4638,
    wallColor: 0x8f5d3c,
    cargoItems: ['Soaped Birch Planks', 'Slick Pine Tar Tins', 'Tall Sawdust Sacks'],
  },
  {
    id: 'post',
    name: 'Lakeside Post Cabin',
    subtitle: 'Frozen Pond Crossing',
    x: -58,
    z: 31,
    zoneRadius: 5.6,
    cabinRotation: Math.PI * 0.85,
    roofColor: 0x35586c,
    wallColor: 0xc98a5b,
    cargoItems: ['Wax-Sealed Parcels', 'Glazed Ceramic Jars', 'Slippery Mail Tubs'],
  },
];

// Cozy Cat Rest Dens with Eat, Drink & Sleep stations positioned cleanly off the road
export const CAT_STATIONS: CatStation[] = [
  {
    id: 'whisker-den',
    name: 'Whisker Hearth Den',
    x: -17,
    z: 0,
    cabinRotation: 0,
    eatSpot: { x: -19.6, z: 7.4 },
    drinkSpot: { x: -14.4, z: 7.4 },
    sleepSpot: { x: -17, z: 4.8 },
  },
  {
    id: 'trail-nook',
    name: 'Trailside Cat Nook',
    x: 31,
    z: -34,
    cabinRotation: -Math.PI * 0.35,
    eatSpot: { x: 26.8, z: -31.8 },
    drinkSpot: { x: 28.4, z: -29.2 },
    sleepSpot: { x: 25.2, z: -29.4 },
  },
];

// Connected scenic road network with steep hills and a northern zigzag switchback climb
export const ROAD_LOOP_POINTS: Vec2[] = [
  { x: 0, z: 18.5 },
  { x: 24, z: 25 },
  { x: 44, z: 23 },
  { x: 58, z: 4 },
  { x: 55, z: -24 },
  { x: 44, z: -46 },
  // Zigzag mountain switchback climbing up to Summit Weather Post (z = -88)
  { x: 22, z: -56 },
  { x: -16, z: -64 },
  { x: 20, z: -76 },
  { x: 6, z: -87 },
  // Steep western downhill zigzag descending toward Old Timber Mill gorge
  { x: -24, z: -74 },
  { x: -42, z: -54 },
  { x: -54, z: -34 },
  { x: -54, z: -4 },
  { x: -52, z: 23 },
  { x: -24, z: 24 },
];

// Cross-valley shortcut and ridge spurs routed clear of all buildings and tucked cleanly at T-junctions
export const ROAD_SPUR_PATHS: Vec2[][] = [
  [
    { x: 18, z: 24.0 },
    { x: 17.2, z: 14 },
    { x: 14, z: -18 },
    { x: -10, z: -34 },
    { x: 10, z: -48 },
    { x: -11, z: -56 },
    { x: -15, z: -64.0 },
  ],
  [
    { x: -54, z: -4 },
    { x: -44, z: -6.5 },
    { x: -20, z: -13 },
    { x: 14, z: -18 },
    { x: 46, z: -3 },
    { x: 57, z: 2.5 },
  ],
];

// Frozen pond center and radius (slippery ice surface!)
export const FROZEN_POND = {
  x: -24,
  z: 50,
  rx: 20,
  rz: 14,
};

// Building physical footprints derived from exact cabin positions so colliders match 3D buildings 1:1
export const BUILDING_COLLIDERS: ColliderCircle[] = [
  ...STOPS.map((stop) => {
    const pos = getStopBuildingPosition(stop);
    return {
      x: pos.x,
      z: pos.z,
      radius: 4.8,
      label: stop.name,
    };
  }),
  ...CAT_STATIONS.map((station) => ({
    x: station.x,
    z: station.z,
    radius: 3.4,
    label: station.name,
  })),
];

export function getInitialSpawn(): { x: number; z: number; heading: number } {
  return {
    x: 5,
    z: 19.5,
    heading: Math.atan2(19, 5.5),
  };
}

function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    return wx * wx + wz * wz;
  }
  let t = (wx * vx + wz * vz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = ax + vx * t - px;
  const dz = az + vz * t - pz;
  return dx * dx + dz * dz;
}

export function distanceToRoadRibbon(x: number, z: number): number {
  let minSq = Infinity;

  const n = ROAD_LOOP_POINTS.length;
  for (let i = 0; i < n; i++) {
    const a = ROAD_LOOP_POINTS[i];
    const b = ROAD_LOOP_POINTS[(i + 1) % n];
    const dSq = pointToSegmentDistSq(x, z, a.x, a.z, b.x, b.z);
    if (dSq < minSq) minSq = dSq;
  }

  for (const spur of ROAD_SPUR_PATHS) {
    for (let i = 0; i < spur.length - 1; i++) {
      const a = spur[i];
      const b = spur[i + 1];
      const dSq = pointToSegmentDistSq(x, z, a.x, a.z, b.x, b.z);
      if (dSq < minSq) minSq = dSq;
    }
  }

  return Math.sqrt(minSq);
}

export function distanceToRoad(x: number, z: number): number {
  const ribbonD = distanceToRoadRibbon(x, z);
  let minSq = ribbonD * ribbonD;

  for (const stop of STOPS) {
    const dx = x - stop.x;
    const dz = z - stop.z;
    const d = Math.hypot(dx, dz) - (stop.zoneRadius - 1.0);
    const dSq = d <= 0 ? 0 : d * d;
    if (dSq < minSq) minSq = dSq;
  }

  return Math.sqrt(minSq);
}

export function isOnFrozenPond(x: number, z: number): boolean {
  const nx = (x - FROZEN_POND.x) / FROZEN_POND.rx;
  const nz = (z - FROZEN_POND.z) / FROZEN_POND.rz;
  return nx * nx + nz * nz <= 1.0;
}

export function getSurfaceAt(x: number, z: number): SurfaceType {
  if (isOnFrozenPond(x, z)) return 'ice';
  if (distanceToRoad(x, z) <= ROAD_HALF_WIDTH) return 'road';
  return 'snow';
}

export function groundHeightAt(x: number, z: number): number {
  // Flat basin around frozen pond
  const pondNx = (x - FROZEN_POND.x) / (FROZEN_POND.rx + 8);
  const pondNz = (z - FROZEN_POND.z) / (FROZEN_POND.rz + 8);
  const pondDist = Math.sqrt(pondNx * pondNx + pondNz * pondNz);
  const pondFlatten = Math.min(1, Math.max(0, (pondDist - 0.85) / 0.55));

  // Steep northern mountain climb up to Summit Weather Post (z = -86 -> ~19m climb)
  const northClimb = Math.max(0, (-z - 16) / 72);
  const summitSlope = Math.pow(northClimb, 1.55) * 18.5;

  // Eastern hill crest toward Frosty Hearth Bakery + downhill dip toward Cedar Springs Lodge
  const eastHill = Math.exp(-((x - 42) ** 2 + (z - 22) ** 2) / 580) * 6.2;
  const lodgeDip = -Math.exp(-((x - 54) ** 2 + (z + 24) ** 2) / 520) * 3.8;

  // Western Old Timber Mill downhill gorge & climb-out
  const westGorge = -Math.exp(-((x + 54) ** 2 + (z + 28) ** 2) / 680) * 5.2;

  // Rolling ridge ripples along cross-valley zigzag
  const zigzagUndulation =
    Math.sin(x * 0.055) * Math.cos(z * 0.048) * 2.1 +
    Math.sin((x - z) * 0.032) * 1.1;

  // Outer mountain rim beyond playable radius (capped so the alpine skyline meets the sky cleanly)
  const radial = Math.hypot(x, z);
  const rimExcess = Math.max(0, radial - 104);
  const rimLift = Math.min(18, rimExcess * rimExcess * 0.0155);

  // Keep Pinecrest Depot spawn plaza level & welcoming
  const depotDist = Math.hypot(x, z - 10);
  const depotSmooth = Math.min(1, Math.max(0, (depotDist - 12) / 14));

  const rawHeight =
    (summitSlope + eastHill + lodgeDip + westGorge + zigzagUndulation * depotSmooth) *
      pondFlatten +
    rimLift;
  return Number(rawHeight.toFixed(4));
}

export function groundSlopeAt(x: number, z: number): { nx: number; ny: number; nz: number } {
  const eps = 0.6;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);

  const dx = (hR - hL) / (2 * eps);
  const dz = (hU - hD) / (2 * eps);
  const len = Math.hypot(dx, 1, dz);
  return {
    nx: -dx / len,
    ny: 1 / len,
    nz: -dz / len,
  };
}

export function getStopById(id: string): DeliveryStop | undefined {
  return STOPS.find((s) => s.id === id);
}

export function createNextOrder(
  orderNumber: number,
  playerX: number,
  playerZ: number,
  lastDropoffId: string | null,
  rng: () => number = Math.random,
): DeliveryOrder {
  let pickup: DeliveryStop;
  if (orderNumber === 1) {
    pickup = STOPS.find((s) => s.id === 'bakery') ?? STOPS[1];
  } else {
    const candidates = STOPS.filter((s) => {
      const d = Math.hypot(s.x - playerX, s.z - playerZ);
      return s.id !== lastDropoffId && d > 16;
    });
    const pool = candidates.length > 0 ? candidates : STOPS;
    pickup = pool[Math.floor(rng() * pool.length) % pool.length];
  }

  const dropCandidates = STOPS.filter((s) => s.id !== pickup.id);
  const dropoff =
    orderNumber === 1
      ? STOPS.find((s) => s.id === 'lookout') ?? dropCandidates[0]
      : dropCandidates[Math.floor(rng() * dropCandidates.length) % dropCandidates.length];

  const dist = Math.round(Math.hypot(dropoff.x - pickup.x, dropoff.z - pickup.z));
  const cargoList = pickup.cargoItems;
  const cargoName = cargoList[Math.floor(rng() * cargoList.length) % cargoList.length];
  const reward = Math.round(70 + dist * 1.1);
  const bonusTimeTotal = Math.round(28 + dist * 0.55);

  return {
    id: orderNumber,
    pickupStopId: pickup.id,
    dropoffStopId: dropoff.id,
    cargoName,
    status: 'to_pickup',
    reward,
    bonusTimeRemaining: bonusTimeTotal,
    bonusTimeTotal,
    distanceMeters: dist,
  };
}
