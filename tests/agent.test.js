import test from 'node:test';
import assert from 'node:assert/strict';
import { answer, isDanger, nextOutage } from '../supabase/functions/buddy-agent/rules.ts';

const now = new Date('2026-12-26T09:30:00Z'); // Hafta, 2:30 PM Pakistan
const facts = { name: 'Sana', phone: '', team: [{ name: 'Rashid', active: true }, { name: 'Bilal', active: false }],
  area: { name: 'Gulshan', live_status: 'normal', live_note: '', live_eta: null }, outages: [], complaints: [], bills: [] };
const all = [0, 1, 2, 3, 4, 5, 6];
const ask = (q, more = {}) => answer(q, { ...facts, ...more }, now);

test('khatra har cheez se pehle', () => {
  for (const q of ['transformer mein aag lagi hai', 'taar gir gayi hai', 'Bacche ko jhatka laga', 'khamba toot gaya', 'board se dhuan aa raha hai']) {
    assert.ok(isDanger(q.toLowerCase()), q);
    const a = ask(q); assert.match(a.body, /1122/); assert.equal(a.needs_admin, true);
  }
  for (const q of ['bill bohat zyada aaya', 'bijli nahi aa rahi', 'breaker gir gaya']) assert.ok(!isDanger(q), q);
});
test('load-shedding ka waqt', () => {
  const a = ask('bijli nahi aa rahi', { outages: [{ days: all, start_time: '14:00:00', end_time: '15:30:00' }] });
  assert.match(a.body, /load-shedding hai, 3:30 PM tak/);
  const b = ask('light chali gayi', { outages: [{ days: all, start_time: '18:00:00', end_time: '19:00:00' }] });
  assert.match(b.body, /aaj 6:00 PM se 7:00 PM/); assert.equal(b.action, 'shikayat:Bijli nahi aa rahi');
  const night = nextOutage([{ days: [5], start_time: '23:00:00', end_time: '01:00:00' }], new Date('2026-12-25T19:30:00Z'));
  assert.equal(night.now, true);
});
test('shikayat ka status, bill aur na samajh baat', () => {
  assert.match(ask('meri shikayat ka kya hua', { complaints: [{ kind: 'Meter kharab', status: 'assigned', assigned_name: 'Rashid', assigned_phone: '0300', eta: null }] }).body, /Rashid, 0300/);
  assert.match(ask('kitna bill baqi hai', { bills: [{ amount: 1000, late_surcharge: 100, due_date: '2026-12-01', paid_on: null }] }).body, /Rs 1,100/);
  assert.equal(ask('asdf qwer').needs_admin, true);
  assert.equal(ask('admin se baat karni hai').needs_admin, true);
  assert.match(ask('electrician kaun hai').body, /Rashid\./);
  assert.match(ask('voltage kam hai').action, /Voltage/);
});
