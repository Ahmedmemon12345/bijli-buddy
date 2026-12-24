import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareWarning, RotateCcw, Send, Settings as Gear, X } from 'lucide-react';
import { useData } from '../lib/data.jsx';
import { KINDS, act } from '../lib/complaints.js';
import { errText } from '../lib/format.js';
import { Area, Dialog, Empty, Form, toast } from '../components/ui.jsx';
import ActForm from '../components/ActForm.jsx';
import { AreaLive, ComplaintCard } from '../components/Complaint.jsx';

function NewComplaint({ area, onDone }) {
  const { save, settings } = useData();
  const [kind, setKind] = useState(KINDS[0]);
  const [detail, setDetail] = useState('');
  const missing = !settings.phone || !settings.address;
  return (
    <Form onSave={async () => { await save('complaints', { area_id: area.id, kind, detail: detail.trim() }); toast('Shikayat electrician ko bhej di.'); onDone(); }} submit="Shikayat bhejein" icon={Send}>
      <p className="lead">Yeh shikayat <b>{area.name}</b> ke electrician ko jayegi. Use aapka naam, phone aur pata nazar aayega.</p>
      {missing && <p className="msg bad">Settings mein phone aur pata likha nahi. <Link to="/settings">Pehle likh lein</Link>, warna electrician aap tak nahi pohanch sakega.</p>}
      <label className="field select"><span>Masla kya hai</span><select value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
      <Area label="Tafseel (marzi se)" rows={3} maxLength={500} value={detail} onChange={(e) => setDetail(e.target.value)} />
      <p className="fine">Taar giri ho ya aag lagi ho to door rahein aur foran apni bijli company ya 1122 ko call karein. App ka intezar na karein.</p>
    </Form>
  );
}

export default function Complaints() {
  const { complaints, areas, settings, reload } = useData();
  const [open, setOpen] = useState(null);
  const [error, setError] = useState('');
  const area = areas.find((a) => a.id === settings.area_id);
  const close = () => setOpen(null);
  async function cancel(c) {
    try { setError(''); await act(c.id, 'cancel'); toast('Shikayat wapas le li.'); await reload(); } catch (e) { setError(errText(e)); }
  }
  return (
    <>
      <div className="head"><h1>Shikayat</h1>{area && <button className="btn" onClick={() => setOpen({ kind: 'new' })}><MessageSquareWarning size={19} aria-hidden />Nayi shikayat</button>}</div>
      {area ? <AreaLive area={area} /> : <Empty icon={Gear} action={<Link className="btn" to="/load-shedding">Area chunein</Link>}>Shikayat aapke area ke electrician ko jati hai, is liye pehle apna area chunein.</Empty>}
      {error && <p className="msg bad" role="alert">{error}</p>}
      {complaints.length === 0 ? area && <p className="empty">Koi shikayat nahi. Bijli ka masla ho to oopar &quot;Nayi shikayat&quot; dabayein. Electrician ka jawab aur status yahin live nazar aayega.</p>
        : complaints.map((c) => (
          <ComplaintCard key={c.id} complaint={c}>
            {['new', 'accepted'].includes(c.status) && <button className="chip" onClick={() => cancel(c)}><X size={16} aria-hidden />Wapas lein</button>}
            {c.status === 'done' && Date.now() - Date.parse(c.done_at) < 7 * 864e5 && <button className="chip" onClick={() => setOpen({ kind: 'reopen', id: c.id })}><RotateCcw size={16} aria-hidden />Masla abhi bhi hai</button>}
          </ComplaintCard>))}
      {open?.kind === 'new' && <Dialog title="Nayi shikayat" onClose={close}><NewComplaint area={area} onDone={close} /></Dialog>}
      {open?.kind === 'reopen' && <Dialog title="Shikayat dobara kholein" onClose={close}><ActForm id={open.id} action="reopen" onDone={async () => { close(); await reload(); }} /></Dialog>}
    </>
  );
}
