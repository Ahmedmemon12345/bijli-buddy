import { useEffect, useState } from 'react';
import { ClipboardCopy, HardHat, Link2, MessageCircle, Pencil, RefreshCw, RadioTower, Split, Trash2, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createUser } from '../../lib/admin.js';
import { divideTeam, isOpen, removeStaff, saveStaff, siteUrl, staffLink, useLive } from '../../lib/complaints.js';
import { whatsapp } from '../../lib/chat.js';
import { avgRating, avgTime, fetchDesk } from '../../lib/desk.js';
import { errText, num, num1 } from '../../lib/format.js';
import { span } from '../../lib/outage.js';
import { Check, Dialog, Empty, Field, Form, Table, toast } from '../../components/ui.jsx';
import { AreaLive, Stars } from '../../components/Complaint.jsx';
import LiveForm from '../../components/LiveForm.jsx';
import { Credentials } from './Accounts.jsx';
import { Waiting, useLoad } from './parts.jsx';

// Naam kaafi hai. Login sirf tab dein jab banda khud app chalaye; warna admin us ki taraf se status likhta hai.
function PersonForm({ areas, person, onSaved, onDone }) {
  const [f, setF] = useState({ name: person?.name ?? '', phone: person?.phone ?? '', area_id: person?.area_id ?? areas[0]?.id ?? '', email: '' });
  const [withLogin, setWithLogin] = useState(false);
  const [login, setLogin] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (login) return <Credentials login={login} onDone={onDone} />;
  async function onSave() {
    const row = { id: person?.id, name: f.name.trim(), phone: f.phone.trim(), area_id: f.area_id ? Number(f.area_id) : null };
    const made = withLogin ? await createUser({ full_name: row.name, email: f.email, phone: row.phone }) : null;
    try { await saveStaff(made ? { ...row, user_id: made.user_id } : row); }
    catch (e) { if (!made) throw e; toast('Login ban gaya, lekin team mein save nahi hua. Dobara koshish karein.'); }
    await onSaved();
    if (made) setLogin(made); else { toast(person?.id ? 'Badal diya.' : `${row.name} team mein aa gaya.`); onDone(); }
  }
  return (
    <Form onSave={onSave} submit={person?.id ? 'Save karein' : 'Team mein dalein'} icon={HardHat}>
      <Field label="Electrician ka naam" required maxLength={80} pattern=".*\S.*" value={f.name} onChange={set('name')} />
      <Field label="Phone ya WhatsApp" type="tel" maxLength={30} value={f.phone} onChange={set('phone')} hint="Jis user ka kaam mile, use nazar aata hai" />
      <label className="field select"><span>Area</span><select value={f.area_id} onChange={set('area_id')}><option value="">Abhi koi nahi</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      {!person?.user_id && <Check label="Is bande ko app ka login bhi dein" checked={withLogin} onChange={(e) => setWithLogin(e.target.checked)} />}
      {withLogin && <Field label="Email" type="email" required value={f.email} onChange={set('email')} hint="Aarzi password agle qadam par milega" />}
    </Form>
  );
}

