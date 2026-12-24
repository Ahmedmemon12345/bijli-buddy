import { useState } from 'react';
import { Check, CircleCheck, Hammer, MessageSquare } from 'lucide-react';
import { isOpen } from '../lib/complaints.js';
import { Dialog, useMore } from './ui.jsx';
import ActForm, { actTitle } from './ActForm.jsx';
import { ComplaintCard } from './Complaint.jsx';

const FILTERS = [['Khuli', isOpen], ['Nayi', (c) => c.status === 'new'], ['Kaam jari', (c) => c.status === 'working'], ['Hal ho gayi', (c) => c.status === 'done'], ['Sab', () => true]];
const ORDER = { new: 0, working: 1, accepted: 2, done: 3, cancelled: 4 };
// Electrician aur admin dono yahin se shikayaton par kaam karte hain.
export default function WorkList({ complaints, reload, showArea }) {
  const [filter, setFilter] = useState(0);
  const [open, setOpen] = useState(null);
  const rows = complaints.filter(FILTERS[filter][1]).sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.id - b.id);
  const [page, more] = useMore(rows, 10);
  const button = (c, action, Icon, label) => <button className="chip" onClick={() => setOpen({ id: c.id, action })}><Icon size={16} aria-hidden />{label}</button>;
  return (
    <>
      <div className="chips">{FILTERS.map(([label, test], i) => <button key={label} className="chip" aria-pressed={filter === i} onClick={() => setFilter(i)}>{label} ({complaints.filter(test).length})</button>)}</div>
      {rows.length === 0 && <p className="empty">Is hisse mein koi shikayat nahi.</p>}
      {page.map((c) => (
        <ComplaintCard key={c.id} complaint={c} forStaff showArea={showArea}>
          {isOpen(c) && <>
            {c.status === 'new' && button(c, 'accept', Check, 'Qabool karein')}
            {c.status !== 'working' && button(c, 'start', Hammer, 'Kaam shuru')}
            {button(c, 'note', MessageSquare, 'Jawab dein')}
            {button(c, 'done', CircleCheck, 'Hal ho gayi')}
          </>}
        </ComplaintCard>))}
      {more}
      {open && <Dialog title={actTitle(open.action)} onClose={() => setOpen(null)}><ActForm {...open} onDone={async () => { setOpen(null); await reload(); }} /></Dialog>}
    </>
  );
}
