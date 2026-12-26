import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, CircleCheck, MessageSquareWarning, OctagonAlert, Phone, RotateCcw, Send } from 'lucide-react';
import { GUIDE } from '../lib/guide.js';
import { useData } from '../lib/data.jsx';
import { AreaLive } from '../components/Complaint.jsx';
import { fmtTime, upcoming } from '../lib/outage.js';
import { useNow } from '../lib/remind.js';

const LOOK = { hal: CircleCheck, shikayat: MessageSquareWarning, khatra: OctagonAlert };

function ScheduleNow({ outages }) {
  const now = useNow();
  const off = upcoming(outages, now).find((o) => o.start <= now);
  return <p className="lead">{outages.length === 0 ? 'Aapne abhi area ya schedule nahi chuna.' : off ? `Schedule ke mutabiq abhi bijli band hai, ${fmtTime(off.end)} tak.` : 'Schedule ke mutabiq abhi bijli aani chahiye.'}</p>;
}

export default function Guide() {
  const { areas, settings, outages } = useData();
  const [params, setParams] = useSearchParams();
  const first = GUIDE.start.options[params.get('masla')];
  // Ab tak ke jawab: [sawal ki key, jawab]
  const [path, setPath] = useState(first ? [['start', first[0]]] : []);
  const navigate = useNavigate();
  const [lastKey, lastAnswer] = path.at(-1) ?? [];
  const key = lastKey ? GUIDE[lastKey].options.find(([l]) => l === lastAnswer)[1] : 'start';
  const step = GUIDE[key];
  const area = areas.find((a) => a.id === settings.area_id);
  const Icon = LOOK[step.type];
  const go = (list) => { setPath(list); if (params.size) setParams({}, { replace: true }); window.scrollTo(0, 0); };
  const report = () => navigate('/shikayat', { state: { kind: step.kind, checks: [...path.map(([k, a]) => `${GUIDE[k].ask} ${a}`), `Natija: ${step.title}`].join('\n').slice(0, 600) } });
  return (
    <>
      <div><h1>Masla hal karein</h1><p className="sub">Chand sawalon ke jawab dein. Khud theek ho sakta hoga to tareeqa milega, warna shikayat admin ko chali jayegi.</p></div>
      <div className="guide">
        <section className={`panel guide-step ${step.type ?? ''}`} aria-live="polite">
          {step.type ? (
            <>
              <h2><Icon size={28} aria-hidden />{step.title}</h2>
              <ol className="todo">{step.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              {step.type === 'khatra' && <div className="chips"><a className="btn danger" href="tel:1122"><Phone size={19} aria-hidden />1122 emergency</a><a className="btn danger" href="tel:118"><Phone size={19} aria-hidden />118 bijli company</a></div>}
              {step.link && <p><Link to={step.link[0]}>{step.link[1]}</Link></p>}
              <div className="chips">
                <button className={step.type === 'hal' ? 'btn quiet' : 'btn'} onClick={report}><Send size={19} aria-hidden />Shikayat bhejein</button>
                {step.type === 'hal' && <Link className="btn" to="/"><CircleCheck size={19} aria-hidden />Masla hal ho gaya</Link>}
              </div>
            </>
          ) : (
            <>
              <h2>{step.ask}</h2>
              {step.note && <p className="lead">{step.note}</p>}
              {step.area && <ScheduleNow outages={outages} />}
              {step.area && area && <AreaLive area={area} />}
              <ul className="answers">{step.options.map(([label]) => (
                <li key={label}><button onClick={() => go([...path, [key, label]])}><span>{label}</span><ChevronRight size={20} aria-hidden /></button></li>))}</ul>
            </>
          )}
          {path.length > 0 && <div className="guide-nav"><button className="link" onClick={() => go(path.slice(0, -1))}><ArrowLeft size={17} aria-hidden />Pichla sawal</button><button className="link" onClick={() => go([])}><RotateCcw size={16} aria-hidden />Dobara shuru</button></div>}
        </section>
        {path.length > 0 && (
          <aside className="trail"><h2>Aapke jawab</h2>
            <ol>{path.map(([k, a]) => <li key={k}><small>{GUIDE[k].ask}</small>{a}</li>)}</ol></aside>
        )}
      </div>
      <p className="fine">Taar giri ho, aag lagi ho ya kisi ko jhatka laga ho to app ka intezar na karein: 1122 ya 118 par call karein.</p>
    </>
  );
}
