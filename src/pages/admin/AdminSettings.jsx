import { useState } from 'react';
import { BellRing, Building2 } from 'lucide-react';
import { fetchAppSettings, saveAppSettings } from '../../lib/admin.js';
import { Check, Field, Form, toast } from '../../components/ui.jsx';
import { Waiting, useLoad } from './parts.jsx';

function SettingsForm({ start }) {
  const [f, setF] = useState(start);
  const bind = (k, extra) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), ...extra });
  const n = (k, min, max) => bind(k, { type: 'number', required: true, step: 1, min, max });
  async function onSave() {
    const row = { ...f };
    for (const k of ['notice_after_months', 'repeat_days', 'pay_within_days']) row[k] = Number(row[k]);
    await saveAppSettings(row);
    toast('Notice settings save ho gayin.');
  }
  return (
    <Form onSave={onSave} submit="Notice settings save karein">
      <h2><Building2 size={22} aria-hidden />Notice par aapki tafseel</h2>
      <div className="grid2">
        <Field label="Naam (notice ke oopar)" required maxLength={80} pattern=".*\S.*" {...bind('org_name')} />
        <Field label="Phone" type="tel" maxLength={30} {...bind('org_phone')} />
        <Field label="Email (user jawab isi par dega)" type="email" {...bind('org_email')} />
        <Field label="Pata" maxLength={200} {...bind('org_address')} />
      </div>
      <h2><BellRing size={22} aria-hidden />Khud-kar notice</h2>
      <Check label="System rozana subah check kare aur notice khud bheje" checked={f.auto_notice} onChange={(e) => setF({ ...f, auto_notice: e.target.checked })} />
      <div className="grid3">
        <Field label="Kitne mahine late par" {...n('notice_after_months', 1, 24)} />
        <Field label="Dobara notice kitne din baad" {...n('repeat_days', 7, 365)} />
        <Field label="Jama karne ki mohlat (din)" {...n('pay_within_days', 1, 90)} />
      </div>
    </Form>
  );
}

export default function AdminSettings() {
  const { data, error } = useLoad(fetchAppSettings, 'settings');
  return <><h1>Notice settings</h1>{data ? <section className="panel"><SettingsForm start={data} /></section> : <Waiting error={error} />}</>;
}
