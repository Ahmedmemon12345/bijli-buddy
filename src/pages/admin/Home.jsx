import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Check, HardHat, Hourglass, Inbox, MapPin, ReceiptText, Send, UserPlus } from 'lucide-react';
import { isOpen, isUrgent, useLive } from '../../lib/complaints.js';
import { avgRating, avgTime, fetchDesk } from '../../lib/desk.js';
import { countRequests, fetchAllBills, reviewBill } from '../../lib/admin.js';
import { billState, payable, todayISO } from '../../lib/calc.js';
import { errText, fmtDate, fmtMonth, num, num1, rs } from '../../lib/format.js';
import { DAYS, span } from '../../lib/outage.js';
import { Columns } from '../../components/Charts.jsx';
import { toast } from '../../components/ui.jsx';
import { Urgent } from '../../components/Complaint.jsx';
import { candidates } from '../../components/AssignForm.jsx';
import { AssignAll, ComplaintDialog } from './AdminComplaints.jsx';
import { Waiting, nameOf, useLoad } from './parts.jsx';

const LIVE = { normal: ['good', 'Mamool par'], outage: ['bad', 'Bijli band'], working: ['amber', 'Marammat jari'] };

export default function Home() {
  const { data, error, reload } = useLoad(async () => {
    const [desk, bills, asks] = await Promise.all([fetchDesk(), fetchAllBills(), countRequests()]);
    return { ...desk, bills, asks };
  }, 'home');
  useLive(reload);
  const [problem, setProblem] = useState('');
  const [sendId, setSendId] = useState(null);
  if (!data) return <><h1>Control room</h1><Waiting error={error} /></>;
  const { users, bills, complaints, areas, team, asks } = data;
  const today = todayISO();
  const open = complaints.filter(isOpen);
  const fresh = complaints.filter((c) => c.status === 'new').sort((a, b) => isUrgent(b) - isUrgent(a) || a.id - b.id);
  const time = avgTime(complaints);
  const stars = avgRating(complaints);
  const name = Object.fromEntries(users.map((u) => [u.user_id, nameOf(u)]));
  const by = (state) => bills.filter((b) => billState(b, today) === state);
  const verify = by('verify');
  const late = by('late');
  const due = users.filter((u) => u.notice_due);
  const months = Object.entries(bills.reduce((m, b) => ({ ...m, [b.bill_month]: (m[b.bill_month] ?? 0) + b.amount }), {}))
    .sort().slice(-12).map(([m, value]) => ({ label: fmtMonth(m), value }));
  const sending = complaints.find((c) => c.id === sendId);
  async function clear(b) {
    try { setProblem(''); await reviewBill(b.id, true); toast(`${name[b.user_id]} ka bill clear ho gaya.`); await reload(); }
    catch (e) { setProblem(errText(e)); }
  }
  return (
    <>
      <div className="head"><div><h1>Control room</h1><p className="sub">{DAYS[new Date().getDay()]}, {fmtDate(today)}. {fresh.length ? `${fresh.length} shikayat bhejna baqi hai.` : 'Sab shikayatein bheji ja chuki hain.'}</p></div>
        <AssignAll complaints={complaints} reload={reload} onError={setProblem} /></div>
      {problem && <p className="banner bad" role="alert">{problem}</p>}
      {asks > 0 && <p className="notice-call"><UserPlus size={24} aria-hidden /><span>{asks} darkhwast aayi hai: naya account ya password.</span><Link className="btn" to="/admin/users">Dekhein</Link></p>}
      <dl className="facts panel big six">
        <div className={fresh.length ? 'hot' : ''}><dt>Bhejna baqi</dt><dd>{num(fresh.length)}</dd></div>
        <div><dt>Bande kaam par</dt><dd>{num(open.length - fresh.length)}</dd></div>
        <div className={open.some(isUrgent) ? 'hot' : ''}><dt>Zaroori</dt><dd>{num(open.filter(isUrgent).length)}</dd></div>
        <div><dt>Aaj hal hui</dt><dd>{num(complaints.filter((c) => c.done_at && todayISO(new Date(c.done_at)) === today).length)}</dd></div>
        <div><dt>Hal ka ausat waqt</dt><dd>{time ? span(time) : '–'}</dd></div>
        <div><dt>Users ki raaye</dt><dd>{stars ? `${num1(stars)} / 5` : '–'}</dd></div>
      </dl>
      <div className="desk">
        <section className="panel"><div className="head"><h2><Inbox size={22} aria-hidden />Nayi shikayatein</h2><Link to="/admin/complaints">Poora board</Link></div>
          {fresh.length === 0 ? <p>Koi nayi shikayat nahi. Nayi aate hi yahan khud nazar aayegi.</p> : (
            <ul className="slots">{fresh.slice(0, 6).map((c) => {
              const best = candidates(c, team).find((t) => t.area_id === c.area_id);
              return <li key={c.id}><span><b>{c.kind}</b> <Urgent complaint={c} /><small className="note">{c.area_name}, {c.name || 'User'}, {span(Date.now() - Date.parse(c.created_at))} se</small><small className="note">{best ? `Is area ka banda: ${best.name}` : 'Is area mein koi duty par nahi'}</small></span>
                <button className="chip main" onClick={() => setSendId(c.id)}><Send size={16} aria-hidden />Bhejein</button></li>;
            })}</ul>)}
        </section>
        <section className="panel"><div className="head"><h2><MapPin size={22} aria-hidden />Areas</h2><Link to="/admin/team">Team</Link></div>
          {areas.length === 0 ? <p>Abhi koi area nahi. <Link to="/admin/load-shedding">Area dalein</Link>.</p> : (
            <ul className="slots">{areas.map((a) => {
              const men = team.filter((t) => t.area_id === a.id && t.active);
              const n = open.filter((c) => c.area_id === a.id).length;
              return <li key={a.id}><span><b>{a.name}</b><small className="note"><HardHat size={14} aria-hidden /> {men.map((t) => t.name).join(', ') || 'Koi duty par nahi'}{n > 0 && `, ${n} khuli`}</small></span><span className={`tag pill ${LIVE[a.live_status][0]}`}>{LIVE[a.live_status][1]}</span></li>;
            })}</ul>)}
        </section>
      </div>
      <h2 className="part">Users aur bill</h2>
      <dl className="facts panel big">
        <div><dt><Link to="/admin/users">Users</Link></dt><dd>{num(users.length)}</dd></div>
        <div><dt><Link to="/admin/bills">Late bills</Link></dt><dd>{num(late.length)}</dd></div>
        <div><dt>Late raqam</dt><dd>{rs(late.reduce((s, b) => s + payable(b, today), 0))}</dd></div>
        <div><dt>Clear ho chuki raqam</dt><dd>{rs(by('clear').reduce((s, b) => s + b.amount, 0))}</dd></div>
      </dl>
      <div className="cols">
        <section className="panel"><h2><Hourglass size={22} aria-hidden />Tasdeeq ke muntazir ({verify.length})</h2>
          {verify.length === 0 ? <p>Koi bill tasdeeq ka intezar nahi kar raha.</p> : (
            <ul className="slots">{verify.slice(0, 5).map((b) => (
              <li key={b.id}><span><Link to={`/admin/users/${b.user_id}`}>{name[b.user_id]}</Link>, {fmtMonth(b.bill_month)}, <b>{rs(b.amount)}</b><small className="note">{[fmtDate(b.paid_on), b.payment_method, b.payment_ref].filter(Boolean).join(', ')}</small></span>
                <button className="chip" onClick={() => clear(b)}><Check size={16} aria-hidden />Clear karein</button></li>))}
            </ul>)}
          {verify.length > 5 && <p><Link to="/admin/bills">Baqi {verify.length - 5} bhi dekhein</Link></p>}
        </section>
        <section className="panel"><h2><BellRing size={22} aria-hidden />Notice ke qabil users ({due.length})</h2>
          {due.length === 0 ? <p>Kisi user ka bill itna late nahi.</p> : (
            <ul className="slots">{due.slice(0, 5).map((u) => (
              <li key={u.user_id}><span><Link to={`/admin/users/${u.user_id}`}>{nameOf(u)}</Link>, <b>{rs(u.unpaid)}</b><small className="note">{fmtDate(u.oldest_due)} se late{u.last_notice_at ? `, aakhri notice ${fmtDate(u.last_notice_at)}` : ', abhi notice nahi gaya'}</small></span></li>))}
            </ul>)}
        </section>
      </div>
      <section className="panel"><h2><ReceiptText size={22} aria-hidden />Sab users ke mahana bills</h2>
        {months.length ? <Columns data={months} unit="kul bills" format={rs} /> : <p>Abhi kisi user ne bill nahi likha.</p>}
      </section>
      {sending && <ComplaintDialog complaint={sending} team={team} reload={reload} assignFirst onClose={() => setSendId(null)} />}
    </>
  );
}
