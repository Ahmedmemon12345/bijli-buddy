import { useState } from 'react';
import { KeyRound, LockKeyhole, LogIn, Mail, PiggyBank, Plug, Send, User, UserPlus, Zap, ZapOff } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { Field, Form, Register } from '../components/ui.jsx';

const COPY = {
  login: ['Login', 'Login karein', LogIn],
  signup: ['Naya account', 'Account banayein', UserPlus],
  forgot: ['Password bhool gaye', 'Link bhejein', Send],
};

export default function Auth() {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const back = { redirectTo: window.location.origin, emailRedirectTo: window.location.origin };

  async function onSave() {
    const { email, password } = f;
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: back.emailRedirectTo, data: { full_name: f.name.trim() } },
      });
      if (error) throw error;
      if (!data.session) return 'Apni email kholein aur confirmation link dabayein, phir login karein.';
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: back.redirectTo });
      if (error) throw error;
      return 'Agar is email ka account hai to password badalne ka link bhej diya gaya hai.';
    }
  }
  return (
    <main className="auth">
      <section className="plate">
        <h1><Zap size={52} fill="currentColor" aria-hidden />Bijli Buddy</h1>
        <Register value={20148.6} />
        <p>Ghar ki bijli ka poora hisaab, bill aane se pehle.</p>
        <ul>
          <li><ZapOff size={22} aria-hidden />Load-shedding ka schedule aur reminder</li>
          <li><Plug size={22} aria-hidden />Machines se mahine ka bill</li>
          <li><PiggyBank size={22} aria-hidden />Paisa bachane ki tabdeeliyan</li>
        </ul>
      </section>
      <section className="auth-form">
        <h2>{COPY[mode][0]}</h2>
        <Form key={mode} onSave={onSave} submit={COPY[mode][1]} icon={COPY[mode][2]}>
          {mode === 'signup' && <Field label="Naam" icon={User} required autoComplete="name" value={f.name} onChange={set('name')} />}
          <Field label="Email" icon={Mail} type="email" required autoComplete="email" value={f.email} onChange={set('email')} />
          {mode !== 'forgot' && (
            <Field label="Password" icon={LockKeyhole} type="password" required minLength={mode === 'signup' ? 8 : undefined}
              hint={mode === 'signup' ? 'Kam az kam 8 huroof' : undefined}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
          )}
          {mode === 'signup' && <p className="fine">Is app ka admin aapka naam, pata, phone, readings aur bills dekh sakta hai, aur baqi bill ka notice email kar sakta hai. Shikayat karne par aapke area ke electrician ko naam, phone aur pata nazar aata hai.</p>}
        </Form>
        {mode === 'forgot' && <p className="fine">Email na aaye to admin se kahein, woh aapko naya aarzi password de sakta hai.</p>}
        <p className="switch">
          {Object.keys(COPY).filter((m) => m !== mode).map((m) => (
            <button key={m} className="link" onClick={() => setMode(m)}>{COPY[m][0]}</button>
          ))}
        </p>
      </section>
    </main>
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
