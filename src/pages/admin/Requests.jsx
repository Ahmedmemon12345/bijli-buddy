import { useState } from 'react';
import { KeyRound, MessageCircle, Trash2, UserPlus } from 'lucide-react';
import { createUser, dropRequest, resetPassword } from '../../lib/admin.js';
import { whatsapp } from '../../lib/chat.js';
import { siteUrl } from '../../lib/complaints.js';
import { errText, fmtDate } from '../../lib/format.js';
import { Dialog, toast } from '../../components/ui.jsx';
import { Credentials } from './Accounts.jsx';

const digits = (p) => (p ?? '').replace(/\D/g, '').slice(-10);
// Bahar se aayi darkhwastein. Password hamesha us phone par jata hai jo account mein pehle se likha hai,
// taake koi doosre ka account na le sake.
export default function Requests({ requests, users, reload }) {
  const [made, setMade] = useState(null);
  const [busy, setBusy] = useState(0);
  const [problem, setProblem] = useState('');
  async function run(r, job) {
    setBusy(r.id); setProblem('');
    try { await job(); } catch (e) { setProblem(errText(e)); } finally { setBusy(0); }
  }
  const approve = (r) => run(r, async () => {
    const login = await createUser({ full_name: r.full_name, email: r.email, phone: r.phone, address: r.address, city: r.city });
    setMade({ login, phone: r.phone }); await dropRequest(r.id); await reload();
  });
  const reset = (r, u) => run(r, async () => { const login = await resetPassword(u.user_id); setMade({ login, phone: u.phone }); await dropRequest(r.id); await reload(); });
  const drop = (r) => run(r, async () => { await dropRequest(r.id); toast('Darkhwast hata di.'); await reload(); });
  const wa = made && whatsapp(made.phone, `Bijli Buddy ka login\nEmail: ${made.login.email}\nAarzi password: ${made.login.password}\n${siteUrl()}\nPehle login par apna naya password rakhein.`);
  return (
    <>
      {requests.length > 0 && (
        <section className="panel"><h2><UserPlus size={22} aria-hidden />Darkhwastein ({requests.length})</h2>
          {problem && <p className="msg bad" role="alert">{problem}</p>}
          <ul className="slots">{requests.map((r) => {
            const u = users.find((x) => x.email.toLowerCase() === r.email);
            const same = u && digits(u.phone) && digits(u.phone) === digits(r.phone);
            return (
              <li key={r.id}><span><b>{r.kind === 'new' ? r.full_name : 'Password chahiye'}</b><small className="note">{r.email}, {r.phone}, {fmtDate(r.created_at)}</small>{r.address && <small className="note">{r.address}{r.city && `, ${r.city}`}</small>}
                {r.kind === 'new' && u && <small className="note warn">Is email ka account pehle se hai.</small>}
                {r.kind === 'password' && (!u ? <small className="note warn">Is email ka koi account nahi.</small> : same ? <small className="note ok">Phone account se milta hai.</small> : <small className="note warn">Phone account se nahi milta. Pehle account wale number{u.phone ? ` (${u.phone})` : ''} par call kar ke tasdeeq karein.</small>)}</span>
                <span className="states">{r.kind === 'new' && !u && <button className="chip main" disabled={busy === r.id} onClick={() => approve(r)}><UserPlus size={16} aria-hidden />Account banayein</button>}
                  {r.kind === 'password' && u && <button className={same ? 'chip main' : 'chip'} disabled={busy === r.id} onClick={() => reset(r, u)}><KeyRound size={16} aria-hidden />Naya password</button>}
                  <button className="icon-btn danger" title="Hatayein" aria-label={`${r.email} ki darkhwast hatayein`} onClick={() => drop(r)}><Trash2 size={18} /></button></span></li>);
          })}</ul></section>)}
      {made && <Dialog title="Aarzi password" onClose={() => setMade(null)}>{wa && <p><a className="btn" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={19} aria-hidden />WhatsApp par bhejein</a></p>}<Credentials login={made.login} onDone={() => setMade(null)} /></Dialog>}
    </>
  );
}
