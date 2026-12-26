import { Link } from 'react-router-dom';
import { BellRing, ChevronRight, CircleCheck, Circle, LifeBuoy, OctagonAlert, PiggyBank, Plug, TriangleAlert, ZapOff } from 'lucide-react';
import { billState, calcBill, dueOf, payable, daysBetween, forecast, nextSlab, sortReadings, todayISO, withUnits } from '../lib/calc.js';
import { fmtDate, fmtMonth, num, num1, rs } from '../lib/format.js';
import { DAYS, fmtTime, span, upcoming } from '../lib/outage.js';
import { useNow } from '../lib/remind.js';
import { applianceBill, savingTips } from '../lib/savings.js';
import { useData } from '../lib/data.jsx';
import { Register } from '../components/ui.jsx';
import ReadingForm from '../components/ReadingForm.jsx';
import SlabStairs from '../components/SlabStairs.jsx';
import { AreaLive, ComplaintStatus, Feeder } from '../components/Complaint.jsx';
import { isOpen } from '../lib/complaints.js';
import { GUIDE } from '../lib/guide.js';
import AreaTeam from '../components/AreaTeam.jsx';
import { Columns } from '../components/Charts.jsx';

function alertsFor({ settings, slabs, bills, last, f, bill, today }) {
  const out = [];
  for (const b of bills.filter((x) => ['late', 'due'].includes(billState(x, today)))) {
    const left = daysBetween(today, dueOf(b));
    if (left < 0) out.push(['bad', `${fmtMonth(b.bill_month)} ka bill (${rs(payable(b, today))}) ${-left} din late hai.`]);
    else if (left <= 5) out.push(['warn', `${fmtMonth(b.bill_month)} ka bill (${rs(b.amount)}) ${left === 0 ? 'aaj' : `${left} din mein`} jama karna hai.`]);
  }
  if (bill && settings.monthly_budget && bill.total > settings.monthly_budget)
    out.push(['bad', `Is raftaar se bill budget se ${rs(bill.total - settings.monthly_budget)} oopar jayega.`]);
  if (bill && settings.is_protected && !bill.isProtected)
    out.push(['bad', 'Andaza 200 units se oopar hai. Protected rate khatam ho sakta hai aur agle 6 mahine asar rahega.']);
  if (bill && f.projected > 0) {
    const n = nextSlab(f.projected, settings, slabs);
    if (n && n.left <= 25)
      out.push(['warn', `Andaza ${n.limit} units ki had ke qareeb hai (${n.left} units baqi). Had paar karte hi bill ${rs(n.jump)} barh jayega.`]);
  }
  const old = settings.is_protected && [...bills].slice(-6).find((b) => b.units > 200);
  if (old) out.push(['warn', `${fmtMonth(old.bill_month)} mein ${old.units} units the. 200 se zyada par ghar protected nahi rehta; Settings mein check karein.`]);
  if (last && daysBetween(last.reading_date, today) > 7)
    out.push(['warn', `Aakhri reading ${daysBetween(last.reading_date, today)} din purani hai. Nayi reading se andaza behtar hoga.`]);
  return out;
}

// Naye user ke liye pehle kaam. Sab ho jayein to yeh hat jata hai.
function FirstSteps({ settings, readings, bills }) {
  const steps = [
    [settings.address !== '' && settings.phone !== '', '/settings', 'Settings mein apna pata aur phone likhein'],
    [settings.monthly_budget !== null, '/settings', 'Settings mein apna load aur budget likhein'],
    [readings.length >= 2, '/readings', 'Do alag dinon ki meter reading likhein'],
    [bills.length >= 1, '/bills', 'Pichla bill likhein'],
  ];
  if (steps.every(([done]) => done)) return null;
  return (
    <section className="steps">
      <h2>Shuru karne ke liye</h2>
      <ul>{steps.map(([done, to, text]) => (
        <li key={text}>{done ? <CircleCheck size={22} aria-label="Ho gaya" /> : <Circle size={22} aria-label="Baqi" />}{done ? <s>{text}</s> : <Link to={to}>{text}</Link>}</li>
      ))}</ul>
    </section>
  );
}

// App ka asal rasta: bijli kab jayegi, machines ka bill kitna, paisa kahan bachega.
function ThreeSteps({ outages, appliances, settings, slabs }) {
  const now = useNow();
  const list = upcoming(outages, now);
  const off = list[0]?.start <= now ? list[0] : null;
  const tip = savingTips(appliances, settings, slabs)[0];
  const steps = [
    ['/load-shedding', ZapOff, 'Load-shedding',
      off ? `Band, ${fmtTime(off.end)} tak` : list[0] ? `${DAYS[list[0].start.getDay()]} ${fmtTime(list[0].start)}` : settings.area_id ? 'Feeder chunein' : 'Area chunein',
      off ? `${span(off.end - now)} baqi` : list[0] ? `${span(list[0].start - now)} baad bijli jayegi` : 'Schedule aur reminder ke liye'],
    ['/appliances', Plug, 'Machines ka bill', appliances.length ? rs(applianceBill(appliances, settings, slabs).total) : 'Machines likhein', appliances.length ? 'har mahine ka andaza' : 'Mahine ka bill nikalne ke liye'],
    ['/bachat', PiggyBank, 'Sab se bari bachat', tip ? rs(tip.saving) : '–', tip ? tip.title : 'Machines likhne ke baad'],
  ];
  return (
    <ol className="flow">{steps.map(([to, Icon, title, value, note]) => (
      <li key={to}><Link to={to}><Icon size={26} aria-hidden /><span>{title}</span><b>{value}</b><small>{note}</small></Link></li>))}
    </ol>
  );
}

