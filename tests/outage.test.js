import test from 'node:test';
import assert from 'node:assert/strict';
import { daysLabel, fmtTime, parseSchedule, span, toCalendar, upcoming, weekParts } from '../src/lib/outage.js';
import { applianceBill, billAfter, savingTips, slabDrop } from '../src/lib/savings.js';

const o = (days, start_time, end_time, id = 1) => ({ id, days, start_time, end_time });
const all = [0, 1, 2, 3, 4, 5, 6];
const fri = new Date(2026, 11, 25, 10, 30); // Juma

test('agli bandish aur chalti hui bandish', () => {
  const list = upcoming([o(all, '10:00:00', '12:00:00'), o([5], '14:00', '15:30')], fri);
  assert.equal(list[0].start.getHours(), 10);
  assert.ok(list[0].start <= fri);
  assert.equal(list[1].start.getHours(), 14);
});
test('raat 12 ke paar', () => {
  const night = o([5], '23:00', '01:00');
  assert.equal(upcoming([night], new Date(2026, 11, 26, 0, 30))[0].end.getHours(), 1);
  const week = weekParts([night]);
  assert.deepEqual(week[5], [[1380, 1440]]);
  assert.deepEqual(week[6], [[0, 60]]);
});
test('milti hui bandishein ek ho jati hain', () => {
  assert.equal(upcoming([o([5], '14:00', '15:00'), o([5], '15:00', '16:00')], fri, 1).length, 1);
  assert.deepEqual(weekParts([o([1], '01:00', '03:00'), o([1], '02:00', '04:00')])[1], [[60, 240]]);
});
test('import: theek aur ghalat lines', () => {
  const { rows, errors } = parseSchedule('Area,Shehar,Din,Shuru,Khatam\nGulshan,Karachi,rozana,2 PM,15:30\nX,Karachi,peer mangal,11pm,1:00 AM\nY,K,kal,1,2\nZ,K,peer,25:00,2:00\nfoo');
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0].start, rows[0].end, rows[0].days.length], ['14:00', '15:30', 7]);
  assert.deepEqual([rows[1].start, rows[1].end, rows[1].days], ['23:00', '01:00', [1, 2]]);
  assert.equal(errors.length, 3);
});
test('likhai', () => {
  assert.equal(fmtTime('00:05:00'), '12:05 AM');
  assert.equal(fmtTime('12:00'), '12:00 PM');
  assert.equal(daysLabel([0, 1]), 'Peer, Itwar');
  assert.equal(span(95 * 60000), '1 ghante 35 minute');
});
test('calendar file', () => {
  const ics = toCalendar([o([1, 5], '14:00', '15:30', 7)], 30, fri);
  assert.match(ics, /DTSTART:20261225T140000/);
  assert.match(ics, /BYDAY=MO,FR/);
  assert.match(ics, /TRIGGER:-PT30M/);
});

const slabs = [['protected', 100, 10.54, 200], ['protected', 200, 13.01, 300], ['unprotected', 100, 22.44, 275], ['unprotected', 200, 28.91, 300], ['unprotected', 300, 33.1, 350], ['unprotected', 400, 36.46, 400], ['unprotected', null, 47.2, 675]]
  .map(([category, max_units, rate, fixed_per_kw]) => ({ category, max_units, rate, fixed_per_kw }));
const settings = { is_protected: false, sanctioned_load_kw: 2, fca_per_unit: 0, qta_per_unit: 0, surcharge_per_unit: 0, duty_pct: 0, gst_pct: 0, other_charges: 0 };
const A = (id, name, watts, quantity, hours_per_day, days_per_month = 30) => ({ id, name, watts, quantity, hours_per_day, days_per_month });
const home = [A(1, 'Pankha', 80, 4, 14), A(2, 'AC 1.5 ton purana', 1900, 1, 4), A(3, 'Fridge', 150, 1, 10)];

test('bachat: sab se bari pehle, aur mil kar hisaab', () => {
  const tips = savingTips(home, settings, slabs);
  assert.ok(tips.length >= 3);
  for (let i = 1; i < tips.length; i++) assert.ok(tips[i - 1].saving >= tips[i].saving);
  assert.ok(!tips.some((t) => t.name === 'Fridge'));
  const now = applianceBill(home, settings, slabs).total;
  const one = billAfter(home, [tips[0]], settings, slabs).total;
  assert.ok(Math.abs(now - one - tips[0].saving) < 1e-6);
  assert.ok(billAfter(home, tips, settings, slabs).total < one);
  assert.equal(billAfter(home, [], settings, slabs).total, now);
});
test('slab neeche lane ka faida', () => {
  const d = slabDrop(210, settings, slabs);
  assert.equal(d.cut, 10);
  assert.ok(Math.abs(d.saving - (210 * 33.1 + 700 - (200 * 28.91 + 600))) < 1e-6);
  assert.equal(slabDrop(80, settings, slabs), null);
});
