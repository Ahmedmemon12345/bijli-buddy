import { useEffect, useState } from 'react';
import { CircleCheck, Hammer, MessageCircle, MessageSquare, Check, Send, UserCheck, Zap } from 'lucide-react';
import { assignAll, complaintNo, isOpen, isUrgent, staffLink, useLive } from '../../lib/complaints.js';
import { fetchDesk } from '../../lib/desk.js';
import { whatsapp } from '../../lib/chat.js';
import { errText } from '../../lib/format.js';
import { span } from '../../lib/outage.js';
import { Dialog, toast } from '../../components/ui.jsx';
import ActForm, { actTitle } from '../../components/ActForm.jsx';
import AssignForm from '../../components/AssignForm.jsx';
import { ComplaintCard, Stars, Urgent } from '../../components/Complaint.jsx';
import { Waiting, useLoad } from './parts.jsx';

const COLUMNS = [
  ['Bhejna baqi', (c) => c.status === 'new', 'Koi shikayat bhejna baqi nahi.'],
  ['Bhej di', (c) => ['assigned', 'accepted'].includes(c.status), 'Kisi ke raaste mein koi kaam nahi.'],
  ['Kaam jari', (c) => c.status === 'working', 'Abhi kahin kaam nahi chal raha.'],
  ['Hal ho gayi', (c) => c.status === 'done', 'Abhi koi hal nahi hui.'],
];

function Ticket({ c, onOpen }) {
  return (
    <li><button className={`ticket${isUrgent(c) ? ' urgent' : ''}`} onClick={onOpen}>
      <span className="ticket-top"><b>{c.kind}</b><Urgent complaint={c} /></span>
      <span>{c.area_name}</span>
      <small>{c.name || 'User'}, {complaintNo(c.id)}, {isOpen(c) ? `${span(Date.now() - Date.parse(c.created_at))} se` : `${span(Date.parse(c.done_at) - Date.parse(c.created_at))} mein hal`}</small>
      {c.assigned_name && <small className="by"><UserCheck size={15} aria-hidden />{c.assigned_name}</small>}
      {c.rating && <Stars value={c.rating} />}
    </button></li>
  );
}

// Bhejne ka button aur us ka natija, control room mein bhi yahi istemal hota hai.
export function AssignAll({ complaints, reload, onError }) {
  const [busy, setBusy] = useState(false);
  const fresh = complaints.filter((c) => c.status === 'new').length;
  if (!fresh) return null;
  async function send() {
    setBusy(true);
    try {
      onError('');
      const n = await assignAll();
      toast(n === fresh ? `${n} shikayatein apne apne area ke bande ko bhej di.` : `${n} bhej di.`);
      if (n < fresh) onError(`${fresh - n} shikayat ke area mein koi electrician duty par nahi. Team page par banda lagayein, ya kholkar kisi aur ko bhejein.`);
      await reload();
    } catch (e) { onError(errText(e)); } finally { setBusy(false); }
  }
  return <button className="btn" disabled={busy} onClick={send}><Zap size={19} aria-hidden />Sab ko area ke hisaab se bhejein ({fresh})</button>;
}

// Ek shikayat ka khula panel: poori tafseel, bhejna, jawab, band karna.
export function ComplaintDialog({ complaint: c, team, reload, onClose, assignFirst }) {
  const [mode, setMode] = useState(assignFirst ? 'assign' : '');
  const done = async () => { setMode(''); await reload(); if (assignFirst) onClose(); };
  const [link, setLink] = useState('');
  useEffect(() => { if (c.assigned_staff) staffLink(c.assigned_staff).then(setLink, () => {}); }, [c.assigned_staff]);
  const wa = c.assigned_staff && whatsapp(c.assigned_phone, `Bijli Buddy ka kaam ${complaintNo(c.id)}\n${c.kind}, ${c.area_name}\n${c.detail}\nUser: ${c.name}, ${c.phone}\nPata: ${c.address}${link && `\n\nStatus yahan likhein: ${link}`}`);
  const title = mode === 'assign' ? 'Kaam bhejein' : mode ? actTitle(mode) : complaintNo(c.id);
  return (
    <Dialog title={title} onClose={onClose}>
      {mode === 'assign' ? <AssignForm complaint={c} team={team} onDone={done} />
        : mode ? <ActForm id={c.id} action={mode} onDone={done} />
          : (
            <ComplaintCard complaint={c} forStaff showArea showMan>
              {isOpen(c) && <>
                <button className="chip main" onClick={() => setMode('assign')}><Send size={16} aria-hidden />{c.assigned_staff ? 'Kisi aur ko dein' : 'Kaam bhejein'}</button>
                {wa && <a className="chip" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden />{c.assigned_name} ko WhatsApp</a>}
                {c.status === 'assigned' && <button className="chip" onClick={() => setMode('accept')}><Check size={16} aria-hidden />Qabool likhein</button>}
                {c.status === 'accepted' && <button className="chip" onClick={() => setMode('start')}><Hammer size={16} aria-hidden />Kaam shuru likhein</button>}
                <button className="chip" onClick={() => setMode('note')}><MessageSquare size={16} aria-hidden />Jawab dein</button>
                <button className="chip" onClick={() => setMode('done')}><CircleCheck size={16} aria-hidden />Hal ho gayi</button>
              </>}
            </ComplaintCard>)}
      {mode && !assignFirst && <button className="link back" onClick={() => setMode('')}>Wapas shikayat par</button>}
    </Dialog>
  );
}

export default function AdminComplaints() {
  const { data, error, reload } = useLoad(fetchDesk, 'desk');
  useLive(reload);
  const [area, setArea] = useState('');
  const [openId, setOpenId] = useState(null);
  const [problem, setProblem] = useState('');
  if (!data) return <><h1>Shikayatein</h1><Waiting error={error} /></>;
  const rows = data.complaints.filter((c) => !area || c.area_name === area);
  const names = [...new Set(data.complaints.map((c) => c.area_name))].sort();
  const open = data.complaints.find((c) => c.id === openId);
  return (
    <>
      <div className="head"><div><h1>Shikayatein</h1><p className="sub">Shikayat khol kar us area ke bande ko bhejein. Status khud badalta rahega.</p></div>
        <AssignAll complaints={data.complaints} reload={reload} onError={setProblem} /></div>
      {problem && <p className="banner bad" role="alert">{problem}</p>}
      {names.length > 1 && <div className="chips"><button className="chip" aria-pressed={!area} onClick={() => setArea('')}>Sab areas</button>{names.map((n) => <button key={n} className="chip" aria-pressed={area === n} onClick={() => setArea(n)}>{n}</button>)}</div>}
      <div className="board">{COLUMNS.map(([title, test, none]) => {
        const list = rows.filter(test).sort((a, b) => isUrgent(b) - isUrgent(a) || (title === 'Hal ho gayi' ? b.id - a.id : a.id - b.id));
        return (
          <section key={title}><h2>{title}<span>{list.length}</span></h2>
            {list.length ? <ul>{list.slice(0, 30).map((c) => <Ticket key={c.id} c={c} onOpen={() => setOpenId(c.id)} />)}</ul> : <p>{none}</p>}</section>);
      })}</div>
      {open && <ComplaintDialog complaint={open} team={data.team} reload={reload} onClose={() => setOpenId(null)} />}
    </>
  );
}
