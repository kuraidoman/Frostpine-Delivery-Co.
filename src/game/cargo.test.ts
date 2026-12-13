import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLEN_CRATE_TTL_SECONDS,
  createCargoStack,
  recoverFallenCrate,
  stepCargoStackPhysics,
  stepFallenCratesPhysics,
} from './cargo';
import { createInitialVehicleState, stepVehiclePhysics } from './physics';
import { getSurfaceAt, groundHeightAt, groundSlopeAt } from './world';

test('createCargoStack builds a tall 7-crate slippery tower with decreasing upper friction', () => {
  const stack = createCargoStack(7);
  assert.equal(stack.totalCount, 7);
  assert.equal(stack.intactCount, 7);
  assert.ok(stack.crates[6].slipFriction < stack.crates[0].slipFriction);
});

test('normal acceleration and mild cornering keep tall stack intact without false drops', () => {
  let stack = createCargoStack(7);
  let vehicle = createInitialVehicleState(0, 18, 0);

  // Normal full throttle acceleration along road for 2 seconds, then mild curve
  for (let i = 0; i < 90; i++) {
    const prev = vehicle;
    const input =
      i < 60
        ? { throttle: 1, steer: 0, handbrake: false }
        : { throttle: 0.5, steer: 0.3, handbrake: false };
    vehicle = stepVehiclePhysics(vehicle, input, 0.03, []);
    stack = stepCargoStackPhysics(stack, prev, vehicle, 0.03, 1).stack;
  }

  assert.equal(stack.intactCount, 7, 'normal driving should keep all 7 crates intact');
});

test('sharp high-G swerve slides slippery upper crates and spawns fallen world crates', () => {
  let stack = createCargoStack(7);
  const prev = createInitialVehicleState(0, 18, 0);
  const next = {
    ...prev,
    vx: 15, // hard lateral drift jolt
    bodyRoll: 0.12,
  };

  let droppedTotal = 0;
  let fallenList = [] as ReturnType<typeof stepCargoStackPhysics>['spawnedFallen'];
  for (let i = 0; i < 35; i++) {
    const res = stepCargoStackPhysics(stack, prev, next, 0.03, 1);
    stack = res.stack;
    droppedTotal += stack.justDroppedCount;
    fallenList = fallenList.concat(res.spawnedFallen);
  }

  assert.ok(stack.intactCount < 7, `expected slippery crates to fall, intact=${stack.intactCount}`);
  assert.ok(droppedTotal > 0, 'expected dropped count > 0');
  assert.equal(fallenList.length, droppedTotal);
  assert.equal(fallenList[0].ttlRemaining, FALLEN_CRATE_TTL_SECONDS);
});

test('fallen crates tumble under gravity, settle on ground, and despawn after 30-60s TTL', () => {
  let stack = createCargoStack(7);
  const prev = createInitialVehicleState(0, -40, 0); // on northern slope
  const next = { ...prev, vx: 16, bodyRoll: 0.13 };

  let fallen = [] as ReturnType<typeof stepFallenCratesPhysics>;
  for (let i = 0; i < 35; i++) {
    const res = stepCargoStackPhysics(stack, prev, next, 0.03, 2);
    stack = res.stack;
    fallen = stepFallenCratesPhysics(
      fallen,
      res.spawnedFallen,
      0.03,
      groundHeightAt,
      groundSlopeAt,
      getSurfaceAt,
    );
  }

  assert.ok(fallen.length > 0, 'expected spawned fallen crates in world');
  const startY = fallen[0].y;

  // Step 2 seconds for falling, bouncing, and slope settling
  for (let i = 0; i < 67; i++) {
    fallen = stepFallenCratesPhysics(
      fallen,
      [],
      0.03,
      groundHeightAt,
      groundSlopeAt,
      getSurfaceAt,
    );
  }
  assert.ok(fallen.length > 0, 'fallen crates should remain in world right after settling');
  assert.ok(fallen[0].y <= startY + 2, 'crate should fall toward terrain');

  // Advance past 45s despawn window
  for (let i = 0; i < 1500; i++) {
    fallen = stepFallenCratesPhysics(
      fallen,
      [],
      0.03,
      groundHeightAt,
      groundSlopeAt,
      getSurfaceAt,
    );
  }
  assert.equal(fallen.length, 0, 'fallen crates should despawn cleanly after TTL expires');
});

test('recoverFallenCrate restores a fallen crate back onto the stack', () => {
  let stack = createCargoStack(7);
  const prev = createInitialVehicleState(0, 18, 0);
  const next = { ...prev, vx: 18, bodyRoll: 0.14 };

  for (let i = 0; i < 35; i++) {
    stack = stepCargoStackPhysics(stack, prev, next, 0.03, 3).stack;
  }
  const fallen = stack.crates.find((c) => c.fallen);
  assert.ok(fallen, 'expected at least one crate to fall');

  const beforeIntact = stack.intactCount;
  const restored = recoverFallenCrate(stack, fallen.index);
  assert.equal(restored.intactCount, beforeIntact + 1);
  assert.equal(restored.crates[fallen.index].fallen, false);
});
