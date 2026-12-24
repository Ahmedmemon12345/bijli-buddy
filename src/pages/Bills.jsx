import { useState } from 'react';
import { Banknote, Camera, Plus, ReceiptText } from 'lucide-react';
import { billState, calcBill, canDeleteBill, dueOf, payable, todayISO } from '../lib/calc.js';
import { fmtDate, fmtMonth, num, rs } from '../lib/format.js';
import { useData } from '../lib/data.jsx';
import { Dialog, Empty, Form, RowActions, toast, Table } from '../components/ui.jsx';
import ScanBill from '../components/ScanBill.jsx';
import { BillDetails, BillForm, BillStatus, PayFields, billName } from '../components/BillParts.jsx';

function PayForm({ bill, onDone }) {
  const { save } = useData();
  const [f, setF] = useState({ paid_on: todayISO(), payment_method: '', payment_ref: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function onSave() {
    await save('bills', { id: bill.id, ...f, payment_ref: f.payment_ref.trim() });
    toast('Admin ko tasdeeq ke liye bhej diya.');
    onDone();
  }
  return (
    <Form onSave={onSave} submit="Jama ki tafseel bhejein" icon={Banknote}>
      <p className="lead">{rs(payable(bill, todayISO()))}. Yeh raqam aap ne khud bank ya app se jama ki hai; yahan sirf us ki tafseel likhein. Admin dekh kar bill clear karega.</p>
      <PayFields f={f} set={set} required />
    </Form>
  );
}

export default function Bills() {
  const { bills, settings, slabs, save, remove } = useData();
  const [open, setOpen] = useState(null); // { kind: 'edit' | 'pay' | 'view', bill }
  const close = () => setOpen(null);
  const today = todayISO();
  const unpaid = bills.filter((b) => !b.paid_on).reduce((s, b) => s + payable(b, today), 0);
  const waiting = bills.filter((b) => billState(b, today) === 'verify').length;
  return (
    <>
      <div className="head"><h1>Bills</h1><div className="head-actions"><button className="btn quiet" onClick={() => setOpen({ kind: 'scan' })}><Camera size={19} aria-hidden />Photo se samjhein</button><button className="btn" onClick={() => setOpen({ kind: 'edit', bill: {} })}><Plus size={19} aria-hidden />Bill likhein</button></div></div>
      {bills.length === 0 ? <Empty icon={ReceiptText}>Apne bills likhein, taake har mahine ka farq, budget aur baqi raqam nazar aaye.</Empty> : (
        <>
          <p className="lead">
            {unpaid > 0 ? `${rs(unpaid)} jama karna baqi hai.` : 'Koi bill jama karna baqi nahi.'}
            {waiting > 0 && ` ${waiting} bill ki admin se tasdeeq baqi hai.`} Baqi bill tab tak record mein rehta hai jab tak clear na ho jaye.
          </p>
          <Table>
            <thead><tr><th>Mahina</th><th className="n">Units</th><th className="n">Bill</th><th className="n">Aaj ke rate se</th><th>Aakhri tareekh</th><th>Haalat</th><th /></tr></thead>
            <tbody>{[...bills].reverse().map((b) => (
              <tr key={b.id}>
                <td><button className="link" onClick={() => setOpen({ kind: 'view', bill: b })}>{fmtMonth(b.bill_month)}</button></td>
                <td className="n">{num(b.units)}</td><td className="n">{rs(payable(b, today))}</td>
                <td className="n">{rs(calcBill(b.units, settings, slabs).total)}</td>
                <td>{fmtDate(dueOf(b))}</td>
                <td><BillStatus bill={b} />
                  {!b.paid_on && <button className="chip" onClick={() => setOpen({ kind: 'pay', bill: b })}><Banknote size={16} aria-hidden />Jama kar diya</button>}
                  {b.review_note && <small className="note">Admin: {b.review_note}</small>}</td>
                <td><RowActions name={billName(b)} onEdit={b.cleared_at ? undefined : () => setOpen({ kind: 'edit', bill: b })} onDelete={canDeleteBill(b) ? () => remove('bills', b.id) : undefined} /></td>
              </tr>))}
            </tbody>
          </Table>
        </>
      )}
      {open?.kind === 'scan' && <Dialog title="Bill ki photo" onClose={close}><ScanBill onUse={(bill) => setOpen({ kind: 'edit', bill })} /></Dialog>}
      {open?.kind === 'edit' && <Dialog title={open.bill.id ? 'Bill edit karein' : 'Bill likhein'} onClose={close}><BillForm entry={open.bill} settings={settings} onSave={async (row) => { await save('bills', row); close(); }} /></Dialog>}
      {open?.kind === 'pay' && <Dialog title={`${billName(open.bill)} jama kiya`} onClose={close}><PayForm bill={open.bill} onDone={close} /></Dialog>}
      {open?.kind === 'view' && <Dialog title={billName(open.bill)} onClose={close}><BillDetails bill={open.bill} /></Dialog>}
    </>
  );
}
