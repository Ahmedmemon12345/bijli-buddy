import { useState } from 'react';
import { Check, CircleCheck, Hammer, MessageSquare, Undo2 } from 'lucide-react';
import { isOpen, isUrgent } from '../lib/complaints.js';
import { Dialog, useMore } from './ui.jsx';
import ActForm, { actTitle } from './ActForm.jsx';
import { ComplaintCard } from './Complaint.jsx';

const FILTERS = [['Khuli', isOpen], ['Naya kaam', (c) => c.status === 'assigned'], ['Jari', (c) => ['accepted', 'working'].includes(c.status)], ['Hal ho gayi', (c) => c.status === 'done'], ['Sab', () => true]];
const ORDER = { assigned: 0, working: 1, accepted: 2, done: 3, cancelled: 4 };
// Electrician ka kaam: zaroori sab se oopar, phir naya kaam.
export default function WorkList({ complaints, reload }) {
  const [filter, setFilter] = useState(0);
  const [open, setOpen] = useState(null);
  const rows = complaints.filter(FILTERS[filter][1])
    .sort((a, b) => isUrgent(b) - isUrgent(a) || ORDER[a.status] - ORDER[b.status] || a.id - b.id);
  const [page, more] = useMore(rows, 10);
  const button = (c, action, Icon, label, main) => <button className={main ? 'chip main' : 'chip'} onClick={() => setOpen({ id: c.id, action })}><Icon size={16} aria-hidden />{label}</button>;
  return (
    <>
      <div className="chips">{FILTERS.map(([label, test], i) => <button key={label} className="chip" aria-pressed={filter === i} onClick={() => setFilter(i)}>{label} ({complaints.filter(test).length})</button>)}</div>
      {rows.length === 0 && <p className="empty">Is hisse mein koi kaam nahi.</p>}
      {page.map((c) => (
        <ComplaintCard key={c.id} complaint={c} forStaff showArea>
          {isOpen(c) && <>
            {c.status === 'assigned' && button(c, 'accept', Check, 'Qabool karein', true)}
            {c.status === 'accepted' && button(c, 'start', Hammer, 'Kaam shuru', true)}
            {button(c, 'note', MessageSquare, 'Jawab dein')}
            {c.status === 'working' && button(c, 'done', CircleCheck, 'Hal ho gayi', true)}
            {['assigned', 'accepted'].includes(c.status) && button(c, 'decline', Undo2, 'Wapas karein')}
          </>}
        </ComplaintCard>))}
      {more}
      {open && <Dialog title={actTitle(open.action)} onClose={() => setOpen(null)}><ActForm {...open} onDone={async () => { setOpen(null); await reload(); }} /></Dialog>}
    </>
  );
}
