import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bell, CircleAlert, CircleCheck, Clock, Mail } from 'lucide-react';
import { emailNotice, fetchAllNotices, fetchNotice } from '../../lib/admin.js';
import { fmtDate, noticeNo, rs } from '../../lib/format.js';
import { Empty, toast, Table } from '../../components/ui.jsx';
import NoticeReport from '../../components/NoticeReport.jsx';
import { Waiting, useLoad } from './parts.jsx';

function EmailState({ n }) {
  if (n.email_status === 'sent') return <span className="tag good"><CircleCheck size={18} aria-hidden />Bhej di</span>;
  if (n.email_status === 'failed') return <><span className="tag bad"><CircleAlert size={18} aria-hidden />Nahi gayi</span><small className="note">{n.email_error}</small></>;
  return <span className="tag"><Clock size={18} aria-hidden />{n.email_status === 'sending' ? 'Ja rahi hai' : 'Intezar mein'}</span>;
}

export function AdminNotices() {
  const { data: notices, error, reload } = useLoad(fetchAllNotices, 'all');
  const [busy, setBusy] = useState(null);
  async function resend(n) {
    setBusy(n.id);
    toast(await emailNotice(n.id));
    await reload();
    setBusy(null);
  }
  return (
    <>
      <h1>Notices</h1>
      {!notices ? <Waiting error={error} /> : notices.length === 0 ? <Empty icon={Bell}>Abhi koi notice nahi gaya. User ke page se notice bhejein, ya system khud bhej dega jab bill zyada arsa late ho.</Empty> : (
        <Table>
          <thead><tr><th>Notice</th><th>User</th><th>Tareekh</th><th className="n">Raqam</th><th>Kis ne bheja</th><th>User ne dekha</th><th>Email</th><th /></tr></thead>
          <tbody>{notices.map((n) => (
            <tr key={n.id}>
              <td><Link to={`/admin/notices/${n.id}`}>{noticeNo(n.id)}</Link></td>
              <td><Link to={`/admin/users/${n.user_id}`}>{n.recipient.name || n.recipient.email}</Link></td>
              <td>{fmtDate(n.created_at)}</td><td className="n">{rs(n.total)}</td><td>{n.created_by ? 'Admin' : 'System'}</td>
              <td>{n.read_at ? fmtDate(n.read_at) : 'Abhi nahi'}</td><td><EmailState n={n} /></td>
              <td>{['pending', 'failed'].includes(n.email_status) && <button className="chip" disabled={busy !== null} onClick={() => resend(n)}><Mail size={16} aria-hidden />{busy === n.id ? 'Ja rahi hai…' : 'Email bhejein'}</button>}</td>
            </tr>))}
          </tbody>
        </Table>
      )}
    </>
  );
}

export function AdminNotice() {
  const { id } = useParams();
  const { data, error } = useLoad(() => fetchNotice(id), id);
  return (
    <>
      <p className="no-print"><Link className="with-icon" to="/admin/notices"><ArrowLeft size={19} aria-hidden />Sab notices par wapas</Link></p>
      {data ? <NoticeReport notice={data} /> : <Waiting error={error} />}
    </>
  );
}
