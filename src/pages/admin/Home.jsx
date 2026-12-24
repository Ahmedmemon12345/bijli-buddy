import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Check, Hourglass, MapPin, ReceiptText } from 'lucide-react';
import { fetchAreas, fetchComplaints, isOpen, useLive } from '../../lib/complaints.js';
import { fetchAllBills, fetchOverview, reviewBill } from '../../lib/admin.js';
import { billState, payable, todayISO } from '../../lib/calc.js';
import { errText, fmtDate, fmtMonth, num, rs } from '../../lib/format.js';
import { Columns } from '../../components/Charts.jsx';
import { toast } from '../../components/ui.jsx';
import { Waiting, nameOf, useLoad } from './parts.jsx';

export default function Home() {
  const { data, error, reload } = useLoad(async () => {
    const [users, bills, complaints, areas] = await Promise.all([fetchOverview(), fetchAllBills(), fetchComplaints(), fetchAreas()]);
    return { users, bills, complaints, areas };
  }, 'home');
  useLive(reload);
  const [problem, setProblem] = useState('');
  if (!data) return <><h1>Admin dashboard</h1><Waiting error={error} /></>;
  const { users, bills, complaints, areas } = data;
  const open = complaints.filter(isOpen);
  const today = todayISO();
  const name = Object.fromEntries(users.map((u) => [u.user_id, nameOf(u)]));
  const by = (state) => bills.filter((b) => billState(b, today) === state);
  const verify = by('verify');
  const late = by('late');
  const due = users.filter((u) => u.notice_due);
  const months = Object.entries(bills.reduce((m, b) => ({ ...m, [b.bill_month]: (m[b.bill_month] ?? 0) + b.amount }), {}))
    .sort().slice(-12).map(([m, value]) => ({ label: fmtMonth(m), value }));
  async function clear(b) {
    try { setProblem(''); await reviewBill(b.id, true); toast(`${name[b.user_id]} ka bill clear ho gaya.`); await reload(); }
    catch (e) { setProblem(errText(e)); }
  }
  return (
    <>
      <h1>Admin dashboard</h1>
      {problem && <p className="banner bad" role="alert">{problem}</p>}
      <dl className="facts panel big">
        <div><dt><Link to="/admin/users">Users</Link></dt><dd>{num(users.length)}</dd></div>
        <div><dt><Link to="/admin/bills">Late bills</Link></dt><dd>{num(late.length)}</dd></div>
        <div><dt>Late raqam</dt><dd>{rs(late.reduce((s, b) => s + payable(b, today), 0))}</dd></div>
        <div><dt>Clear ho chuki raqam</dt><dd>{rs(by('clear').reduce((s, b) => s + b.amount, 0))}</dd></div>
        <div><dt><Link to="/admin/complaints">Khuli shikayatein</Link></dt><dd>{num(open.length)}</dd></div>
      </dl>
      <div className="cols">
        <section className="panel"><h2><Hourglass size={22} aria-hidden />Tasdeeq ke muntazir ({verify.length})</h2>
          {verify.length === 0 ? <p>Koi bill tasdeeq ka intezar nahi kar raha.</p> : (
            <ul className="slots">{verify.slice(0, 6).map((b) => (
              <li key={b.id}><span><Link to={`/admin/users/${b.user_id}`}>{name[b.user_id]}</Link>, {fmtMonth(b.bill_month)}, <b>{rs(b.amount)}</b><small className="note">{[fmtDate(b.paid_on), b.payment_method, b.payment_ref].filter(Boolean).join(', ')}</small></span>
                <button className="chip" onClick={() => clear(b)}><Check size={16} aria-hidden />Clear karein</button></li>))}
            </ul>)}
          {verify.length > 6 && <p><Link to="/admin/bills">Baqi {verify.length - 6} bhi dekhein</Link></p>}
        </section>
        <section className="panel"><h2><BellRing size={22} aria-hidden />Notice ke qabil users ({due.length})</h2>
          {due.length === 0 ? <p>Kisi user ka bill itna late nahi.</p> : (
            <ul className="slots">{due.slice(0, 6).map((u) => (
              <li key={u.user_id}><span><Link to={`/admin/users/${u.user_id}`}>{nameOf(u)}</Link>, <b>{rs(u.unpaid)}</b><small className="note">{fmtDate(u.oldest_due)} se late{u.last_notice_at ? `, aakhri notice ${fmtDate(u.last_notice_at)}` : ', abhi notice nahi gaya'}</small></span></li>))}
            </ul>)}
        </section>
      </div>
      <section className="panel"><h2><MapPin size={22} aria-hidden />Areas ka live haal</h2>
        {areas.length === 0 ? <p>Abhi koi area nahi. <Link to="/admin/load-shedding">Schedule dalein</Link>.</p> : (
          <ul className="slots">{areas.map((a) => {
            const mine = open.filter((c) => c.area_id === a.id);
            return <li key={a.id}><span><b>{a.name}</b><small className="note">{a.live_note || (a.live_at ? `Aakhri ittila ${fmtDate(a.live_at)}` : 'Electrician ne abhi ittila nahi di')}</small></span>
              <span className="states">{mine.length > 0 && <Link to="/admin/complaints">{num(mine.length)} khuli</Link>}<span className={`tag pill ${{ normal: 'good', outage: 'bad', working: 'amber' }[a.live_status]}`}>{{ normal: 'Mamool par', outage: 'Bijli band', working: 'Kaam jari' }[a.live_status]}</span></span></li>;
          })}</ul>)}
      </section>
      <section className="panel"><h2><ReceiptText size={22} aria-hidden />Sab users ke mahana bills</h2>
        {months.length ? <Columns data={months} unit="kul bills" format={rs} /> : <p>Abhi kisi user ne bill nahi likha.</p>}
      </section>
    </>
  );
}
