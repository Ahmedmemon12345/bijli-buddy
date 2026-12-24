import { useState } from 'react';
import { HardHat, RadioTower, Trash2, UserPlus } from 'lucide-react';
import { createUser, fetchOverview } from '../../lib/admin.js';
import { fetchAreas, fetchComplaints, fetchStaff, isOpen, removeStaff, saveStaff, useLive } from '../../lib/complaints.js';
import { useData } from '../../lib/data.jsx';
import { errText, num } from '../../lib/format.js';
import { span } from '../../lib/outage.js';
import { Dialog, Empty, Field, Form, Table, toast } from '../../components/ui.jsx';
import { AreaLive } from '../../components/Complaint.jsx';
import LiveForm from '../../components/LiveForm.jsx';
import { Credentials } from './Accounts.jsx';
import { Waiting, nameOf, useLoad } from './parts.jsx';

function AddForm({ areas, users, onSaved, onDone }) {
  const [f, setF] = useState({ who: 'new', area_id: areas[0].id, full_name: '', email: '', phone: '' });
  const [login, setLogin] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (login) return <Credentials login={login} onDone={onDone} />;
  async function onSave() {
    const made = f.who === 'new' ? await createUser({ full_name: f.full_name, email: f.email, phone: f.phone }) : null;
    try { await saveStaff({ user_id: made?.user_id ?? f.who, area_id: Number(f.area_id), active: true }); }
    catch (e) { if (made) toast('Account ban gaya, lekin area nahi laga. List se dobara lagayein.'); else throw e; }
    await onSaved();
    if (made) setLogin(made); else { toast('Electrician laga diya.'); onDone(); }
  }
  return (
    <Form onSave={onSave} submit="Electrician lagayein" icon={HardHat}>
      <label className="field select"><span>Area</span><select value={f.area_id} onChange={set('area_id')}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <label className="field select"><span>Kaun</span><select value={f.who} onChange={set('who')}><option value="new">Naya account banayein</option>{users.map((u) => <option key={u.user_id} value={u.user_id}>{nameOf(u)} ({u.email})</option>)}</select></label>
      {f.who === 'new' && <><Field label="Naam" required maxLength={80} pattern=".*\S.*" value={f.full_name} onChange={set('full_name')} />
        <Field label="Email" type="email" required value={f.email} onChange={set('email')} /><Field label="Phone" type="tel" required maxLength={30} value={f.phone} onChange={set('phone')} hint="Users ko nazar aayega" /></>}
    </Form>
  );
}

export default function Electricians() {
  const { settings } = useData();
  const { data, error, reload } = useLoad(async () => {
    const [staff, users, complaints, areas] = await Promise.all([fetchStaff(), fetchOverview(), fetchComplaints(), fetchAreas()]);
    return { staff, users, complaints, areas };
  }, 'staff');
  useLive(reload);
  const [open, setOpen] = useState(null);
  const [problem, setProblem] = useState('');
  if (!data) return <><h1>Electricians</h1><Waiting error={error} /></>;
  const { staff, users, complaints, areas } = data;
  const byId = Object.fromEntries(users.map((u) => [u.user_id, u]));
  const busy = new Set(staff.map((s) => s.user_id));
  const close = () => setOpen(null);
  async function run(job, text) { try { setProblem(''); await job(); toast(text); await reload(); } catch (e) { setProblem(errText(e)); } }
  const speed = (list) => { const d = list.filter((c) => c.status === 'done'); return d.length ? span(d.reduce((s, c) => s + (Date.parse(c.done_at) - Date.parse(c.created_at)), 0) / d.length) : '–'; };
  return (
    <>
      <div className="head"><h1>Electricians</h1>{areas.length > 0 && <button className="btn" onClick={() => setOpen({ kind: 'add' })}><UserPlus size={19} aria-hidden />Electrician lagayein</button>}</div>
      {problem && <p className="msg bad" role="alert">{problem}</p>}
      {areas.length === 0 ? <Empty icon={HardHat}>Pehle Load-shedding page par area dalein, phir har area ka electrician lagayein.</Empty> : (
        <div className="cols">{areas.map((a) => {
          const list = complaints.filter((c) => c.area_id === a.id);
          const team = staff.filter((s) => s.area_id === a.id && s.active).map((s) => nameOf(byId[s.user_id] ?? {}));
          return (
            <section key={a.id} className="panel area-card"><AreaLive area={a} />
              <dl className="facts"><div><dt>Electrician</dt><dd>{team.join(', ') || 'Koi nahi laga'}</dd></div><div><dt>Khuli shikayatein</dt><dd>{num(list.filter(isOpen).length)}</dd></div><div><dt>Hal ka ausat waqt</dt><dd>{speed(list)}</dd></div></dl>
              <div className="chips"><button className="chip" onClick={() => setOpen({ kind: 'live', area: a })}><RadioTower size={16} aria-hidden />Haal badlein</button></div>
            </section>);
        })}</div>
      )}
      {staff.length > 0 && (
        <Table>
          <thead><tr><th>Electrician</th><th>Raabta</th><th>Area</th><th>Haazri</th><th className="n">Hal ki hui</th><th /></tr></thead>
          <tbody>{staff.map((s) => {
            const u = byId[s.user_id] ?? {};
            return (
              <tr key={s.user_id}><td>{nameOf(u)}</td><td>{u.email}<small className="note">{u.phone}</small></td>
                <td><select aria-label={`${nameOf(u)} ka area`} value={s.area_id} onChange={(e) => run(() => saveStaff({ ...s, area_id: Number(e.target.value) }), 'Area badal diya.')}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></td>
                <td><button className="chip" aria-pressed={s.active} onClick={() => run(() => saveStaff({ ...s, active: !s.active }), 'Haazri badal di.')}>{s.active ? 'Duty par' : 'Chutti par'}</button></td>
                <td className="n">{num(complaints.filter((c) => c.assigned_to === s.user_id && c.status === 'done').length)}</td>
                <td><span className="row-actions"><button className="icon-btn danger" title="Hatayein" aria-label={`${nameOf(u)} ko electrician se hatayein`} onClick={() => setOpen({ kind: 'remove', s, name: nameOf(u) })}><Trash2 size={18} /></button></span></td></tr>);
          })}</tbody>
        </Table>
      )}
      {open?.kind === 'add' && <Dialog title="Electrician lagayein" onClose={close}><AddForm areas={areas} users={users.filter((u) => !busy.has(u.user_id) && u.user_id !== settings.user_id)} onSaved={reload} onDone={close} /></Dialog>}
      {open?.kind === 'live' && <Dialog title="Area ka live haal" onClose={close}><LiveForm area={open.area} onDone={async () => { close(); await reload(); }} /></Dialog>}
      {open?.kind === 'remove' && <Dialog title={`${open.name} ko hatayein?`} onClose={close}><p className="lead">Account aur purana record rahega, sirf electrician ka kaam band ho jayega.</p><button className="btn" onClick={() => { close(); run(() => removeStaff(open.s.user_id), 'Electrician hata diya.'); }}>Haan, hatayein</button></Dialog>}
    </>
  );
}
