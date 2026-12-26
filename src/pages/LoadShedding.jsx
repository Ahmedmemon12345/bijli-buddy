import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, CalendarPlus, Clock, MapPin, Plus, Trash2, Zap, ZapOff } from 'lucide-react';
import { useData } from '../lib/data.jsx';
import { downloadFile, errText, fmtDate } from '../lib/format.js';
import { DAYS, daysLabel, fmtTime, minutesOf, span, toCalendar, upcoming } from '../lib/outage.js';
import { canNotify, useNow } from '../lib/remind.js';
import { Dialog, Empty, Field, Form, toast } from '../components/ui.jsx';
import { AreaLive } from '../components/Complaint.jsx';
import WeekBars from '../components/WeekBars.jsx';

function OwnForm({ onDone }) {
  const { save, settings } = useData();
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [f, setF] = useState({ start: '', end: '' });
  async function onSave() {
    if (!days.length) throw { plain: true, message: 'Kam az kam ek din chunein.' };
    if (f.start === f.end) throw { plain: true, message: 'Shuru aur khatam ka waqt alag hona chahiye.' };
    await save('outages', { user_id: settings.user_id, days: [...days].sort(), start_time: f.start, end_time: f.end });
    toast('Waqt save ho gaya.');
    onDone();
  }
  return (
    <Form onSave={onSave} submit="Waqt save karein">
      <fieldset className="days"><legend>Kin dinon mein</legend>
        <div className="chips">{[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <button key={d} type="button" className="chip" aria-pressed={days.includes(d)} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{DAYS[d]}</button>))}</div>
      </fieldset>
      <div className="grid2">
        <Field label="Bijli jati hai" type="time" required value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
        <Field label="Bijli aati hai" type="time" required value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
      </div>
    </Form>
  );
}

const BEFORE = /motor|pump|istri|iron|wash|geyser/i;

