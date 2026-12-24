import { useState } from 'react';
import { readingProblem, todayISO } from '../lib/calc.js';
import { useData } from '../lib/data.jsx';
import { Check, Field, Form, toast } from './ui.jsx';

export default function ReadingForm({ entry, onDone }) {
  const { readings, save } = useData();
  const blank = { reading_date: todayISO(), reading: '', is_new_meter: false, note: '' };
  const [f, setF] = useState(entry ?? blank);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function onSave() {
    const row = { id: f.id, reading_date: f.reading_date, reading: Number(f.reading), is_new_meter: f.is_new_meter, note: f.note.trim() };
    const problem = readingProblem(row, readings, todayISO());
    if (problem) throw { message: problem, plain: true };
    await save('readings', row);
    toast('Reading save ho gayi.');
    if (onDone) onDone();
    else setF(blank);
  }
  return (
    <Form onSave={onSave} submit="Reading save karein">
      <div className="grid2">
        <Field label="Meter reading (units)" type="number" inputMode="decimal" min="0" step="0.1" required value={f.reading} onChange={set('reading')} />
        <Field label="Tareekh" type="date" required max={todayISO()} value={f.reading_date} onChange={set('reading_date')} />
      </div>
      <details className="extra" open={Boolean(f.note || f.is_new_meter) || undefined}>
        <summary>Note ya naya meter</summary>
        <Field label="Note" maxLength={200} value={f.note} onChange={set('note')} />
        <Check label="Meter badal gaya hai, yeh naye meter ki pehli reading hai" checked={f.is_new_meter} onChange={set('is_new_meter')} />
      </details>
    </Form>
  );
}
