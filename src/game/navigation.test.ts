import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoadRoute } from './navigation';
import { STOPS, distanceToRoad, groundHeightAt } from './world';

test('findRoadRoute produces a multi-waypoint lane path from depot to Summit Weather Post', () => {
  const depot = STOPS.find((s) => s.id === 'depot')!;
  const summit = STOPS.find((s) => s.id === 'lookout')!;

  const route = findRoadRoute(depot.x, depot.z, summit.x, summit.z);
  assert.ok(route.length >= 4, `expected multi-node route, got ${route.length}`);
  assert.equal(route[0].x, depot.x);
  assert.equal(route[route.length - 1].x, summit.x);

  // Intermediate road nodes should lie right on the cleared road
  for (let i = 1; i < route.length - 1; i++) {
    const d = distanceToRoad(route[i].x, route[i].z);
    assert.ok(d < 5.0, `route node ${i} should lie on road, dist=${d}`);
  }
});

test('terrain has challenging uphill summit climb and downhill gorge dip', () => {
  const depotY = groundHeightAt(0, 6);
  const summitY = groundHeightAt(8, -86);
  const gorgeY = groundHeightAt(-54, -28);

  assert.ok(summitY > depotY + 12, `expected steep summit uphill (${summitY} vs ${depotY})`);
  assert.ok(gorgeY < depotY - 2, `expected timber gorge downhill (${gorgeY} vs ${depotY})`);
});
