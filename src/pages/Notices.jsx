import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bell, BellRing } from 'lucide-react';
import { fmtDate, noticeNo, rs } from '../lib/format.js';
import { useData } from '../lib/data.jsx';
import { Empty } from '../components/ui.jsx';
import NoticeReport from '../components/NoticeReport.jsx';

export function NoticeList() {
  const { notices } = useData();
  return (
    <>
      <h1>Notices</h1>
      {notices.length === 0 ? <Empty icon={Bell}>Koi notice nahi. Bill zyada arsa baqi rahe to admin ka notice yahan aur aapki email par aata hai.</Empty> : (
        <ul className="notice-list">{[...notices].reverse().map((n) => (
          <li key={n.id} className={n.read_at ? '' : 'new'}>
            {n.read_at ? <Bell size={24} aria-hidden /> : <BellRing size={24} aria-label="Naya" />}
            <div><Link to={`/notices/${n.id}`}>{rs(n.total)} ke baqi bills ka notice</Link>
              <p>{noticeNo(n.id)}, {fmtDate(n.created_at)}. {fmtDate(n.pay_by)} tak jama karein.</p></div>
          </li>))}
        </ul>
      )}
    </>
  );
}

export function NoticePage() {
  const { id } = useParams();
  const { notices, markNoticeRead } = useData();
  const notice = notices.find((n) => String(n.id) === id);
  const unread = notice && !notice.read_at;
  useEffect(() => { if (unread) markNoticeRead(notice.id).catch(() => {}); }, [unread]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="no-print"><Link className="with-icon" to="/notices"><ArrowLeft size={19} aria-hidden />Sab notices par wapas</Link></p>
      {notice ? <NoticeReport notice={notice} /> : <p>Yeh notice nahi mila.</p>}
    </>
  );
}
