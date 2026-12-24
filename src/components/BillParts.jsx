import { useState } from 'react';
import { CircleAlert, CircleCheck, Clock, Hourglass } from 'lucide-react';
import { billState, dueOf, todayISO } from '../lib/calc.js';
import { fmtDate, fmtMonth, num, num1, rs } from '../lib/format.js';
import { Field, Form, toast } from './ui.jsx';

export const PAY_METHODS = ['Bank', 'JazzCash', 'Easypaisa', 'Mobile banking app', 'ATM', 'Post office', 'Cash', 'Doosra'];

export function BillStatus({ bill }) {
  const today = todayISO();
  return {
    clear: <span className="tag good"><CircleCheck size={18} aria-hidden />Clear</span>,
    verify: <span className="tag"><Hourglass size={18} aria-hidden />Tasdeeq baqi</span>,
    late: <span className="tag bad"><CircleAlert size={18} aria-hidden />Late</span>,
    due: <span className="tag"><Clock size={18} aria-hidden />Baqi</span>,
  }[billState(bill, today)];
}

export function PayFields({ f, set, required }) {
  return (
    <div className="grid2">
      <Field label="Kab jama kiya" type="date" max={todayISO()} required={required} value={f.paid_on} onChange={set('paid_on')} hint={required ? undefined : 'Khali = abhi jama nahi hua'} />
      <label className="field select"><span>Kaise jama kiya</span>
        <select required={required} value={f.payment_method} onChange={set('payment_method')}>
          <option value="">Chunein</option>{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}
        </select></label>
      <Field label="Transaction ya raseed number" maxLength={60} value={f.payment_ref} onChange={set('payment_ref')} />
    </div>
  );
}

const TEXT = ['bill_no', 'service_address', 'payment_method', 'payment_ref', 'note'];
const DATES = ['issue_date', 'due_date', 'paid_on'];
const OPTIONAL = ['prev_reading', 'curr_reading'];

// User aur admin dono isi form se bill likhte hain.
export function BillForm({ entry, settings, onSave }) {
  const [f, setF] = useState(() => {
    const v = { ...entry, month: (entry.bill_month ?? todayISO()).slice(0, 7), units: entry.units ?? '', amount: entry.amount ?? '', late_surcharge: entry.late_surcharge ?? 0 };
    for (const k of [...TEXT, ...DATES, ...OPTIONAL]) v[k] = entry[k] ?? '';
    if (!entry.id) v.service_address = [settings.address, settings.city].filter(Boolean).join(', ');
    return v;
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  // Dono readings likhte hi units khud nikal aate hain.
  const setReading = (k) => (e) => {
    const next = { ...f, [k]: e.target.value };
    const units = Number(next.curr_reading) - Number(next.prev_reading);
    if (next.prev_reading !== '' && next.curr_reading !== '' && units >= 0) next.units = Math.round(units);
    setF(next);
  };
  async function submit() {
    if (f.prev_reading !== '' && f.curr_reading !== '' && Number(f.curr_reading) < Number(f.prev_reading))
      throw { plain: true, message: 'Mojooda reading pichli reading se kam nahi ho sakti.' };
    const row = { id: f.id, bill_month: `${f.month}-01`, units: Number(f.units), amount: Number(f.amount), late_surcharge: Number(f.late_surcharge) };
    for (const k of TEXT) row[k] = f[k].trim();
    for (const k of DATES) row[k] = f[k] || null;
    for (const k of OPTIONAL) row[k] = f[k] === '' ? null : Number(f[k]);
    await onSave(row);
    toast('Bill save ho gaya.');
  }
  return (
    <Form onSave={submit} submit="Bill save karein">
      <div className="grid2">
        <Field label="Bill ka mahina" type="month" required pattern="\d{4}-\d{2}" value={f.month} onChange={set('month')} />
        <Field label="Bill number" maxLength={40} value={f.bill_no} onChange={set('bill_no')} />
        <Field label="Pichli reading" type="number" min="0" step="0.1" value={f.prev_reading} onChange={setReading('prev_reading')} />
        <Field label="Mojooda reading" type="number" min="0" step="0.1" value={f.curr_reading} onChange={setReading('curr_reading')} />
        <Field label="Units" type="number" min="0" step="1" required value={f.units} onChange={set('units')} />
        <Field label="Raqam (Rs)" type="number" min="0" step="0.01" required value={f.amount} onChange={set('amount')} />
        <Field label="Jari hone ki tareekh" type="date" value={f.issue_date} onChange={set('issue_date')} />
        <Field label="Aakhri tareekh" type="date" required value={f.due_date} onChange={set('due_date')} />
        <Field label="Late surcharge (Rs)" type="number" min="0" step="0.01" required value={f.late_surcharge} onChange={set('late_surcharge')} hint="Aakhri tareekh ke baad ka izafa" />
      </div>
      <Field label="Bill ka pata" maxLength={200} value={f.service_address} onChange={set('service_address')} />
      <Field label="Note (marzi se)" maxLength={200} value={f.note} onChange={set('note')} />
      <details className="extra" open={Boolean(f.paid_on) || undefined}>
        <summary>Yeh bill jama ho chuka hai</summary>
        <PayFields f={f} set={set} />
      </details>
    </Form>
  );
}

export function BillDetails({ bill: b }) {
  const rows = [
    ['Bill number', b.bill_no], ['Bill ka pata', b.service_address], ['Pichli reading', b.prev_reading === null ? '' : num1(b.prev_reading)],
    ['Mojooda reading', b.curr_reading === null ? '' : num1(b.curr_reading)], ['Units', num(b.units)], ['Raqam', rs(b.amount)],
    ['Late surcharge', b.late_surcharge ? rs(b.late_surcharge) : ''], ['Jari hui', b.issue_date && fmtDate(b.issue_date)], ['Aakhri tareekh', fmtDate(dueOf(b))],
    ['Jama hua', b.paid_on && fmtDate(b.paid_on)], ['Tareeqa', b.payment_method], ['Transaction number', b.payment_ref],
    ['Admin ne clear kiya', b.cleared_at && fmtDate(b.cleared_at)], ['Admin ka paigham', b.review_note], ['Note', b.note],
  ].filter(([, v]) => v);
  return (
    <>
      <p><BillStatus bill={b} /></p>
      <table className="breakdown"><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
    </>
  );
}
export const billName = (b) => `${fmtMonth(b.bill_month)} ka bill`;
