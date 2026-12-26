import { CircleCheck, CircleX, Clock, Hammer, Inbox, MapPin, Phone, Send, Siren, Star, UserCheck, Zap, ZapOff } from 'lucide-react';
import { complaintNo, isUrgent } from '../lib/complaints.js';
import { fmtDate } from '../lib/format.js';
import { fmtTime } from '../lib/outage.js';

export const when = (iso) => `${fmtDate(iso)}, ${fmtTime(new Date(iso))}`;
const STATUS = {
  new: ['Nayi', Inbox, ''], assigned: ['Bhej di', Send, 'blue'], accepted: ['Qabool', UserCheck, 'blue'], working: ['Kaam jari', Hammer, 'amber'],
  done: ['Hal ho gayi', CircleCheck, 'good'], cancelled: ['Wapas li', CircleX, ''],
};
export function ComplaintStatus({ status }) {
  const [label, Icon, tone] = STATUS[status];
  return <span className={`tag pill ${tone}`}><Icon size={17} aria-hidden />{label}</span>;
}

export const Urgent = ({ complaint }) => isUrgent(complaint) && <span className="tag pill bad"><Siren size={16} aria-hidden />Zaroori</span>;
export const Stars = ({ value }) => <span className="stars" role="img" aria-label={`5 mein se ${value}`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={17} fill={n <= value ? 'currentColor' : 'none'} aria-hidden />)}</span>;

// Shikayat ka safar bijli ki line ki tarah: jahan tak kaam pohancha, wahan tak line roshan.
const STEPS = [['new', 'Admin'], ['assigned', 'Bhej di'], ['accepted', 'Qabool'], ['working', 'Kaam'], ['done', 'Hal']];
export function Feeder({ status }) {
  const at = STEPS.findIndex(([s]) => s === status);
  if (at < 0) return null;
  return (
    <ol className="feeder" aria-label={`Status: ${STATUS[status][0]}`}>{STEPS.map(([s, label], i) => {
      const Icon = STATUS[s][1];
      return <li key={s} className={`${i <= at ? 'on' : ''}${i === at && s !== 'done' ? ' now' : ''}`} aria-current={i === at ? 'step' : undefined}><i><Icon size={17} aria-hidden /></i>{label}</li>;
    })}</ol>
  );
}

const BY = { user: 'User', electrician: 'Electrician', admin: 'Admin', agent: 'Agent' };
// Ek shikayat ka card. `forStaff` par user ka raabta, warna electrician ka.
export function ComplaintCard({ complaint: c, forStaff, showArea, showMan, children }) {
  const events = [...(c.events ?? [])].sort((a, b) => a.id - b.id);
  const last = events.filter((e) => e.note && e.by_role !== 'user').at(-1);
  return (
    <article className="panel complaint">
      <header>
        <div><h2>{c.kind}</h2><p className="sub">{complaintNo(c.id)}, {when(c.created_at)}{showArea && `, ${c.area_name}`}</p></div>
        <span className="states"><Urgent complaint={c} /><ComplaintStatus status={c.status} /></span>
      </header>
      <Feeder status={c.status} />
      {c.detail && <p>{c.detail}</p>}
      {forStaff ? (
        <p className="contact"><b>{c.name || 'User'}</b>{c.phone && <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden />{c.phone}</a>}{c.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`} target="_blank" rel="noreferrer"><MapPin size={17} aria-hidden />{c.address}</a>}</p>
      ) : c.assigned_name && (
        <p className="contact"><span><UserCheck size={17} aria-hidden />Electrician: <b>{c.assigned_name}</b></span>{c.assigned_phone && <a href={`tel:${c.assigned_phone.replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden />{c.assigned_phone}</a>}</p>
      )}
      {showMan && c.assigned_name && <p className="contact"><span><UserCheck size={17} aria-hidden />Kaam <b>{c.assigned_name}</b> ke paas</span></p>}
      {c.checks && <details className="extra"><summary>User ne pehle kya dekha</summary><p className="checks">{c.checks}</p></details>}
      {c.eta && <p className="eta"><Clock size={17} aria-hidden />Hal hone ka andaza: {when(c.eta)}</p>}
      {last && <blockquote>{last.note}<small>{BY[last.by_role]} {last.by_name}, {when(last.created_at)}</small></blockquote>}
      {c.rating && <p className="contact"><Stars value={c.rating} />{c.feedback}</p>}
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
          <small>{area.live_at ? `Team ki ittila${area.live_by.trim() && ` (${area.live_by.trim()})`}, ${when(area.live_at)}` : 'Team ne abhi koi ittila nahi di'}</small></p></div>
    </section>
  );
}
