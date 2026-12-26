import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, ChevronRight, LoaderCircle, MessageSquareWarning, Send, ShieldCheck } from 'lucide-react';
import { errText } from '../lib/format.js';
import { when } from './Complaint.jsx';

const PAGES = { '/shikayat': 'Shikayat dekhein', '/load-shedding': 'Schedule dekhein', '/bills': 'Bills dekhein', '/madad': 'Guide kholein', '/appliances': 'Appliances dekhein', '/bachat': 'Bachat dekhein', '/readings': 'Readings dekhein', '/settings': 'Settings kholein' };
function Action({ value }) {
  const at = value.indexOf(':');
  const [type, what] = [value.slice(0, at), value.slice(at + 1)];
  if (type === 'shikayat') return <Link className="chip main" to="/shikayat" state={{ kind: what }}><MessageSquareWarning size={16} aria-hidden />Shikayat bhejein</Link>;
  const label = PAGES[what.split('?')[0]];
  return type === 'link' && label ? <Link className="chip" to={what}>{label}<ChevronRight size={16} aria-hidden /></Link> : null;
}

// me = 'user' ya 'admin'. Agent ke jawab hamesha saaf likhe hote hain ke khudkaar hain.
export default function ChatBox({ me, messages, onSend, waiting, empty, placeholder }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useRef(null);
  const last = messages.at(-1)?.id;
  useEffect(() => { list.current.scrollTop = list.current.scrollHeight; }, [last, waiting]);
  async function send(body) {
    if (!body.trim() || busy) return;
    setBusy(true); setError('');
    try { await onSend(body.trim()); setText(''); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  return (
    <section className="chat panel">
      <ol className="talk" ref={list} aria-live="polite" tabIndex={0} aria-label="Baat-cheet">
        {messages.length === 0 && <li className="talk-empty">{empty(send)}</li>}
        {messages.map((m) => (
          <li key={m.id} className={`${m.sender} ${m.sender === me || (me === 'admin' && m.sender === 'agent') ? 'mine' : ''}`}>
            {m.sender !== me && m.sender !== 'user' && <b>{m.sender === 'agent' ? <><Bot size={16} aria-hidden />Buddy agent (khudkaar)</> : <><ShieldCheck size={16} aria-hidden />Admin</>}</b>}
            <p>{m.body}</p>
            {me === 'user' && m.action && <Action value={m.action} />}
            <small>{when(m.created_at)}{me === 'admin' && m.needs_admin && <strong>, aapke jawab ka muntazir</strong>}</small>
          </li>))}
        {waiting && <li className="agent"><p className="typing"><LoaderCircle className="spin" size={18} aria-hidden />Buddy agent jawab likh raha hai</p></li>}
      </ol>
      {error && <p className="msg bad" role="alert">{error}</p>}
      <form className="compose" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <textarea aria-label="Paigham" rows={1} maxLength={1000} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
        <button className="btn" disabled={busy || !text.trim()} aria-label="Bhejein"><Send size={20} aria-hidden /><span>Bhejein</span></button>
      </form>
    </section>
  );
}
