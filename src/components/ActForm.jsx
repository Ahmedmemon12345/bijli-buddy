import { useState } from 'react';
import { act } from '../lib/complaints.js';
import { Area, Form, toast } from './ui.jsx';

export const TIMES = [[30, '30 minute'], [60, '1 ghanta'], [120, '2 ghante'], [240, '4 ghante'], [1440, '1 din'], [2880, '2 din']];
export function TimeField({ value, onChange }) {
  return (
    <label className="field select"><span>Kitni der mein hal hoga</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}><option value="">Abhi nahi bata sakte</option>{TIMES.map(([m, l]) => <option key={m} value={m}>{l}</option>)}</select></label>
  );
}
const COPY = {
  accept: ['Kaam qabool karein', 'User ko jawab', 'Kaam qabool ho gaya.', true],
  decline: ['Admin ko wapas karein', 'Wajah', 'Kaam admin ko wapas bhej diya.', false],
  start: ['Kaam shuru karein', 'User ko jawab', 'Kaam shuru likh diya.', true],
  note: ['Jawab bhejein', 'Jawab', 'Jawab bhej diya.', true],
  done: ['Hal ho gayi likhein', 'Masla kaise hal hua', 'Shikayat hal ho gayi.', false],
  reopen: ['Dobara kholein', 'Masla abhi kya hai', 'Shikayat dobara khol di.', false],
};
export default function ActForm({ id, action, onDone, run = act }) {
  const [submit, label, done, time] = COPY[action];
  const [note, setNote] = useState('');
  const [minutes, setMinutes] = useState('');
  async function onSave() {
    await run(id, action, note, minutes ? Number(minutes) : null);
    toast(done);
    await onDone();
  }
  return (
    <Form onSave={onSave} submit={submit}>
      <Area label={label} rows={3} maxLength={500} required={['done', 'note', 'reopen', 'decline'].includes(action)} value={note} onChange={(e) => setNote(e.target.value)} />
      {time && <TimeField value={minutes} onChange={setMinutes} />}
    </Form>
  );
}
export const actTitle = (action) => COPY[action][0];
