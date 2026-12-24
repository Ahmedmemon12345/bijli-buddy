import { useState } from 'react';
import { Database, Download, MonitorSmartphone, House, KeyRound, LockKeyhole, Percent, SlidersHorizontal } from 'lucide-react';
import { slabsOf, todayISO } from '../lib/calc.js';
import { DISCOS } from '../lib/discos.js';
import { supabase } from '../lib/supabase.js';
import { downloadFile } from '../lib/format.js';
import { isInstalled, useInstall } from '../lib/install.js';
import { useData } from '../lib/data.jsx';
import { Check, Field, Form, toast, Table, Tabs } from '../components/ui.jsx';

const NUMBERS = ['sanctioned_load_kw', 'billing_day', 'fca_per_unit', 'qta_per_unit', 'surcharge_per_unit', 'duty_pct', 'gst_pct', 'other_charges'];

function SettingsForm({ part }) {
  const { settings, saveSettings } = useData();
  const [f, setF] = useState({ ...settings, monthly_budget: settings.monthly_budget ?? '' });
  const bind = (k, extra) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), ...extra });
  const n = (k, extra) => bind(k, { type: 'number', step: 'any', min: 0, required: true, ...extra });
  async function onSave() {
    const row = { ...f, monthly_budget: f.monthly_budget === '' ? null : Number(f.monthly_budget) };
    for (const k of NUMBERS) row[k] = Number(row[k]);
    await saveSettings(row);
    toast('Settings save ho gayin.');
  }
  return (
    <Form onSave={onSave} submit="Settings save karein">
      {part === 'home' ? (<>
      <h2><House size={22} aria-hidden />Ghar aur connection</h2>
      <Field label="Ghar ka pata" maxLength={200} autoComplete="street-address" {...bind('address')} hint="Bill aur notice par yahi pata aata hai" />
      <div className="grid3">
        <Field label="Naam" maxLength={80} {...bind('full_name')} />
        <Field label="Phone" type="tel" maxLength={30} autoComplete="tel" {...bind('phone')} />
        <Field label="Shehar" maxLength={60} {...bind('city')} />
        <label className="field select"><span>Bijli company</span>
          <select {...bind('disco')}>{DISCOS.map((d) => <option key={d}>{d}</option>)}</select></label>
        <Field label="Reference number" {...bind('reference_no')} hint="Bill par likha hota hai" />
        <Field label="Meter number" maxLength={40} {...bind('meter_no')} hint="Meter par likha hota hai" />
        <label className="field select"><span>Phase</span>
          <select {...bind('phase')}><option>Single phase</option><option>Three phase</option></select></label>
        <Field label="Sanctioned load (kW)" {...n('sanctioned_load_kw', { min: 0.1 })} hint="Bill par likha hota hai" />
        <Field label="Meter reading ka din" {...n('billing_day', { min: 1, max: 28, step: 1 })} hint="Har mahine jis tareekh ko reading hoti hai (1 se 28)" />
        <Field label="Mahana budget (Rs)" {...n('monthly_budget', { required: false })} />
      </div>
      <Check label="Protected ghar (pichle 6 mahine har dafa 200 units ya kam)" checked={f.is_protected}
        onChange={(e) => setF({ ...f, is_protected: e.target.checked })} />
      </>) : (<>
      <h2><Percent size={22} aria-hidden />Tax aur adjustments</h2>
      <p className="fine">Yeh December 2026 ke andaze hain. Apne taza bill se mila kar badal lein, khaas tor par FCA jo har mahine badalta hai.</p>
      <div className="grid3">
        <Field label="FCA (Rs per unit)" {...n('fca_per_unit', { min: undefined })} />
        <Field label="QTA (Rs per unit)" {...n('qta_per_unit', { min: undefined })} />
        <Field label="Surcharge (Rs per unit)" {...n('surcharge_per_unit')} />
        <Field label="Electricity duty (%)" {...n('duty_pct', { max: 100 })} hint="K-Electric par 1.5, baqi companies par 0" />
        <Field label="GST (%)" {...n('gst_pct', { max: 100 })} />
        <Field label="Deegar charges (Rs)" {...n('other_charges', { min: undefined })} />
      </div>
      </>)}
    </Form>
  );
}

