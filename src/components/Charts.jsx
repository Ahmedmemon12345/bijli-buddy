import { useState } from 'react';

// 0 se oopar tak saaf hindse: 5, 10, 15 ya 5,000, 10,000 ...
function ticksFor(max) {
  const raw = Math.max(max, 1) / 4;
  const unit = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * unit >= raw) * unit;
  const count = Math.ceil(Math.max(max, 1) / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

export function Columns({ data, unit, format, limit, limitLabel }) {
  const [active, setActive] = useState(null);
  const ticks = ticksFor(Math.max(limit ?? 0, ...data.map((d) => d.value)));
  const top = ticks.at(-1);
  const pct = (v) => `${(v / top) * 100}%`;
  const every = Math.ceil(data.length / 6); // chote screen par bhi labels na takrayein
  return (
    <figure className="chart">
      {limit != null && <p className="legend"><span><i className="limit" />{limitLabel}</span></p>}
      <div className="plot">
        <div className="axis" aria-hidden>
          {ticks.map((t) => <span key={t} style={{ bottom: pct(t) }}>{t.toLocaleString('en-PK')}</span>)}
          <b>{ticks.map((t) => t.toLocaleString('en-PK')).reduce((a, b) => (b.length > a.length ? b : a))}</b>
        </div>
        <ol onMouseLeave={() => setActive(null)}>
          {ticks.map((t) => <li key={`t${t}`} className="grid" style={{ bottom: pct(t) }} aria-hidden />)}
          {data.map((d, i) => (
            <li key={d.label} className="col" tabIndex={0} aria-label={`${d.label}: ${format(d.value)} ${unit}`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <i style={{ height: pct(d.value) }} />
              {(data.length - 1 - i) % every === 0 && <span>{d.label}</span>}
              {active === i && (
                <div className={`tip${i < data.length / 3 ? ' left' : i >= (data.length * 2) / 3 ? ' right' : ''}`} style={{ bottom: `min(${pct(d.value)}, 78%)` }}>
                  <b>{format(d.value)}</b> {unit}<br />{d.label}
                </div>
              )}
            </li>
          ))}
          {limit != null && <li className="limit-line" style={{ bottom: pct(limit) }} aria-hidden />}
        </ol>
      </div>
    </figure>
  );
}
