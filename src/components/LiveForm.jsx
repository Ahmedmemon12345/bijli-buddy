import { useState } from 'react';
import { RadioTower } from 'lucide-react';
import { setAreaStatus } from '../lib/complaints.js';
import { TimeField } from './ActForm.jsx';
import { Field, Form, toast } from './ui.jsx';

const OPTIONS = [['normal', 'Bijli mamool par hai'], ['outage', 'Bijli band hai'], ['working', 'Marammat ka kaam jari hai']];
export default function LiveForm({ area, onDone }) {
  const [status, setStatus] = useState(area.live_status);
  const [note, setNote] = useState(area.live_note);
  const [minutes, setMinutes] = useState('');
  async function onSave() {
    await setAreaStatus(area.id, status, status === 'normal' ? '' : note, status !== 'normal' && minutes ? Number(minutes) : null);
    toast(`${area.name} ka haal sab users ko bata diya.`);
    await onDone();
  }
  return (
    <Form onSave={onSave} submit="Area ko batayein" icon={RadioTower}>
      <fieldset className="days"><legend>{area.name} mein abhi</legend><div className="chips">{OPTIONS.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>)}</div></fieldset>
      {status !== 'normal' && <><Field label="Wajah ya tafseel" required maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /><TimeField value={minutes} onChange={setMinutes} /></>}
    </Form>
  );
}
