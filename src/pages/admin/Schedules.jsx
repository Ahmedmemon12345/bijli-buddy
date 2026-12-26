import { useState } from 'react';
import { MapPin, Trash2, Upload } from 'lucide-react';
import { deleteArea, fetchAreaOutages, importSchedule } from '../../lib/admin.js';
import { useData } from '../../lib/data.jsx';
import { errText, fmtDate, num } from '../../lib/format.js';
import { daysLabel, fmtTime, parseSchedule } from '../../lib/outage.js';
import { Area, Field, Form, toast, Table } from '../../components/ui.jsx';
import { Waiting, useLoad } from './parts.jsx';

const SAMPLE = 'Area, Shehar, Din, Shuru, Khatam, Feeder\nClifton, Karachi, rozana, 07:05, 09:35, Caltex\nGulshan Block 5, Karachi, peer mangal, 6 PM, 7:30 PM';

function Import({ onDone }) {
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  const { rows, errors } = parseSchedule(text);
  const names = new Set(rows.map((r) => `${r.city}|${r.area}`));
  async function onSave() {
    if (errors.length) throw { plain: true, message: 'Pehle neeche likhi hui lines theek karein.' };
    if (!rows.length) throw { plain: true, message: 'Schedule ki kam az kam ek line likhein.' };
    await importSchedule(rows, source);
    toast(`${names.size} area ka schedule save ho gaya.`);
    setText('');
    await onDone();
  }
  return (
    <Form onSave={onSave} submit="Schedule save karein" icon={Upload}>
      <h2><Upload size={22} aria-hidden />Schedule dalein</h2>
      <p className="lead">Apni bijli company ka schedule yahan paste karein, har line mein ek waqt. Feeder marzi se hai: K-Electric har feeder ka alag waqt deta hai. Excel se seedha copy bhi chalega. Jo area pehle se ho us ka purana schedule badal jayega.</p>
      <pre className="login-card">{SAMPLE}</pre>
      <Area label="Schedule" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Area, Shehar, Din, Shuru, Khatam, Feeder" />
      <div className="field"><label><span>Ya CSV file chunein</span><input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={async (e) => { const f = e.target.files[0]; if (f) setText(await f.text()); }} /></label></div>
      <Field label="Schedule kahan se liya" required maxLength={200} value={source} onChange={(e) => setSource(e.target.value)} hint="Users ko nazar aata hai, jaise: K-Electric website, 24 Dec 2026" />
      {text.trim() && <p className="msg good">{num(rows.length)} waqt, {num(names.size)} area samajh aaye.</p>}
      {errors.length > 0 && <ul className="msg bad">{errors.slice(0, 8).map((e) => <li key={e}>{e}</li>)}{errors.length > 8 && <li>aur {errors.length - 8} lines</li>}</ul>}
    </Form>
  );
}

function Slots({ list }) {
  const names = [...new Set(list.map((o) => o.feeder))].sort();
  const rows = (f) => list.filter((o) => o.feeder === f).map((o) => <div key={o.id}>{fmtTime(o.start_time)} – {fmtTime(o.end_time)}, {daysLabel(o.days)}</div>);
  return <>{names.map((f) => (f ? <details key={f} className="feeder-slots"><summary>{f}</summary>{rows(f)}</details> : <div key="all">{rows('')}</div>))}</>;
}

export default function Schedules() {
  const { areas, reload: reloadMine } = useData();
  const { data: outages, error, reload } = useLoad(fetchAreaOutages, 'outages');
  const [ask, setAsk] = useState(null);
  const [problem, setProblem] = useState('');
  const refresh = async () => { await Promise.all([reload(), reloadMine()]); };
  async function drop(a) {
    try { setProblem(''); await deleteArea(a.id); toast(`${a.name} hata diya.`); setAsk(null); await refresh(); } catch (e) { setProblem(errText(e)); }
  }
  return (
    <>
      <h1>Load-shedding schedule</h1>
      <section className="panel"><Import onDone={refresh} /></section>
      <section className="panel"><h2><MapPin size={22} aria-hidden />Areas ({areas.length})</h2>
        {problem && <p className="msg bad" role="alert">{problem}</p>}
        {!outages ? <Waiting error={error} /> : areas.length === 0 ? <p>Abhi koi area nahi. Oopar schedule dalein, phir users apna area chun sakenge.</p> : (
          <Table>
            <thead><tr><th>Area</th><th>Schedule</th><th>Zariya</th><th /></tr></thead>
            <tbody>{areas.map((a) => (
              <tr key={a.id}><td>{a.name}<small className="note">{a.city}</small></td>
                <td><Slots list={outages.filter((o) => o.area_id === a.id)} /></td>
                <td>{a.source || '–'}<small className="note">{fmtDate(a.updated_at)}</small></td>
                <td><span className="row-actions">{ask === a.id ? <>Hata dein?<button className="link danger" onClick={() => drop(a)}>Haan</button><button className="link" onClick={() => setAsk(null)}>Nahi</button></>
                  : <button className="icon-btn danger" title="Hatayein" aria-label={`${a.name} hatayein`} onClick={() => setAsk(a.id)}><Trash2 size={18} /></button>}</span></td></tr>))}
            </tbody>
          </Table>
        )}
      </section>
    </>
  );
}