// Masla ho to seedha guide ke us sawal par.
function Help() {
  return (
    <section className="help"><h2><LifeBuoy size={24} aria-hidden />Bijli ka masla hai?</h2>
      <ul>{GUIDE.start.options.map(([label], i) => <li key={label}><Link to={`/madad?masla=${i}`}>{label}<ChevronRight size={18} aria-hidden /></Link></li>)}</ul></section>
  );
}

function BudgetBar({ total, budget }) {
  const part = Math.round((total / budget) * 100);
  return (
    <div className="budget">
      <p><span>Budget {rs(budget)}</span><b>{part}%</b></p>
      <div className={part > 100 ? 'over' : ''}><i style={{ width: `${Math.min(100, part)}%` }} /></div>
    </div>
  );
}

export default function Dashboard() {
  const data = useData();
  const { settings, slabs, readings, bills, notices, areas, complaints, info } = data;
  const area = areas.find((a) => a.id === settings.area_id);
  const active = complaints.find(isOpen);
  const unread = notices.filter((n) => !n.read_at);
  const today = todayISO();
  const last = sortReadings(readings).at(-1);
  const f = forecast(readings, today, settings.billing_day);
  const bill = f.projected === null ? null : calcBill(f.projected, settings, slabs);
  const alerts = alertsFor({ ...data, last, f, bill, today });
  const daily = withUnits(readings).filter((r) => r.perDay !== null).slice(-14)
    .map((r) => ({ label: fmtDate(r.reading_date).slice(0, -5), value: Math.round(r.perDay * 10) / 10 }));
  const months = bills.slice(-12).map((b) => ({ label: fmtMonth(b.bill_month), value: b.amount }));

  return (
    <>
      <div><h1>Assalam-o-Alaikum{settings.full_name.trim() && `, ${settings.full_name.trim()}`}</h1>
        <p className="sub">{DAYS[new Date().getDay()]}, {fmtDate(today)}. Aapke ghar ki bijli ka hisaab.</p></div>
      {area && area.live_status !== 'normal' && <AreaLive area={area} />}
      {active ? <Link className="panel open-complaint" to="/shikayat"><span className="ticket-top"><span>Aapki shikayat: <b>{active.kind}</b>{active.assigned_name && `, electrician ${active.assigned_name}`}</span><ComplaintStatus status={active.status} /></span><Feeder status={active.status} /></Link> : <Help />}
      <ThreeSteps {...data} />
      <AreaTeam info={info} />
      {unread.length > 0 && (
        <p className="notice-call"><BellRing size={24} aria-hidden /><span>Admin ne {rs(unread.at(-1).total)} ke baqi bills ka notice bheja hai.</span><Link className="btn" to={`/notices/${unread.at(-1).id}`}>Notice dekhein</Link></p>
      )}
      {alerts.length > 0 && (
        <ul className="alerts">{alerts.map(([k, t]) => <li key={t} className={k}>{k === 'bad' ? <OctagonAlert size={21} aria-label="Khabardar" /> : <TriangleAlert size={21} aria-label="Dhyan dein" />}<span>{t}</span></li>)}</ul>
      )}
      <FirstSteps settings={settings} readings={readings} bills={bills} />
      <div className="meter-row">
        <section className="plate">
          <h2>Meter</h2>
          <Register value={last?.reading ?? 0} />
          <p>{last ? `Aakhri reading ${fmtDate(last.reading_date)}` : 'Abhi koi reading nahi. Meter dekh kar pehli reading likhein.'}</p>
          {bill && (
            <dl>
              <div><dt>Is mahine ka andaza</dt><dd>{rs(bill.total)}</dd></div>
              <div><dt>Rozana ausat</dt><dd>{num1(f.perDay)} units</dd></div>
              <div><dt>Mahine ke units</dt><dd>{num(f.projected)}</dd></div>
            </dl>
          )}
          {bill && settings.monthly_budget > 0 && <BudgetBar total={bill.total} budget={settings.monthly_budget} />}
        </section>
        <section className="entry panel">
          <h2>Aaj ki reading</h2>
          <ReadingForm />
        </section>
      </div>

      <section className="panel">
        <h2>Slab ki seerhi</h2>
        {bill ? (
          <>
            <p className="lead">
              {fmtDate(f.cycle.start)} se {fmtDate(f.cycle.end)} tak lagbhag {num(f.projected)} units banenge
              {f.stale && ' (pichle dinon ke ausat se, kyun ke is cycle ki reading abhi nahi)'}.
            </p>
            <SlabStairs used={f.used} projected={f.projected} settings={settings} slabs={slabs} />
          </>
        ) : <p className="lead">Do alag dinon ki readings ke baad yahan mahine ka andaza aur slab nazar aayega.</p>}
      </section>

      <div className="cols">
        <section className="panel">
          <h2>Rozana units</h2>
          {daily.length ? <Columns data={daily} unit="units per din" format={num1} /> : <p>Doosri reading ke baad chart banega.</p>}
        </section>
        <section className="panel">
          <h2>Mahana bill</h2>
          {months.length
            ? <Columns data={months} unit="bill" format={rs} limit={settings.monthly_budget} limitLabel={settings.monthly_budget && `Budget ${rs(settings.monthly_budget)}`} />
            : <p>Abhi koi bill nahi. <Link to="/bills">Pehla bill likhein</Link>.</p>}
        </section>
      </div>
    </>
  );
}
