import { useState } from 'react';
import { House, KeyRound, LockKeyhole, LogIn, Mail, Phone, Send, User } from 'lucide-react';
import { requestAccount } from '../lib/admin.js';
import { supabase } from '../lib/supabase.js';
import { Field, Form } from '../components/ui.jsx';

const COPY = {
  login: ['Apne account mein login karein', 'Login karein', LogIn],
  new: ['Naya account mangwayein', 'Darkhwast bhejein', Send],
  password: ['Password bhool gaye?', 'Darkhwast bhejein', Send],
};
const LINKS = { login: 'Login', new: 'Naya account', password: 'Password bhool gaye?' };

// Naya account aur password admin ke zariye: darkhwast admin ko jati hai, aarzi password user ke phone par aata hai.
export default function AuthForm() {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '', phone: '', address: '', city: '' });
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });

  async function onSave() {
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
      if (error) throw error;
      return '';
    }
    await requestAccount(mode === 'new' ? { kind: mode, ...f } : { kind: mode, email: f.email, phone: f.phone });
    return mode === 'new' ? 'Darkhwast mil gayi. Admin account bana kar aarzi password aapke phone par bhejega.'
      : 'Darkhwast mil gayi. Admin tasdeeq kar ke naya password us phone par bhejega jo aapke account mein likha hai.';
  }
  return (
    <section className="auth-form" id="login">
      <h2>{COPY[mode][0]}</h2>
      <Form key={mode} onSave={onSave} submit={COPY[mode][1]} icon={COPY[mode][2]}>
        {mode === 'new' && <Field label="Naam" icon={User} required maxLength={80} pattern=".*\S.*" autoComplete="name" {...bind('name')} />}
        <Field label="Email" icon={Mail} type="email" required autoComplete="email" {...bind('email')} />
        {mode === 'login' ? <Field label="Password" icon={LockKeyhole} type="password" required autoComplete="current-password" {...bind('password')} />
          : <Field label="Phone ya WhatsApp" icon={Phone} type="tel" required maxLength={30} autoComplete="tel" {...bind('phone')} />}
        {mode === 'new' && <><Field label="Ghar ka pata" icon={House} required maxLength={200} autoComplete="street-address" {...bind('address')} /><Field label="Shehar" maxLength={60} {...bind('city')} />
          <p className="fine">Admin aapka naam, pata, phone, readings aur bills dekh sakta hai. Shikayat karne par jis electrician ko kaam mile, use aapka naam, phone aur pata nazar aata hai.</p></>}
      </Form>
      <p className="switch">{Object.keys(COPY).filter((m) => m !== mode).map((m) => <button key={m} className="link" onClick={() => setMode(m)}>{LINKS[m]}</button>)}</p>
    </section>
  );
}

export function NewPassword({ onDone, first }) {
  const [password, setPassword] = useState('');
  async function onSave() {
    const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
    if (error) throw error;
    onDone();
  }
  return (
    <main className="center">
      <h1>Naya password rakhein</h1>
      {first && <p>Admin ne aapko aarzi password diya tha. Ab apna password rakhein, jo sirf aapko maloom ho.</p>}
      <Form onSave={onSave} submit="Password badlein" icon={KeyRound}>
        <Field label="Naya password" icon={LockKeyhole} type="password" required minLength={8} hint="Kam az kam 8 huroof" autoComplete="new-password"
          value={password} onChange={(e) => setPassword(e.target.value)} />
      </Form>
    </main>
  );
}
