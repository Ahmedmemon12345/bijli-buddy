import { DAYS, fmtTime, weekParts } from '../lib/outage.js';

const clock = (m) => fmtTime(`${Math.floor(m / 60) % 24}:${m % 60}`);
// Hafte ka naqsha: har patti ek din, gehra hissa bijli band.
export default function WeekBars({ outages, today }) {
  const week = weekParts(outages);
  return (
    <div className="week">
      <div className="hours" aria-hidden><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div>
      <ul>{[1, 2, 3, 4, 5, 6, 0].map((d) => (
        <li key={d} className={d === today ? 'today' : ''}>
          <b>{DAYS[d]}</b>
          <div className="day">{week[d].map(([a, b]) => <i key={a} style={{ left: `${(a / 1440) * 100}%`, width: `${((b - a) / 1440) * 100}%` }} title={`${clock(a)} se ${clock(b)}`} />)}</div>
          <span>{week[d].length ? week[d].map(([a, b]) => `${clock(a)} – ${clock(b)}`).join(', ') : 'Bandish nahi'}</span>
        </li>))}
      </ul>
    </div>
  );
}
