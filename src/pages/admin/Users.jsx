import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Download, Search, UserPlus } from 'lucide-react';
import { fetchOverview, fetchRequests } from '../../lib/admin.js';
import { todayISO } from '../../lib/calc.js';
import { downloadCsv, fmtDate, num, rs } from '../../lib/format.js';
import { Dialog, Field, Table, useMore } from '../../components/ui.jsx';
import { useLive } from '../../lib/complaints.js';
import { NewUser } from './Accounts.jsx';
import Requests from './Requests.jsx';
import { Waiting, nameOf, useLoad } from './parts.jsx';

const FILTERS = [
  ['Sab', () => true],
  ['Notice ke qabil', (u) => u.notice_due],
  ['Late', (u) => u.oldest_due && u.oldest_due < todayISO()],
  ['Tasdeeq baqi', (u) => u.to_verify > 0],
];

export default function Users() {
  const { data, error, reload } = useLoad(async () => { const [list, requests] = await Promise.all([fetchOverview(), fetchRequests()]); return { users: list, requests }; }, 'all');
  const users = data?.users;
  useLive(reload);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState(0);
  const [adding, setAdding] = useState(false);
  const find = q.trim().toLowerCase();
  const rows = (users ?? []).filter(FILTERS[filter][1])
    .filter((u) => [u.full_name, u.email, u.disco, u.phone, u.city, u.address, u.reference_no].join(' ').toLowerCase().includes(find));
  const [page, more] = useMore(rows, 20);
  if (!users) return <><h1>Users</h1><Waiting error={error} /></>;
  const csv = () => downloadCsv(`bijli-buddy-users-${todayISO()}.csv`,
    ['Naam', 'Email', 'Phone', 'Pata', 'Shehar', 'Company', 'Reference', 'Bills', 'Baqi raqam', 'Sab se purani aakhri tareekh', 'Aakhri notice'],
    rows.map((u) => [u.full_name, u.email, u.phone, u.address, u.city, u.disco, u.reference_no, u.bills_count, u.unpaid, u.oldest_due, u.last_notice_at?.slice(0, 10)]));
  return (
    <>
      <div className="head"><h1>Users</h1><div className="head-actions">
        <button className="btn quiet" onClick={csv}><Download size={19} aria-hidden />Excel ke liye CSV</button>
        <button className="btn" onClick={() => setAdding(true)}><UserPlus size={19} aria-hidden />User banayein</button></div></div>
      {adding && <Dialog title="Naya user" onClose={() => setAdding(false)}><NewUser onCreated={reload} onDone={() => setAdding(false)} /></Dialog>}
      <Requests requests={data.requests} users={users} reload={reload} />
      <dl className="facts panel big">
        <div><dt>Users</dt><dd>{num(users.length)}</dd></div>
        <div><dt>Clear hone wali raqam</dt><dd>{rs(users.reduce((s, u) => s + u.unpaid, 0))}</dd></div>
        <div><dt>Tasdeeq ke muntazir bills</dt><dd>{num(users.reduce((s, u) => s + u.to_verify, 0))}</dd></div>
        <div><dt>Notice ke qabil users</dt><dd>{num(users.filter((u) => u.notice_due).length)}</dd></div>
      </dl>
      <div>
        <Field label="Naam, email, phone, pata ya reference se dhoondein" icon={Search} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">{FILTERS.map(([label, test], i) => <button key={label} className="chip" aria-pressed={filter === i} onClick={() => setFilter(i)}>{label} ({users.filter(test).length})</button>)}</div>
        {rows.length === 0 ? <p className="empty">Is talash mein koi user nahi.</p> : (
          <><Table>
            <thead><tr><th>User</th><th>Raabta</th><th>Pata</th><th className="n">Baqi raqam</th><th>Purani aakhri tareekh</th><th>Aakhri notice</th></tr></thead>
            <tbody>{page.map((u) => (
              <tr key={u.user_id}>
                <td><Link to={`/admin/users/${u.user_id}`}>{nameOf(u)}</Link>{u.to_verify > 0 && <small className="note">{u.to_verify} bill ki tasdeeq baqi</small>}</td>
                <td>{u.email}{u.phone && <small className="note">{u.phone}</small>}</td>
                <td>{[u.address, u.city].filter(Boolean).join(', ') || '–'}<small className="note">{u.disco} {u.reference_no}</small></td>
                <td className="n">{rs(u.unpaid)}</td>
                <td>{u.oldest_due ? fmtDate(u.oldest_due) : '–'}{u.notice_due && <span className="tag bad due"><BellRing size={17} aria-hidden />Notice ke qabil</span>}</td>
                <td>{u.last_notice_at ? fmtDate(u.last_notice_at) : '–'}</td>
              </tr>))}
            </tbody>
          </Table>{more}</>
        )}
      </div>
    </>
  );
}