export default function LoadShedding() {
  const { settings, areas, feeders, outages, appliances, saveSettings, remove } = useData();
  const now = useNow();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [permission, setPermission] = useState(canNotify);
  const area = areas.find((a) => a.id === settings.area_id);
  const own = outages.filter((o) => o.user_id);
  const list = upcoming(outages, now);
  const current = list[0]?.start <= now ? list[0] : null;
  const next = current ? list[1] : list[0];
  const weekly = outages.reduce((s, o) => s + minutesOf(o) * o.days.length, 0);
  const jobs = appliances.filter((a) => BEFORE.test(a.name)).map((a) => a.name);
  const cities = [...new Set(areas.map((a) => a.city))].sort();

  async function set(change) {
    try { setError(''); await saveSettings({ user_id: settings.user_id, ...change }); toast('Save ho gaya.'); }
    catch (e) { setError(errText(e)); }
  }
  return (
    <>
      <h1>Load-shedding</h1>
      <div className="grid2 pickers">
        <label className="field select"><span>Aapka area</span>
          <select value={settings.area_id ?? ''} onChange={(e) => set({ area_id: e.target.value ? Number(e.target.value) : null, feeder: '' })}>
            <option value="">{areas.length ? 'Area chunein' : 'Admin ne abhi koi area nahi dala'}</option>
            {cities.map((c) => <optgroup key={c} label={c || 'Doosre'}>{areas.filter((a) => a.city === c).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}
          </select></label>
        {feeders.length > 0 && <label className="field select"><span>Aapka feeder</span>
          <select value={settings.feeder} onChange={(e) => set({ feeder: e.target.value })}>
            <option value="">{settings.feeder && !feeders.includes(settings.feeder) ? 'Dobara chunein' : 'Chuna nahi, ya list mein nahi'}</option>
            {feeders.map((f) => <option key={f}>{f}</option>)}</select>
          <small>Feeder ka naam bill ke oopar ya KE Live app mein &quot;Power&quot; par likha hota hai</small></label>}
        <label className="field select"><span>Kitni der pehle yaad dilayein</span>
          <select value={settings.remind_minutes} onChange={(e) => set({ remind_minutes: Number(e.target.value) })}>
            {[5, 15, 30, 60].map((m) => <option key={m} value={m}>{m} minute pehle</option>)}<option value={0}>Yaad na dilayein</option>
          </select></label>
      </div>
      {error && <p className="msg bad" role="alert">{error}</p>}
      {area && <><AreaLive area={area} /><p className="fine">Schedule ke ilawa bijli gayi ho to <Link to="/madad?masla=0">masla hal karein ya shikayat bhejein</Link>.</p></>}

      {outages.length === 0 ? (
        <Empty icon={ZapOff} action={<button className="btn" onClick={() => setAdding(true)}><Plus size={19} aria-hidden />Apna waqt likhein</button>}>
          {area && feeders.length > 0 ? 'Oopar apna feeder chunein to uska waqt nazar aayega. Feeder list mein na ho to is schedule mein us ki load-shedding nahi likhi; phir bhi bijli jati ho to waqt khud likh lein.' : 'Apna area chunein. Area list mein na ho to jis waqt aapke ghar bijli jati hai woh khud likh lein.'}
        </Empty>
      ) : (
        <>
          <section className={`plate power ${current ? 'off' : ''}`}>
            {current ? <ZapOff size={44} aria-hidden /> : <Zap size={44} fill="currentColor" aria-hidden />}
            <div>
              <h2>{current ? `Schedule ke mutabiq bijli band hai, ${fmtTime(current.end)} par aayegi` : 'Schedule ke mutabiq bijli aani chahiye'}</h2>
              <p>{current ? `${span(current.end - now)} baqi.` : ''} {next && `${current ? 'Us ke baad' : 'Agli bandish'} ${DAYS[next.start.getDay()]} ${fmtTime(next.start)} se ${fmtTime(next.end)} tak${current ? '' : `, ${span(next.start - now)} baad`}.`}</p>
              {!current && jobs.length > 0 && next && <p>Us se pehle kar lein: {jobs.join(', ')}.</p>}
            </div>
          </section>
          <div className="chips">
            {settings.remind_minutes > 0 && permission === 'default' && <button className="btn" onClick={async () => setPermission(await Notification.requestPermission())}><BellRing size={19} aria-hidden />Notification chalu karein</button>}
            <button className="btn quiet" onClick={() => downloadFile('load-shedding.ics', toCalendar(outages, settings.remind_minutes, new Date()), 'text/calendar')}><CalendarPlus size={19} aria-hidden />Calendar mein dalein</button>
          </div>
          <p className="fine">
            {permission === 'denied' && 'Browser ne notification band ki hui hai; browser ki settings se is site ko ijazat dein. '}
            Notification tab aati hai jab app khuli ho, chahe peeche ho. App band ho tab bhi yaad dilane ke liye schedule calendar mein dal lein: us mein alarm hota hai.
          </p>
          <section className="panel">
            <h2><Clock size={22} aria-hidden />Hafte ka schedule</h2>
            <WeekBars outages={outages} today={now.getDay()} />
            <p className="fine">Hafte mein kul {Math.round(weekly / 6) / 10} ghante. {area && <><MapPin size={16} aria-hidden /> {area.name}{settings.feeder && `, feeder ${settings.feeder}`}{area.city && `, ${area.city}`}. {area.source && `Zariya: ${area.source}. `}Aakhri tabdeeli {fmtDate(area.updated_at)}.</>} Asal waqt badal sakta hai.</p>
          </section>
        </>
      )}
      <section className="panel">
        <div className="head"><h2>Mere ghar ka apna waqt</h2><button className="btn quiet" onClick={() => setAdding(true)}><Plus size={19} aria-hidden />Waqt likhein</button></div>
        {own.length === 0 ? <p>Area ke schedule ke ilawa bijli jati ho to yahan likhein. Yeh sirf aapko aur admin ko nazar aata hai.</p> : (
          <ul className="slots">{own.map((o) => (
            <li key={o.id}><span><b>{fmtTime(o.start_time)} – {fmtTime(o.end_time)}</b> {daysLabel(o.days)}</span>
              <button className="icon-btn danger" aria-label={`${fmtTime(o.start_time)} wala waqt hatayein`} title="Hatayein" onClick={() => remove('outages', o.id).then(() => toast('Waqt hata diya.'), (e) => setError(errText(e)))}><Trash2 size={18} /></button></li>))}
          </ul>
        )}
      </section>
      {adding && <Dialog title="Load-shedding ka waqt" onClose={() => setAdding(false)}><OwnForm onDone={() => setAdding(false)} /></Dialog>}
    </>
  );
}
