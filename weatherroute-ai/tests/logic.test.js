import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyWind, classifyRain, classifySnow, assessRisk } from '../src/utils/riskCalculator.js';
import { recommendRoute, summarizeRisk } from '../src/utils/routeRanking.js';
import { etaAt } from '../src/utils/timeCalculator.js';

const table = (fn, cases) => cases.forEach(([v, expected]) => assert.equal(fn(v), expected, `value ${v}`));

test('wind thresholds', () => table(classifyWind, [[24.9,'low'],[25,'moderate'],[34,'moderate'],[35,'high'],[44,'high'],[45,'severe'],[54,'severe'],[55,'no_travel']]));
test('rain thresholds', () => table(classifyRain, [[0.09,'low'],[0.1,'moderate'],[0.24,'moderate'],[0.25,'high'],[0.49,'high'],[0.5,'severe'],[1,'severe'],[1.01,'no_travel']]));
test('snow thresholds', () => table(classifySnow, [[0.49,'low'],[0.5,'moderate'],[0.99,'moderate'],[1,'high'],[1.99,'high'],[2,'severe'],[3,'severe'],[3.01,'no_travel']]));

test('load rules', () => {
  const r = (windMph, load) => assessRisk({ windMph }, load).level;
  assert.equal(r(55, 0), 'no_travel');
  assert.equal(r(45, 30000), 'severe');
  assert.equal(r(45, 30001), 'no_travel');
  assert.equal(r(54, 30001), 'no_travel');
  assert.equal(r(35, 40000), 'high');
  assert.equal(r(35, 40001), 'severe');
  assert.equal(r(44, 40001), 'severe');
  assert.equal(r(34, 80000), 'moderate');
});

test('overall risk is the worst factor', () => {
  assert.equal(assessRisk({ windMph: 10, rainInHr: 0.6, snowInHr: 0.6 }, 1000).level, 'severe');
});

const route = (name, severe, high, averageScore, durationMin) => ({ id: name, name, miles: { severe, high }, averageScore, durationMin });
const winner = (...rs) => recommendRoute(rs).routeId;

test('priority 1: fewest severe miles beats everything', () => assert.equal(winner(route('fast', 10, 0, 0.1, 100), route('safe', 5, 300, 3, 900)), 'safe'));
test('priority 2: fewest high miles', () => assert.equal(winner(route('fast', 5, 50, 0.1, 100), route('safe', 5, 20, 3, 900)), 'safe'));
test('priority 3: lowest average risk', () => assert.equal(winner(route('fast', 5, 20, 2, 100), route('safe', 5, 20, 1, 900)), 'safe'));
test('priority 4: shortest time', () => assert.equal(winner(route('slow', 5, 20, 1, 900), route('fast', 5, 20, 1, 100)), 'fast'));

test('risk miles add up to route length', () => {
  const s = summarizeRisk([{ distanceMi: 0, risk: 'low' }, { distanceMi: 50, risk: 'severe' }, { distanceMi: 80, risk: 'low' }], 80);
  assert.equal(Object.values(s.miles).reduce((a, b) => a + b), 80);
});

test('ETA is proportional to distance', () => {
  assert.equal(etaAt('2026-01-01T00:00:00Z', 50, 100, 120).toISOString(), '2026-01-01T01:00:00.000Z');
});