// Bande ka apna link: login ke baghair kaam dekhe aur status likhe.
function LinkCard({ person }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const load = (fresh) => staffLink(person.id, fresh).then((l) => { setLink(l); if (fresh) toast('Naya link ban gaya, purana band.'); }, (e) => setError(errText(e)));
  useEffect(() => { load(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const wa = link && whatsapp(person.phone, `Assalam-o-Alaikum ${person.name}. Yeh aapka Bijli Buddy ka link hai. Aapka har kaam yahin aayega; yahin se qabool, shuru aur hal likhein. Yeh link kisi ko na dein.\n${link}`);
  return (
    <>
      <p className="lead">{person.name} is link se apna kaam dekhta hai aur status khud likhta hai. Email ya password nahi chahiye. Ek dafa WhatsApp par bhej dein, phir har naya kaam isi mein aayega.</p>
      {/localhost|127\.0\.0\.1/.test(siteUrl()) && <p className="msg bad">App abhi sirf aapke computer par hai, is liye yeh link bande ke phone par nahi khulega. Internet par lagne ke baad bhejein.</p>}
      {error ? <p className="msg bad" role="alert">{error}</p> : <pre className="login-card">{link || 'Link ban raha hai'}</pre>}
      <div className="chips">
        {wa && <a className="chip main" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden />WhatsApp par bhejein</a>}
        <button className="chip" disabled={!link} onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copy ho gaya.'), () => {})}><ClipboardCopy size={16} aria-hidden />Copy karein</button>
        <button className="chip" onClick={() => load(true)}><RefreshCw size={16} aria-hidden />Naya link, purana band</button>
      </div>
      <p className="fine">Link jis ke paas ho woh us ke khule kaam ke users ka phone aur pata dekh sakta hai. Phone gum ho to naya link banayein.</p>
    </>
  );
}

export default function Team() {
  const { data, error, reload } = useLoad(fetchDesk, 'desk');
  useLive(reload);
  const [open, setOpen] = useState(null);
  const [problem, setProblem] = useState('');
  if (!data) return <><h1>Team</h1><Waiting error={error} /></>;
  const { complaints, areas, team } = data;
  const close = () => setOpen(null);
  async function run(job, text) { try { setProblem(''); await job(); toast(text); await reload(); } catch (e) { setProblem(errText(e)); } }
  return (
    <>
      <div className="head"><div><h1>Team</h1><p className="sub">Har area ke electrician, naam ke sath. Naya kaam pehle usi area ke bande ko jata hai.</p></div><span className="head-actions">
        {team.length > 1 && areas.length > 1 && <button className="btn quiet" onClick={async () => { try { setProblem(''); const n = await divideTeam(); toast(n ? `${n} bande nayi jagah lag gaye.` : 'Team pehle se barabar banti hui hai.'); await reload(); } catch (e) { setProblem(errText(e)); } }}><Split size={19} aria-hidden />Sab areas mein barabar baantein</button>}
        <button className="btn" onClick={() => setOpen({ kind: 'add' })}><UserPlus size={19} aria-hidden />Electrician dalein</button></span></div>
      {problem && <p className="msg bad" role="alert">{problem}</p>}
      {areas.length === 0 && <Empty icon={HardHat} action={<Link className="btn" to="/admin/load-shedding">Area dalein</Link>}>Pehle Areas page par area dalein, phir har area ke electrician likhein.</Empty>}
      <div className="cols">{areas.map((a) => {
        const list = complaints.filter((c) => c.area_id === a.id);
        const men = team.filter((t) => t.area_id === a.id);
        return (
          <section key={a.id} className="panel area-card"><AreaLive area={a} />
            {men.length ? <ul className="men">{men.map((t) => <li key={t.id}><span><b>{t.name}</b><small>{t.phone || 'Phone nahi likha'}</small></span><button className="chip" onClick={() => setOpen({ kind: 'link', t })}><Link2 size={16} aria-hidden />Link</button><span className={`tag pill ${t.active ? 'good' : ''}`}>{!t.active ? 'Chutti par' : t.open ? `${t.open} kaam` : 'Farigh'}</span></li>)}</ul> : <p>Is area ka apna banda nahi. Kaam doosre area ke farigh bande ko jata hai.</p>}
            <p className="fine">{num(list.filter(isOpen).length)} shikayat khuli{avgTime(list) ? `, hal ka ausat waqt ${span(avgTime(list))}` : ''}.</p>
            <div className="chips"><button className="chip" onClick={() => setOpen({ kind: 'add', area: a.id })}><UserPlus size={16} aria-hidden />Banda dalein</button><button className="chip" onClick={() => setOpen({ kind: 'live', area: a })}><RadioTower size={16} aria-hidden />Haal badlein</button></div>
          </section>);
      })}</div>
      {team.length > 0 && <h2 className="part">Poori team ({team.length})</h2>}
      {team.length > 0 && (
        <Table>
          <thead><tr><th>Electrician</th><th>Raabta</th><th>Area</th><th>Haazri</th><th className="n">Hath mein</th><th className="n">Hal ki</th><th>Raaye</th><th /></tr></thead>
          <tbody>{team.map((t) => {
            const mine = complaints.filter((c) => c.assigned_staff === t.id);
            const stars = avgRating(mine);
            const row = { id: t.id };
            return (
              <tr key={t.id}><td>{t.name}</td><td>{t.phone || '–'}<small className="note">{t.email || 'Link se kaam karta hai'}</small></td>
                <td><select aria-label={`${t.name} ka area`} value={t.area_id ?? ''} onChange={(e) => run(() => saveStaff({ ...row, area_id: e.target.value ? Number(e.target.value) : null }), 'Area badal diya.')}><option value="">Area nahi</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></td>
                <td><button className={`chip duty${t.active ? ' on' : ''}`} aria-pressed={t.active} onClick={() => (t.active && t.open ? setOpen({ kind: 'off', t, row }) : run(() => saveStaff({ ...row, active: !t.active }), 'Haazri badal di.'))}>{t.active ? 'Duty par' : 'Chutti par'}</button></td>
                <td className="n">{num(t.open)}</td><td className="n">{num(mine.filter((c) => c.status === 'done').length)}</td>
                <td>{stars ? <span className="with-icon"><Stars value={Math.round(stars)} />{num1(stars)}</span> : '–'}</td>
                <td><span className="row-actions"><button className="icon-btn" title="Kaam ka link" aria-label={`${t.name} ka kaam wala link`} onClick={() => setOpen({ kind: 'link', t })}><Link2 size={18} /></button><button className="icon-btn" title="Edit" aria-label={`${t.name} edit karein`} onClick={() => setOpen({ kind: 'add', t })}><Pencil size={18} /></button><button className="icon-btn danger" title="Hatayein" aria-label={`${t.name} ko team se hatayein`} onClick={() => setOpen({ kind: 'remove', t })}><Trash2 size={18} /></button></span></td></tr>);
          })}</tbody>
        </Table>
      )}
      {open?.kind === 'add' && <Dialog title={open.t ? open.t.name : 'Electrician dalein'} onClose={close}><PersonForm areas={areas} person={open.t ?? (open.area ? { area_id: open.area } : null)} onSaved={reload} onDone={close} /></Dialog>}
      {open?.kind === 'link' && <Dialog title={`${open.t.name} ka link`} onClose={close}><LinkCard person={open.t} /></Dialog>}
      {open?.kind === 'live' && <Dialog title="Area ka live haal" onClose={close}><LiveForm area={open.area} onDone={async () => { close(); await reload(); }} /></Dialog>}
      {open?.kind === 'off' && <Dialog title={`${open.t.name} ko chutti dein?`} onClose={close}><p className="lead">In ke hath mein {open.t.open} kaam hai. Woh wapas aapke paas aa jayega taake kisi aur ko bhej sakein.</p><button className="btn" onClick={() => { close(); run(() => saveStaff({ ...open.row, active: false }), 'Chutti lag gayi, kaam wapas aa gaya.'); }}>Haan, chutti dein</button></Dialog>}
      {open?.kind === 'remove' && <Dialog title={`${open.t.name} ko hatayein?`} onClose={close}><p className="lead">Purana record rahega, banda team se hat jayega. Khula kaam wapas aapke paas aa jayega.</p><button className="btn" onClick={() => { close(); run(() => removeStaff(open.t.id), 'Electrician hata diya.'); }}>Haan, hatayein</button></Dialog>}
    </>
  );
}