function SlabForm() {
  const { slabs, saveSlabs } = useData();
  const [rows, setRows] = useState([...slabsOf(slabs, 'protected'), ...slabsOf(slabs, 'unprotected')]);
  const set = (id, k) => (e) => setRows(rows.map((r) => (r.id === id ? { ...r, [k]: e.target.value } : r)));
  async function onSave() {
    await saveSlabs(rows.map((r) => ({ ...r, rate: Number(r.rate), fixed_per_kw: Number(r.fixed_per_kw) })));
    toast('Rates save ho gaye.');
  }
  return (
    <Form onSave={onSave} submit="Rates save karein">
      <h2><SlidersHorizontal size={22} aria-hidden />Slab rates</h2>
      <p className="fine">2026 ke gharelu rates (S.R.O. 279(I)/2026). Jab NEPRA rate badle to yahan badal dein. Lifeline rate shamil nahi.</p>
      <Table>
        <thead><tr><th>Qisam</th><th>Units</th><th className="n">Rs per unit</th><th className="n">Fixed Rs per kW</th></tr></thead>
        <tbody>{rows.map((r, i) => {
          const min = rows[i - 1]?.category === r.category ? rows[i - 1].max_units + 1 : 1;
          const label = r.max_units ? `${min} – ${r.max_units}` : `${min} se oopar`;
          return (
            <tr key={r.id}><td>{r.category === 'protected' ? 'Protected' : 'Unprotected'}</td><td>{label}</td>
              <td className="n"><input type="number" min="0" step="any" required aria-label={`${r.category} ${label} rate`} value={r.rate} onChange={set(r.id, 'rate')} /></td>
              <td className="n"><input type="number" min="0" step="any" required aria-label={`${r.category} ${label} fixed`} value={r.fixed_per_kw} onChange={set(r.id, 'fixed_per_kw')} /></td>
            </tr>);
        })}</tbody>
      </Table>
    </Form>
  );
}

function Backup() {
  const { settings, slabs, readings, bills, appliances, notices } = useData();
  const download = () => downloadFile(`bijli-buddy-${todayISO()}.json`,
    JSON.stringify({ settings, slabs, readings, bills, appliances, notices }, null, 2), 'application/json');
  return (
    <section className="panel"><h2><Database size={22} aria-hidden />Backup</h2><p>Apna saara data ek file mein apne computer par rakhein.</p>
      <button className="btn quiet" onClick={download}><Download size={19} aria-hidden />Backup download karein</button></section>
  );
}

function ChangePassword() {
  const [password, setPassword] = useState('');
  async function onSave() {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setPassword('');
    toast('Password badal gaya.');
  }
  return (
    <section className="panel"><Form onSave={onSave} submit="Password badlein" icon={KeyRound}>
      <h2><LockKeyhole size={22} aria-hidden />Password</h2>
      <Field label="Naya password" type="password" required minLength={8} hint="Kam az kam 8 huroof" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
    </Form></section>
  );
}

function InstallApp() {
  const install = useInstall();
  if (isInstalled()) return null;
  return (
    <section className="panel"><h2><MonitorSmartphone size={22} aria-hidden />App install karein</h2>
      <p>Bijli Buddy ko apne icon aur alag window ke saath computer ya mobile par lagayein.</p>
      {install ? <button className="btn" onClick={install}><Download size={19} aria-hidden />Install karein</button>
        : <p className="fine">Is browser mein button nahi aaya to browser ke menu se &quot;Install app&quot; ya &quot;Add to Home screen&quot; chunein. Chrome ya Edge behtar hain.</p>}
    </section>
  );
}

export default function Settings() {
  return (
    <>
      <h1>Settings</h1>
      <Tabs tabs={[
        ['Ghar', House, [<section key="home" className="panel"><SettingsForm part="home" /></section>]],
        ['Rates aur tax', Percent, [<section key="tax" className="panel"><SettingsForm part="tax" /></section>, <section key="slabs" className="panel"><SlabForm /></section>]],
        ['Account aur app', LockKeyhole, [<ChangePassword key="password" />, <InstallApp key="install" />, <Backup key="backup" />]],
      ]} />
    </>
  );
}
