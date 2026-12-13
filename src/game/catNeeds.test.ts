import test from 'node:test';
import assert from 'node:assert/strict';
import { getCatSpeedMultiplier, stepCatNeeds } from './catNeeds';
import type { CatDriverState } from './types';
import { CAT_STATIONS } from './world';

function makeCat(overrides: Partial<CatDriverState> = {}): CatDriverState {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    heading: 0,
    walkCycle: 0,
    grounded: true,
    carryingCrateIndex: null,
    hunger: 80,
    thirst: 80,
    energy: 80,
    isSleeping: false,
    activeCareAction: null,
    ...overrides,
  };
}

test('hunger, thirst, and sleep energy deplete faster on foot than inside the truck cab', () => {
  const start = makeCat();
  const footRes = stepCatNeeds(start, 'cat', 10, CAT_STATIONS);
  const truckRes = stepCatNeeds(start, 'truck', 10, CAT_STATIONS);

  assert.ok(footRes.cat.hunger < start.hunger);
  assert.ok(footRes.cat.thirst < start.thirst);
  assert.ok(footRes.cat.energy < start.energy);
  assert.ok(footRes.cat.hunger < truckRes.cat.hunger);
  assert.ok(footRes.cat.thirst < truckRes.cat.thirst);
  assert.ok(footRes.cat.energy < truckRes.cat.energy);
  assert.equal(footRes.cat.activeCareAction, null);
});

test('cat restores hunger, thirst, and sleep energy at Cat Rest Den spots', () => {
  const den = CAT_STATIONS[0];

  const eating = stepCatNeeds(
    makeCat({ x: den.eatSpot.x, z: den.eatSpot.z, hunger: 30 }),
    'cat',
    1.0,
    CAT_STATIONS,
  );
  assert.equal(eating.cat.activeCareAction, 'eat');
  assert.equal(eating.cat.isSleeping, false);
  assert.ok(eating.cat.hunger > 70);

  const drinking = stepCatNeeds(
    makeCat({ x: den.drinkSpot.x, z: den.drinkSpot.z, thirst: 25 }),
    'cat',
    1.0,
    CAT_STATIONS,
  );
  assert.equal(drinking.cat.activeCareAction, 'drink');
  assert.ok(drinking.cat.thirst > 70);

  const sleeping = stepCatNeeds(
    makeCat({ x: den.sleepSpot.x, z: den.sleepSpot.z, energy: 40 }),
    'cat',
    1.0,
    CAT_STATIONS,
  );
  assert.equal(sleeping.cat.activeCareAction, 'sleep');
  assert.equal(sleeping.cat.isSleeping, true);
  assert.ok(sleeping.cat.energy > 75);
});

test('cat walk speed slows down gracefully when vitals drop below 25%', () => {
  assert.equal(getCatSpeedMultiplier(makeCat({ hunger: 80, thirst: 60, energy: 50 })), 1.0);
  const tiredMult = getCatSpeedMultiplier(makeCat({ hunger: 80, thirst: 10, energy: 80 }));
  assert.ok(tiredMult < 1.0 && tiredMult >= 0.65);
  assert.equal(getCatSpeedMultiplier(makeCat({ hunger: 0, thirst: 50, energy: 50 })), 0.65);
});
