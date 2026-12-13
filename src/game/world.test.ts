import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_COLLIDERS,
  FROZEN_POND,
  STOPS,
  createNextOrder,
  getInitialSpawn,
  getSurfaceAt,
  groundHeightAt,
} from './world';

test('initial spawn sits on cleared road far from building colliders', () => {
  const spawn = getInitialSpawn();
  assert.equal(getSurfaceAt(spawn.x, spawn.z), 'road');

  for (const col of BUILDING_COLLIDERS) {
    const dist = Math.hypot(spawn.x - col.x, spawn.z - col.z);
    assert.ok(dist > col.radius + 5, `spawn too close to ${col.label} (${dist}m)`);
  }
});

test('all 6 delivery stops sit on or adjacent to road and outside building footprints', () => {
  assert.equal(STOPS.length, 6);
  for (const stop of STOPS) {
    assert.equal(
      getSurfaceAt(stop.x, stop.z),
      'road',
      `stop ${stop.name} should have road/gravel apron access`,
    );
    for (const col of BUILDING_COLLIDERS) {
      const dist = Math.hypot(stop.x - col.x, stop.z - col.z);
      assert.ok(dist > col.radius + 2.5, `stop ${stop.name} overlaps collider ${col.label}`);
    }
  }
});

test('terrain height rises toward outer mountain rim and is flat on frozen pond', () => {
  const centerH = groundHeightAt(0, 6);
  const rimH = groundHeightAt(135, 0);
  assert.ok(rimH > centerH + 10, `expected outer rim (${rimH}) higher than valley (${centerH})`);

  const pondA = groundHeightAt(FROZEN_POND.x, FROZEN_POND.z);
  const pondB = groundHeightAt(FROZEN_POND.x + 5, FROZEN_POND.z - 4);
  assert.ok(Math.abs(pondA - pondB) < 0.05, 'frozen pond should be flat');
});

test('createNextOrder creates distinct pickup and dropoff stops with positive reward', () => {
  const first = createNextOrder(1, 6, 19, null, () => 0.25);
  assert.notEqual(first.pickupStopId, first.dropoffStopId);
  assert.equal(first.status, 'to_pickup');
  assert.ok(first.reward > 40);
  assert.ok(first.bonusTimeTotal > 15);

  const second = createNextOrder(2, 56, -32, first.dropoffStopId, () => 0.7);
  assert.notEqual(second.pickupStopId, second.dropoffStopId);
  assert.notEqual(second.pickupStopId, first.dropoffStopId);
});
