import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bell, Check, Gauge, History, KeyRound, MessageCircle, Pencil, Plug, Plus, ReceiptText, Send, Undo2 } from 'lucide-react';
import { fetchHistory, reviewBill, saveUserBill, sendNotice } from '../../lib/admin.js';
import { applianceUnits, billState, calcBill, dueOf, forecast, payable, todayISO, withUnits } from '../../lib/calc.js';
import { applianceBill } from '../../lib/savings.js';
import { fetchUserData, useData } from '../../lib/data.jsx';
import { errText, fmtDate, fmtMonth, noticeNo, num, num1, rs } from '../../lib/format.js';
import { Area, Dialog, Field, Form, toast, Table } from '../../components/ui.jsx';
import { BillDetails, BillForm, BillStatus, billName } from '../../components/BillParts.jsx';
import { ResetPassword } from './Accounts.jsx';
import { Waiting, useLoad } from './parts.jsx';

function Panel({ icon: Icon, title, action, heads, rows, empty }) {
  return (
    <section className="panel">
      <div className="head"><h2><Icon size={22} aria-hidden />{title}</h2>{action}</div>
      {rows.length === 0 ? <p>{empty}</p> : (
        <Table>
          <thead><tr>{heads.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(([key, ...cells]) => <tr key={key}>{cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
        </Table>
      )}
    </section>
  );
}

function NoticeForm({ userId, late, onDone }) {
  const [message, setMessage] = useState('');
  const today = todayISO();
  async function onSave() {
    toast(await sendNotice(userId, message));
    await onDone();
  }
  return (
    <Form onSave={onSave} submit="Notice bhejein" icon={Send}>
      <p className="lead">Yeh notice user ko app mein aur email par jayega. Is mein {late.length} late bill hain, kul {rs(late.reduce((s, b) => s + payable(b, today), 0))}: {late.map((b) => fmtMonth(b.bill_month)).join(', ')}.</p>
      <Area label="Apni taraf se paigham (marzi se)" maxLength={1000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
    </Form>
  );
}

function RejectForm({ bill, onDone }) {
  const [note, setNote] = useState('');
  return (
    <Form onSave={async () => { await reviewBill(bill.id, false, note); toast('Bill dobara baqi kar diya.'); await onDone(); }} submit="Bill baqi karein" icon={Undo2}>
      <Field label="Wajah (user ko nazar aayegi)" required maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
    </Form>
  );
}

const ACTIONS = { insert: 'Bill likha gaya', update: 'Bill badla gaya', delete: 'Bill hataya gaya' };
const WATCH = [['amount', 'Raqam'], ['units', 'Units'], ['due_date', 'Aakhri tareekh'], ['paid_on', 'Jama'], ['late_surcharge', 'Surcharge'], ['cleared_at', 'Clear'], ['service_address', 'Pata']];
const changes = (h) => (h.action !== 'update' ? rs((h.new_row ?? h.old_row).amount)
  : WATCH.filter(([k]) => h.old_row[k] !== h.new_row[k]).map(([k, l]) => (k === 'cleared_at' ? `Clear: ${h.new_row[k] ? 'haan' : 'nahi'}` : `${l}: ${h.old_row[k] || 'khali'} se ${h.new_row[k] || 'khali'}`)).join('; ') || 'Doosri tafseel');

export default function UserPage() {
  const { id } = useParams();
  const { reload: reloadMine, settings: mine } = useData();
  const { data, error, reload } = useLoad(async () => {
    const [user, history] = await Promise.all([fetchUserData(id), fetchHistory(id)]);
    return { ...user, history };
  }, id);
  const [open, setOpen] = useState(null);
  const [problem, setProblem] = useState('');
  const back = <p><Link className="with-icon" to="/admin/users"><ArrowLeft size={19} aria-hidden />Sab users par wapas</Link></p>;
  if (!data) return <>{back}<Waiting error={error} /></>;

  const { settings: s, slabs, readings, bills, appliances, notices, history, areas } = data;
  const today = todayISO();
  const late = bills.filter((b) => billState(b, today) === 'late');
  const f = forecast(readings, today, s.billing_day);
  const close = () => setOpen(null);
  async function done() {
    close();
    await reload();
    if (id === mine.user_id) await reloadMine();
  }
  async function clear(b) {
    try { setProblem(''); await reviewBill(b.id, true); toast(`${billName(b)} clear ho gaya.`); await done(); }
    catch (e) { setProblem(errText(e)); }
  }
  const facts = [
    ['Phone', s.phone], ['Pata', [s.address, s.city].filter(Boolean).join(', ')], ['Bijli company', s.disco], ['Reference number', s.reference_no],
    ['Meter number', s.meter_no], ['Load-shedding area', areas.find((a) => a.id === s.area_id)?.name],
    ['Machines se andaza', appliances.length ? rs(applianceBill(appliances, s, slabs).total) : ''], ['Connection', `${s.phase}, ${s.sanctioned_load_kw} kW, ${s.is_protected ? 'protected' : 'unprotected'}`],
    ['Baqi raqam', rs(bills.filter((b) => !b.cleared_at).reduce((t, b) => t + payable(b, today), 0))],
    ['Is mahine ka andaza', f.projected === null ? '' : `${rs(calcBill(f.projected, s, slabs).total)} (${num(f.projected)} units)`],
  ];
  return (
    <>
      {back}
      <div className="head"><h1>{s.full_name || 'Be-naam user'}</h1>
        <div className="head-actions">
          <Link className="btn quiet" to={`/admin/messages?user=${s.user_id}`}><MessageCircle size={19} aria-hidden />Paigham</Link>
        {id !== mine.user_id && <button className="btn quiet" onClick={() => setOpen({ kind: 'reset' })}><KeyRound size={19} aria-hidden />Password reset</button>}
        <button className="btn" disabled={!late.length} title={late.length ? undefined : 'Koi late bill nahi'} onClick={() => setOpen({ kind: 'notice' })}><Bell size={19} aria-hidden />Notice bhejein</button></div></div>
      <dl className="facts panel">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '–'}</dd></div>)}</dl>
      {problem && <p className="banner bad" role="alert">{problem}</p>}
      <Panel icon={ReceiptText} title="Bills" empty="Koi bill nahi likha."
        action={<button className="btn quiet" onClick={() => setOpen({ kind: 'edit', bill: {} })}><Plus size={19} aria-hidden />Bill likhein</button>}
        heads={['Mahina', 'Raqam', 'Aakhri tareekh', 'Jama ki tafseel', 'Haalat', '']}
        rows={[...bills].reverse().map((b) => [b.id,
          <button className="link" onClick={() => setOpen({ kind: 'view', bill: b })}>{fmtMonth(b.bill_month)}</button>, rs(payable(b, today)), fmtDate(dueOf(b)),
          b.paid_on ? <>{fmtDate(b.paid_on)}<small className="note">{[b.payment_method, b.payment_ref].filter(Boolean).join(', ')}</small></> : '–',
          <BillStatus bill={b} />,
          <span className="row-actions">
            {!b.cleared_at && <button className="chip" onClick={() => clear(b)}><Check size={16} aria-hidden />Clear karein</button>}
            {b.paid_on && <button className="chip" onClick={() => setOpen({ kind: 'reject', bill: b })}><Undo2 size={16} aria-hidden />Baqi karein</button>}
            <button className="icon-btn" title="Edit" aria-label={`${billName(b)} edit karein`} onClick={() => setOpen({ kind: 'edit', bill: b })}><Pencil size={18} /></button>
          </span>])} />
      <Panel icon={Bell} title="Notices" empty="Koi notice nahi bheja gaya." heads={['Notice', 'Tareekh', 'Raqam', 'User ne dekha']}
        rows={[...notices].reverse().map((n) => [n.id, <Link to={`/admin/notices/${n.id}`}>{noticeNo(n.id)}</Link>, fmtDate(n.created_at), rs(n.total), n.read_at ? fmtDate(n.read_at) : 'Abhi nahi'])} />
      <Panel icon={Gauge} title="Meter readings" empty="Koi reading nahi likhi." heads={['Tareekh', 'Reading', 'Units', 'Note']}
        rows={withUnits(readings).reverse().map((r) => [r.id, fmtDate(r.reading_date), num1(r.reading), r.units === null ? '–' : num1(r.units), `${r.is_new_meter ? 'Naya meter. ' : ''}${r.note}`])} />
      <Panel icon={Plug} title="Appliances" empty="Koi appliance nahi likha." heads={['Naam', 'Tadaad', 'Watt', 'Ghante per din', 'Units / mahina']}
        rows={appliances.map((a) => [a.id, a.name, a.quantity, num(a.watts), num1(a.hours_per_day), num1(applianceUnits(a))])} />
      <Panel icon={History} title="Bills mein tabdeeli ka record" empty="Abhi koi tabdeeli nahi." heads={['Kab', 'Bill', 'Kya hua', 'Kis ne', 'Tafseel']}
        rows={history.map((h) => [h.id, fmtDate(h.changed_at), fmtMonth((h.new_row ?? h.old_row).bill_month), ACTIONS[h.action], h.changed_by === id ? 'User' : h.changed_by ? 'Admin' : 'System', changes(h)])} />

      {open?.kind === 'reset' && <Dialog title="Password reset" onClose={close}><ResetPassword userId={id} name={s.full_name || 'User'} onDone={close} /></Dialog>}
      {open?.kind === 'notice' && <Dialog title="Notice bhejein" onClose={close}><NoticeForm userId={id} late={late} onDone={done} /></Dialog>}
      {open?.kind === 'reject' && <Dialog title={`${billName(open.bill)} dobara baqi`} onClose={close}><RejectForm bill={open.bill} onDone={done} /></Dialog>}
      {open?.kind === 'view' && <Dialog title={billName(open.bill)} onClose={close}><BillDetails bill={open.bill} /></Dialog>}
      {open?.kind === 'edit' && <Dialog title={open.bill.id ? 'Bill edit karein' : 'Bill likhein'} onClose={close}>
        <BillForm entry={open.bill} settings={s} onSave={async (row) => { await saveUserBill(id, row); await done(); }} /></Dialog>}
    </>
  );
}
