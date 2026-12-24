import { useState } from 'react';
import { ClipboardCheck, ClipboardCopy, KeyRound, UserPlus } from 'lucide-react';
import { createUser, resetPassword } from '../../lib/admin.js';
import { DISCOS } from '../../lib/discos.js';
import { Field, Form } from '../../components/ui.jsx';

// Aarzi password sirf isi waqt nazar aata hai, kahin save nahi hota.
export function Credentials({ login, onDone }) {
  const [copied, setCopied] = useState(false);
  const text = `Bijli Buddy\nEmail: ${login.email}\nAarzi password: ${login.password}\nPehle login par apna naya password rakhein.`;
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  }
  return (
    <>
      <p className="lead">Yeh tafseel sirf user ko dein. Password dobara nazar nahi aayega; kho jaye to reset karein.</p>
      {login.details_saved === false && <p className="msg bad">Account ban gaya, lekin pata aur connection save nahi hua. User Settings mein khud likh sakta hai.</p>}
      <pre className="login-card">{text}</pre>
      <div className="chips">
        <button className="btn" onClick={copy}>{copied ? <ClipboardCheck size={19} aria-hidden /> : <ClipboardCopy size={19} aria-hidden />}{copied ? 'Copy ho gaya' : 'Copy karein'}</button>
        <button className="btn quiet" onClick={onDone}>Ho gaya</button>
      </div>
    </>
  );
}

export function NewUser({ onCreated, onDone }) {
  const [f, setF] = useState({ full_name: '', email: '', phone: '', address: '', city: '', disco: 'LESCO', reference_no: '', meter_no: '', sanctioned_load_kw: '' });
  const [login, setLogin] = useState(null);
  const bind = (k, extra) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), ...extra });
  if (login) return <Credentials login={login} onDone={onDone} />;
  return (
    <Form onSave={async () => { setLogin(await createUser(f)); onCreated(); }} submit="Account banayein" icon={UserPlus}>
      <div className="grid2">
        <Field label="Naam" required maxLength={80} pattern=".*\S.*" {...bind('full_name')} />
        <Field label="Email" type="email" required {...bind('email')} />
        <Field label="Phone" type="tel" maxLength={30} {...bind('phone')} />
        <Field label="Shehar" maxLength={60} {...bind('city')} />
      </div>
      <Field label="Pata" maxLength={200} {...bind('address')} />
      <div className="grid2">
        <label className="field select"><span>Bijli company</span><select {...bind('disco')}>{DISCOS.map((d) => <option key={d}>{d}</option>)}</select></label>
        <Field label="Reference number" maxLength={40} {...bind('reference_no')} />
        <Field label="Meter number" maxLength={40} {...bind('meter_no')} />
        <Field label="Sanctioned load (kW)" type="number" min="0.1" max="999" step="any" {...bind('sanctioned_load_kw')} />
      </div>
    </Form>
  );
}

export function ResetPassword({ userId, name, onDone }) {
  const [login, setLogin] = useState(null);
  if (login) return <Credentials login={login} onDone={onDone} />;
  return (
    <Form onSave={async () => setLogin(await resetPassword(userId))} submit="Naya aarzi password banayein" icon={KeyRound}>
      <p className="lead">{name} ka purana password band ho jayega. Aapko ek aarzi password milega jo aap khud user ko denge.</p>
    </Form>
  );
}
