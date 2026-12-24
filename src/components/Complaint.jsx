import { CircleCheck, CircleX, Clock, Hammer, MapPin, Phone, UserCheck, Zap, ZapOff } from 'lucide-react';
import { complaintNo } from '../lib/complaints.js';
import { fmtDate } from '../lib/format.js';
import { fmtTime } from '../lib/outage.js';

export const when = (iso) => `${fmtDate(iso)}, ${fmtTime(new Date(iso))}`;
const STATUS = {
  new: ['Nayi', Clock, ''], accepted: ['Qabool', UserCheck, 'blue'], working: ['Kaam jari', Hammer, 'amber'],
  done: ['Hal ho gayi', CircleCheck, 'good'], cancelled: ['Wapas li', CircleX, ''],
};
export function ComplaintStatus({ status }) {
  const [label, Icon, tone] = STATUS[status];
  return <span className={`tag pill ${tone}`}><Icon size={17} aria-hidden />{label}</span>;
}

const STEPS = ['new', 'accepted', 'working', 'done'];
function Progress({ status }) {
  const at = STEPS.indexOf(status);
  if (at < 0) return null;
  return <ol className="progress" aria-label={`Status: ${STATUS[status][0]}`}>{STEPS.map((s, i) => <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{STATUS[s][0]}</li>)}</ol>;
}

const BY = { user: 'User', electrician: 'Electrician', admin: 'Admin' };
// Ek shikayat ka card. `forStaff` par user ka raabta, warna electrician ka.
export function ComplaintCard({ complaint: c, forStaff, showArea, children }) {
  const events = [...(c.events ?? [])].sort((a, b) => a.id - b.id);
  const last = events.filter((e) => e.note && e.by_role !== 'user').at(-1);
  return (
    <article className="panel complaint">
      <header>
        <div><h2>{c.kind}</h2><p className="sub">{complaintNo(c.id)}, {when(c.created_at)}{showArea && `, ${c.area_name}`}</p></div>
        <ComplaintStatus status={c.status} />
      </header>
      <Progress status={c.status} />
      {c.detail && <p>{c.detail}</p>}
      {forStaff ? (
        <p className="contact"><b>{c.name || 'User'}</b>{c.phone && <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden />{c.phone}</a>}{c.address && <span><MapPin size={17} aria-hidden />{c.address}</span>}</p>
      ) : c.assigned_name && (
        <p className="contact"><span><UserCheck size={17} aria-hidden />Electrician: <b>{c.assigned_name}</b></span>{c.assigned_phone && <a href={`tel:${c.assigned_phone.replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden />{c.assigned_phone}</a>}</p>
      )}
      {c.eta && <p className="eta"><Clock size={17} aria-hidden />Hal hone ka andaza: {when(c.eta)}</p>}
      {last && <blockquote>{last.note}<small>{BY[last.by_role]} {last.by_name}, {when(last.created_at)}</small></blockquote>}
      {events.length > 1 && (
        <details className="extra"><summary>Poora record ({events.length})</summary>
          <ul className="events">{events.map((e) => <li key={e.id}><b>{STATUS[e.status][0]}</b> {BY[e.by_role]} {e.by_name}<small className="note">{when(e.created_at)}{e.note && `: ${e.note}`}</small></li>)}</ul></details>
      )}
      {children && <div className="chips">{children}</div>}
    </article>
  );
}

const LIVE = { normal: ['Bijli mamool par hai', Zap], outage: ['Bijli band hai', ZapOff], working: ['Marammat ka kaam jari hai', Hammer] };
export function AreaLive({ area }) {
  const [label, Icon] = LIVE[area.live_status];
  return (
    <section className={`live ${area.live_status}`}>
      <Icon size={30} aria-hidden />
      <div><h2>{area.name}: {label}</h2>
        <p>{area.live_note}{area.live_note && '. '}{area.live_eta && `Theek hone ka andaza ${when(area.live_eta)}. `}
          <small>{area.live_at ? `Electrician ki ittila${area.live_by.trim() && ` (${area.live_by.trim()})`}, ${when(area.live_at)}` : 'Electrician ne abhi koi ittila nahi di'}</small></p></div>
    </section>
  );
}
