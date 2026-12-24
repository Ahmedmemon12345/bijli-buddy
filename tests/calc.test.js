import test from 'node:test';
import assert from 'node:assert/strict';
import { billState, calcBill, canDeleteBill, dueOf, payable, cycleFor, forecast, nextSlab, readingProblem, withUnits } from '../src/lib/calc.js';

const slabs = [
  ['protected', 100, 10.54, 200], ['protected', 200, 13.01, 300],
  ['unprotected', 100, 22.44, 275], ['unprotected', 200, 28.91, 300],
  ['unprotected', 300, 33.1, 350], ['unprotected', 400, 36.46, 400],
  ['unprotected', 500, 38.95, 500], ['unprotected', 600, 40.22, 675],
  ['unprotected', 700, 41.85, 675], ['unprotected', null, 47.2, 675],
].map(([category, max_units, rate, fixed_per_kw]) => ({ category, max_units, rate, fixed_per_kw }));
const settings = {
  is_protected: false, sanctioned_load_kw: 2, fca_per_unit: 2.86, qta_per_unit: 1.1948,
  surcharge_per_unit: 3.23, duty_pct: 0, gst_pct: 18, other_charges: 0,
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} != ${b}`);
const R = (reading_date, reading, extra = {}) => ({ id: reading_date, reading_date, reading, ...extra });

test('300 units unprotected, 2 kW', () => near(calcBill(300, settings, slabs).total, 15122.22));
test('protected 150 units ki energy', () =>
  near(calcBill(150, { ...settings, is_protected: true }, slabs).energy, 1704.5));
test('protected 201 par unprotected ho jata hai', () => {
  const b = calcBill(201, { ...settings, is_protected: true }, slabs);
  assert.equal(b.isProtected, false);
  near(b.energy, 201 * 33.1);
});
test('0 aur 5000 units par bhi chalta hai', () => {
  near(calcBill(0, settings, slabs).total, 550 * 1.18);
  near(calcBill(5000, settings, slabs).energy, 236000);
  assert.equal(nextSlab(5000, settings, slabs), null);
});
test('agla slab', () => {
  const n = nextSlab(290, settings, slabs);
  assert.equal(n.left, 10);
  assert.ok(n.jump > 1000);
});
test('cycle saal ke aar paar', () => {
  assert.deepEqual(cycleFor('2027-01-03', 10), { start: '2026-12-10', end: '2027-01-10', days: 31 });
  assert.equal(cycleFor('2026-12-10', 10).start, '2026-12-10');
});
test('forecast: cycle ke andar interpolation', () => {
  const f = forecast([R('2026-12-01', 1000), R('2026-12-11', 1100), R('2026-12-21', 1200)], '2026-12-24', 6);
  near(f.used, 150);
  assert.equal(f.projected, 310);
});
test('forecast: cycle ke beech shuru', () => {
  const f = forecast([R('2026-12-10', 0), R('2026-12-20', 100)], '2026-12-24', 1);
  assert.equal(f.projected, 310);
});
test('forecast: purani readings', () => {
  const f = forecast([R('2026-10-01', 0), R('2026-10-11', 50)], '2026-12-24', 1);
  assert.equal(f.stale, true);
  assert.equal(f.projected, 155);
});
test('meter badalna', () => {
  const rows = withUnits([R('2026-12-01', 9000), R('2026-12-05', 0, { is_new_meter: true }), R('2026-12-10', 40)]);
  assert.equal(rows.at(-1).cum, 40);
  assert.equal(rows[1].units, null);
});
test('reading ki janch', () => {
  const list = [R('2026-12-01', 100), R('2026-12-10', 200)];
  const t = '2026-12-24';
  assert.match(readingProblem({ reading_date: '2026-12-12', reading: 150 }, list, t), /kam hai/);
  assert.match(readingProblem({ reading_date: '2026-12-05', reading: 250 }, list, t), /zyada/);
  assert.match(readingProblem({ reading_date: '2026-12-10', reading: 210 }, list, t), /pehle se/);
  assert.equal(readingProblem({ reading_date: '2026-12-12', reading: 0, is_new_meter: true }, list, t), null);
});
test('bill ki haalat aur surcharge', () => {
  const b = { bill_month: '2026-08-01', due_date: null, amount: 100, late_surcharge: 10, paid_on: null, cleared_at: null, created_at: '2026-01-01T00:00:00Z' };
  assert.equal(dueOf(b), '2026-08-31');
  assert.equal(billState(b, '2026-08-31'), 'due');
  assert.equal(payable(b, '2026-08-31'), 100);
  assert.equal(billState(b, '2026-09-01'), 'late');
  assert.equal(payable(b, '2026-09-01'), 110);
  assert.equal(payable({ ...b, paid_on: '2026-08-20' }, '2026-12-01'), 100);
  assert.equal(billState({ ...b, paid_on: '2026-08-20' }, '2026-12-01'), 'verify');
  assert.equal(billState({ ...b, paid_on: '2026-08-20', cleared_at: 'x' }, '2026-12-01'), 'clear');
  assert.equal(canDeleteBill(b), false);
  assert.equal(canDeleteBill({ ...b, cleared_at: 'x' }), true);
});
