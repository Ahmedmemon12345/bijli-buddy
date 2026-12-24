import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download } from 'lucide-react';
import { fetchAllBills, fetchOverview, reviewBill } from '../../lib/admin.js';
import { billState, dueOf, payable, todayISO } from '../../lib/calc.js';
import { downloadCsv, errText, fmtDate, fmtMonth, num, rs } from '../../lib/format.js';
import { BillStatus } from '../../components/BillParts.jsx';
import { toast, Table, useMore } from '../../components/ui.jsx';
import { Waiting, nameOf, useLoad } from './parts.jsx';

const FILTERS = [['Tasdeeq baqi', 'verify'], ['Late', 'late'], ['Baqi', 'due'], ['Clear', 'clear'], ['Sab', null]];
export default function AllBills() {
  const { data, error, reload } = useLoad(async () => {
    const [users, bills] = await Promise.all([fetchOverview(), fetchAllBills()]);
    return { users: Object.fromEntries(users.map((u) => [u.user_id, u])), bills };
  }, 'bills');
  const [filter, setFilter] = useState(null);
  const [problem, setProblem] = useState('');
  const today = todayISO();
  const rows = (data?.bills ?? []).map((b) => ({ ...b, state: billState(b, today), user: data.users[b.user_id] })).filter((b) => b.user);
  const shown = rows.filter((b) => !filter || b.state === filter);
  const [page, more] = useMore(shown, 20);
  if (!data) return <><h1>Sab bills</h1><Waiting error={error} /></>;
  const csv = () => downloadCsv(`bijli-buddy-bills-${today}.csv`, ['User', 'Email', 'Mahina', 'Units', 'Raqam', 'Surcharge', 'Aakhri tareekh', 'Jama', 'Tareeqa', 'Transaction', 'Haalat'],
    shown.map((b) => [nameOf(b.user), b.user.email, b.bill_month.slice(0, 7), b.units, b.amount, b.late_surcharge, dueOf(b), b.paid_on, b.payment_method, b.payment_ref, FILTERS.find(([, s]) => s === b.state)[0]]));
  async function clear(b) {
    try { setProblem(''); await reviewBill(b.id, true); toast('Bill clear ho gaya.'); await reload(); } catch (e) { setProblem(errText(e)); }
  }
  return (
    <>
      <div className="head"><h1>Sab bills</h1><button className="btn quiet" onClick={csv}><Download size={19} aria-hidden />Excel ke liye CSV</button></div>
      <div className="chips">{FILTERS.map(([label, s]) => <button key={label} className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>{label} ({rows.filter((b) => !s || b.state === s).length})</button>)}</div>
      {problem && <p className="msg bad" role="alert">{problem}</p>}
      {shown.length === 0 ? <p className="empty">Is qisam ka koi bill nahi.</p> : (
        <><Table>
          <thead><tr><th>User</th><th>Mahina</th><th className="n">Units</th><th className="n">Raqam</th><th>Aakhri tareekh</th><th>Jama ki tafseel</th><th>Haalat</th><th /></tr></thead>
          <tbody>{page.map((b) => (
            <tr key={b.id}><td><Link to={`/admin/users/${b.user_id}`}>{nameOf(b.user)}</Link></td><td>{fmtMonth(b.bill_month)}</td><td className="n">{num(b.units)}</td><td className="n">{rs(payable(b, today))}</td>
              <td>{fmtDate(dueOf(b))}</td><td>{b.paid_on ? <>{fmtDate(b.paid_on)}<small className="note">{[b.payment_method, b.payment_ref].filter(Boolean).join(', ')}</small></> : '–'}</td>
              <td><BillStatus bill={b} /></td><td>{b.state === 'verify' && <button className="chip" onClick={() => clear(b)}><Check size={16} aria-hidden />Clear karein</button>}</td></tr>))}
          </tbody>
        </Table>{more}</>
      )}
    </>
  );
}
