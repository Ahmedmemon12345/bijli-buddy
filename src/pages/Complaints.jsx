import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LifeBuoy, MessageSquareWarning, RotateCcw, Send, Settings as Gear, Star, X } from 'lucide-react';
import { useData } from '../lib/data.jsx';
import { KINDS, act, rate } from '../lib/complaints.js';
import { errText } from '../lib/format.js';
import { Area, Dialog, Empty, Form, toast } from '../components/ui.jsx';
import ActForm from '../components/ActForm.jsx';
import { AreaLive, ComplaintCard } from '../components/Complaint.jsx';

function NewComplaint({ area, start, onDone }) {
  const { save, settings } = useData();
  const [kind, setKind] = useState(start?.kind ?? KINDS[0]);
  const [detail, setDetail] = useState('');
  const missing = !settings.phone || !settings.address;
  return (
    <Form onSave={async () => { await save('complaints', { area_id: area.id, kind, detail: detail.trim(), checks: start?.checks ?? '' }); toast('Shikayat admin ko mil gayi.'); onDone(); }} submit="Shikayat bhejein" icon={Send}>
      <p className="lead">Admin yeh shikayat dekh kar <b>{area.name}</b> ke electrician ko bhejega. Electrician ko aapka naam, phone aur pata nazar aayega.</p>
      {missing && <p className="msg bad">Settings mein phone aur pata likha nahi. <Link to="/settings">Pehle likh lein</Link>, warna electrician aap tak nahi pohanch sakega.</p>}
      <label className="field select"><span>Masla kya hai</span><select value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
      <Area label="Tafseel (marzi se)" rows={3} maxLength={500} value={detail} onChange={(e) => setDetail(e.target.value)} />
      {start?.checks && <p className="fine">Aapne guide mein jo jawab diye, woh bhi sath jayenge.</p>}
      <p className="fine">Taar giri ho ya aag lagi ho to door rahein aur foran 118 (bijli company) ya 1122 ko call karein. App ka intezar na karein.</p>
    </Form>
  );
}

function RateForm({ id, onDone }) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  async function onSave() {
    if (!stars) throw { plain: true, message: 'Pehle sitare chunein.' };
    await rate(id, stars, text);
    toast('Shukriya, aapki raaye mil gayi.');
    await onDone();
  }
  return (
    <Form onSave={onSave} submit="Raaye bhejein" icon={Star}>
      <fieldset className="rate"><legend>Kaam kaisa hua</legend>{[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={`${n} sitare`} aria-pressed={stars === n} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)}><Star size={32} fill={n <= stars ? 'currentColor' : 'none'} aria-hidden /></button>))}</fieldset>
      <Area label="Kuch kehna chahein (marzi se)" rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
    </Form>
  );
}

export default function Complaints() {
  const { complaints, areas, settings, reload } = useData();
  const { state } = useLocation();
  const navigate = useNavigate();
  const area = areas.find((a) => a.id === settings.area_id);
  const [open, setOpen] = useState(state?.kind && area ? { kind: 'new' } : null);
  const [error, setError] = useState('');
  const close = () => { setOpen(null); if (state) navigate('.', { replace: true, state: null }); };
  const after = async () => { close(); await reload(); };
  async function cancel(c) {
    try { setError(''); await act(c.id, 'cancel'); toast('Shikayat wapas le li.'); await reload(); } catch (e) { setError(errText(e)); }
  }
  return (
    <>
      <div className="head"><h1>Shikayat</h1>{area && <span className="head-actions"><Link className="btn quiet" to="/madad"><LifeBuoy size={19} aria-hidden />Pehle khud dekhein</Link><button className="btn" onClick={() => setOpen({ kind: 'new' })}><MessageSquareWarning size={19} aria-hidden />Nayi shikayat</button></span>}</div>
      {area ? <AreaLive area={area} /> : <Empty icon={Gear} action={<Link className="btn" to="/load-shedding">Area chunein</Link>}>Admin shikayat aapke area ke electrician ko bhejta hai, is liye pehle apna area chunein.</Empty>}
      {error && <p className="msg bad" role="alert">{error}</p>}
      {complaints.length === 0 ? area && <p className="empty">Koi shikayat nahi. Bijli ka masla ho to &quot;Nayi shikayat&quot; dabayein. Kis ko bheja gaya aur kaam kahan tak pohancha, sab yahin live nazar aayega.</p>
        : complaints.map((c) => (
          <ComplaintCard key={c.id} complaint={c}>
            {['new', 'assigned', 'accepted'].includes(c.status) && <button className="chip" onClick={() => cancel(c)}><X size={16} aria-hidden />Wapas lein</button>}
            {c.status === 'done' && !c.rating && <button className="chip main" onClick={() => setOpen({ kind: 'rate', id: c.id })}><Star size={16} aria-hidden />Raaye dein</button>}
            {c.status === 'done' && Date.now() - Date.parse(c.done_at) < 7 * 864e5 && <button className="chip" onClick={() => setOpen({ kind: 'reopen', id: c.id })}><RotateCcw size={16} aria-hidden />Masla abhi bhi hai</button>}
          </ComplaintCard>))}
      {open?.kind === 'new' && <Dialog title="Nayi shikayat" onClose={close}><NewComplaint area={area} start={state} onDone={close} /></Dialog>}
      {open?.kind === 'rate' && <Dialog title="Aapki raaye" onClose={close}><RateForm id={open.id} onDone={after} /></Dialog>}
      {open?.kind === 'reopen' && <Dialog title="Shikayat dobara kholein" onClose={close}><ActForm id={open.id} action="reopen" onDone={after} /></Dialog>}
    </>
  );
}
