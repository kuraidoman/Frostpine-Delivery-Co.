import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialVehicleState, stepVehiclePhysics } from './physics';
import { BUILDING_COLLIDERS, FROZEN_POND, getInitialSpawn } from './world';

test('vehicle accelerates forward along heading when throttle is applied', () => {
  const spawn = getInitialSpawn();
  let state = createInitialVehicleState(spawn.x, spawn.z, spawn.heading);

  for (let i = 0; i < 40; i++) {
    state = stepVehiclePhysics(
      state,
      { throttle: 1, steer: 0, handbrake: false },
      0.016,
      BUILDING_COLLIDERS,
    );
  }

  assert.ok(state.speed > 5, `expected forward speed > 5, got ${state.speed}`);
  assert.ok(state.fuel < 100, 'expected fuel to decrease while accelerating');
  const distMoved = Math.hypot(state.x - spawn.x, state.z - spawn.z);
  assert.ok(distMoved > 2, `expected truck to move > 2m, got ${distMoved}`);
});

test('steering while moving turns vehicle heading', () => {
  const spawn = getInitialSpawn();
  let state = createInitialVehicleState(spawn.x, spawn.z, 0);

  for (let i = 0; i < 50; i++) {
    state = stepVehiclePhysics(
      state,
      { throttle: 1, steer: 1, handbrake: false },
      0.016,
      BUILDING_COLLIDERS,
    );
  }

  assert.ok(state.heading > 0.25, `expected positive heading turn, got ${state.heading}`);
  assert.ok(state.steerAngle > 0.2, `expected positive front wheel steer angle, got ${state.steerAngle}`);
});

test('handbrake induces drift lateral slip and slows faster than coasting', () => {
  let stateDrift = createInitialVehicleState(0, 18, 0);
  stateDrift.vx = 0;
  stateDrift.vz = 15;
  stateDrift.speed = 15;

  let stateCoast = { ...stateDrift };

  for (let i = 0; i < 20; i++) {
    stateDrift = stepVehiclePhysics(
      stateDrift,
      { throttle: 0.4, steer: 1, handbrake: true },
      0.016,
      BUILDING_COLLIDERS,
    );
    stateCoast = stepVehiclePhysics(
      stateCoast,
      { throttle: 0.4, steer: 1, handbrake: false },
      0.016,
      BUILDING_COLLIDERS,
    );
  }

  const driftRatio = Math.abs(stateDrift.lateralSpeed) / Math.max(0.5, Math.abs(stateDrift.speed));
  const coastRatio = Math.abs(stateCoast.lateralSpeed) / Math.max(0.5, Math.abs(stateCoast.speed));

  assert.ok(
    driftRatio > coastRatio,
    `expected handbrake drift slip ratio (${driftRatio.toFixed(3)}) > normal (${coastRatio.toFixed(3)})`,
  );
  assert.ok(
    stateDrift.speed < stateCoast.speed,
    `expected handbrake speed (${stateDrift.speed}) < coasting (${stateCoast.speed})`,
  );
});

test('frozen pond yields ice surface with lower lateral grip than road', () => {
  let iceState = createInitialVehicleState(FROZEN_POND.x, FROZEN_POND.z, 0);
  iceState.vz = 12;
  iceState.vx = 5;
  iceState = stepVehiclePhysics(iceState, { throttle: 0, steer: 0, handbrake: false }, 0.016, []);
  assert.equal(iceState.surface, 'ice');

  let roadState = createInitialVehicleState(0, 18, 0);
  roadState.vz = 12;
  roadState.vx = 5;
  roadState = stepVehiclePhysics(roadState, { throttle: 0, steer: 0, handbrake: false }, 0.016, []);
  assert.equal(roadState.surface, 'road');

  assert.ok(
    Math.abs(iceState.lateralSpeed) > Math.abs(roadState.lateralSpeed),
    'ice should preserve more lateral slip than cleared road',
  );
});

test('collision with building pushes truck outside collider radius and registers impact', () => {
  const col = BUILDING_COLLIDERS[0];
  let state = createInitialVehicleState(col.x, col.z + col.radius + 0.5, Math.PI);
  state.vz = -10;
  state.speed = 10;

  state = stepVehiclePhysics(
    state,
    { throttle: 1, steer: 0, handbrake: false },
    0.016,
    BUILDING_COLLIDERS,
  );

  const dist = Math.hypot(state.x - col.x, state.z - col.z);
  assert.ok(dist >= col.radius + 1.64, `expected pushed outside radius, dist=${dist}`);
  assert.ok(state.lastImpactStrength > 1, 'expected non-zero impact strength');
});

test('truck pitches nose-up uphill and nose-down downhill along Summit slope', () => {
  // Heading = Math.PI (-Z) climbs uphill up the northern Summit mountain slope
  let uphill = createInitialVehicleState(8, -68, Math.PI);
  for (let i = 0; i < 15; i++) {
    uphill = stepVehiclePhysics(
      uphill,
      { throttle: 0.5, steer: 0, handbrake: false },
      0.03,
      [],
    );
  }
  assert.ok(
    uphill.terrainPitch < -0.1,
    `expected negative terrainPitch (nose up) uphill, got ${uphill.terrainPitch}`,
  );

  // Heading = 0 (+Z) drives downhill from Summit
  let downhill = createInitialVehicleState(8, -68, 0);
  for (let i = 0; i < 15; i++) {
    downhill = stepVehiclePhysics(
      downhill,
      { throttle: 0.3, steer: 0, handbrake: false },
      0.03,
      [],
    );
  }
  assert.ok(
    downhill.terrainPitch > 0.1,
    `expected positive terrainPitch (nose down) downhill, got ${downhill.terrainPitch}`,
  );
});
