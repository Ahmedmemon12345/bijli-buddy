import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUIDE } from '../src/lib/guide.js';

const kinds = readFileSync(new URL('../src/lib/complaints.js', import.meta.url), 'utf8').match(/KINDS = \[(.*?)\]/)[1];
test('guide ka har jawab kisi maujood qadam par jata hai', () => {
  for (const [key, step] of Object.entries(GUIDE))
    for (const [label, next] of step.options ?? []) assert.ok(GUIDE[next], `${key} > ${label}`);
});
test('har natije mein hidayat aur sahi qisam hai', () => {
  for (const step of Object.values(GUIDE).filter((s) => s.type)) {
    assert.ok(step.steps.length > 0 && ['hal', 'shikayat', 'khatra'].includes(step.type));
    assert.ok(kinds.includes(`'${step.kind}'`), step.kind);
  }
});
test('har qadam start se pohanch mein hai', () => {
  const seen = new Set(); const walk = (k) => { if (seen.has(k)) return; seen.add(k); (GUIDE[k].options ?? []).forEach(([, n]) => walk(n)); };
  walk('start');
  assert.deepEqual(Object.keys(GUIDE).filter((k) => !seen.has(k)), []);
});
