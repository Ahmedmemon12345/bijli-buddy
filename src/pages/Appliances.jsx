import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PiggyBank, Plug, Plus } from 'lucide-react';
import { applianceUnits, forecast, todayISO, unitCost } from '../lib/calc.js';
import { num, num1, rs } from '../lib/format.js';
import { useData } from '../lib/data.jsx';
import { applianceBill } from '../lib/savings.js';
import { Breakdown, Dialog, Empty, Field, Form, RowActions, toast, Table } from '../components/ui.jsx';
import { applianceIcon } from '../components/applianceIcon.js';

const COMMON = [['Pankha', 80], ['LED bulb', 12], ['Fridge (chalte waqt)', 150], ['AC 1.5 ton inverter', 1400], ['AC 1.5 ton purana', 1900], ['Pani ki motor', 750], ['Istri', 1000], ['Washing machine', 400], ['TV', 100], ['Geyser', 2000]];

function ApplianceForm({ entry, onDone }) {
  const { save } = useData();
  const [f, setF] = useState({ name: '', watts: '', quantity: 1, hours_per_day: '', days_per_month: 30, ...entry });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function setName(e) {
    const name = e.target.value;
    const hit = COMMON.find(([n]) => n === name);
    setF({ ...f, name, watts: hit ? hit[1] : f.watts });
  }
  async function onSave() {
    await save('appliances', {
      id: f.id, name: f.name.trim(), watts: Number(f.watts), quantity: Number(f.quantity),
      hours_per_day: Number(f.hours_per_day), days_per_month: Number(f.days_per_month),
    });
    toast('Appliance save ho gaya.');
    onDone();
  }
  return (
    <Form onSave={onSave} submit="Appliance save karein">
      <Field label="Naam" required list="common" maxLength={60} pattern=".*\S.*" value={f.name} onChange={setName} />
      <datalist id="common">{COMMON.map(([n]) => <option key={n} value={n} />)}</datalist>
      <div className="grid2">
        <Field label="Watt" type="number" min="1" max="50000" required value={f.watts} onChange={set('watts')} hint="Appliance ke sticker par likha hota hai" />
        <Field label="Tadaad" type="number" min="1" max="500" required value={f.quantity} onChange={set('quantity')} />
        <Field label="Ghante per din" type="number" min="0" max="24" step="0.1" required value={f.hours_per_day} onChange={set('hours_per_day')} />
        <Field label="Din per mahina" type="number" min="0" max="31" required value={f.days_per_month} onChange={set('days_per_month')} />
      </div>
    </Form>
  );
}

function Name({ name, quantity }) {
  const Icon = applianceIcon(name);
  return <span className="with-icon"><Icon size={21} aria-hidden />{name}{quantity > 1 && ` × ${quantity}`}</span>;
}

export default function Appliances() {
  const { appliances, settings, slabs, readings, remove } = useData();
  const [open, setOpen] = useState(null);
  const rows = appliances.map((a) => ({ ...a, units: applianceUnits(a) })).sort((a, b) => b.units - a.units);
  const total = rows.reduce((s, r) => s + r.units, 0);
  const metered = forecast(readings, todayISO(), settings.billing_day).projected;
  const bill = applianceBill(appliances, settings, slabs);
  const cost = unitCost(metered ?? total, settings, slabs);
  return (
    <>
      <div className="head"><h1>Appliances</h1><button className="btn" onClick={() => setOpen({})}><Plus size={19} aria-hidden />Appliance likhein</button></div>
      {rows.length === 0 ? <Empty icon={Plug}>Pankhe, fridge, AC waghera likhein aur dekhein ke bill sab se zyada kis se banta hai.</Empty> : (
        <>
          <section className="plate saving">
            <div><h2>In machines se mahine ka bill</h2><b>{rs(bill.total)}</b><p>{num(bill.units)} units, tax aur fixed charges ke saath</p></div>
            <Link className="btn light" to="/bachat"><PiggyBank size={19} aria-hidden />Dekhein paisa kaise bachega</Link>
          </section>
          <p className="lead">
            In sab se mahine ke {num(total)} units bante hain
            {metered !== null && `, jab ke meter ka andaza ${num(metered)} units hai`}. Kharcha {num1(cost)} Rs per unit ke hisaab se hai, fixed charges ke baghair.
          </p>
          <Table>
            <thead><tr><th>Appliance</th><th className="n">Watt</th><th className="n">Ghante</th><th className="n">Units / mahina</th><th className="share">Hissa</th><th className="n">Kharcha</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><Name name={r.name} quantity={r.quantity} /></td><td className="n">{num(r.watts)}</td><td className="n">{num1(r.hours_per_day)}</td>
                <td className="n">{num1(r.units)}</td>
                <td className="share"><div className="bar"><i style={{ width: `${total ? (r.units / total) * 100 : 0}%` }} /></div></td>
                <td className="n">{rs(r.units * cost)}</td>
                <td><RowActions name={r.name} onEdit={() => setOpen(r)} onDelete={() => remove('appliances', r.id)} /></td>
              </tr>))}
            </tbody>
          </Table>
          <details className="extra"><summary>Bill ka poora hisaab</summary><section className="panel"><Breakdown bill={bill} /></section></details>
        </>
      )}
      {open && <Dialog title={open.id ? 'Appliance edit karein' : 'Appliance likhein'} onClose={() => setOpen(null)}><ApplianceForm entry={open} onDone={() => setOpen(null)} /></Dialog>}
    </>
  );
}
