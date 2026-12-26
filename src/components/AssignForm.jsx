import { useState } from 'react';
import { Send, Siren } from 'lucide-react';
import { assign, isOpen } from '../lib/complaints.js';
import { Area, Form, toast } from './ui.jsx';

// Us area ke bande pehle, phir jis ke paas kam kaam ho. Chutti wale nahi aate.
export function candidates(complaint, team) {
  return team.filter((t) => t.active && t.id !== complaint.assigned_staff)
    .sort((a, b) => (b.area_id === complaint.area_id) - (a.area_id === complaint.area_id) || a.open - b.open);
}
export const teamOf = (staff, users, complaints, areas) => staff.map((s) => {
  const u = s.user_id ? users.find((x) => x.user_id === s.user_id) : null;
  return { ...s, email: u?.email ?? '',
    area: areas.find((a) => a.id === s.area_id)?.name ?? '', open: complaints.filter((c) => c.assigned_staff === s.id && isOpen(c)).length };
});

export default function AssignForm({ complaint, team, onDone }) {
  const list = candidates(complaint, team);
  const [who, setWho] = useState(list[0]?.id ?? '');
  const [urgent, setUrgent] = useState(complaint.priority === 'urgent');
  const [note, setNote] = useState('');
  if (!list.length) return <p className="lead">Koi electrician duty par nahi. Pehle Team page par is area ka electrician lagayein.</p>;
  async function onSave() {
    await assign(complaint.id, who, note, urgent ? 'urgent' : 'normal');
    toast(`Kaam ${list.find((t) => t.id === who).name} ko bhej diya.`);
    await onDone();
  }
  return (
    <Form onSave={onSave} submit="Kaam bhejein" icon={Send}>
      <p className="lead"><b>{complaint.kind}</b>, {complaint.area_name}{complaint.address && `. ${complaint.address}`}</p>
      <fieldset className="people"><legend>Kis ko bhejein</legend>
        {list.map((t) => (
          <label key={t.id}><input type="radio" name="who" checked={who === t.id} onChange={() => setWho(t.id)} />
            <span><b>{t.name}</b><small>{t.area_id === complaint.area_id ? 'Isi area ka' : t.area}, {t.open ? `${t.open} kaam hath mein` : 'farigh hai'}</small></span></label>))}
      </fieldset>
      <label className="check"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /><span><Siren size={17} aria-hidden /> Zaroori kaam, sab se pehle</span></label>
      <Area label="Hidayat (user ko bhi nazar aayegi)" rows={2} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} />
    </Form>
  );
}
