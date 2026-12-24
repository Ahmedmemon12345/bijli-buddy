import { Children, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check as CheckIcon, ChevronDown, CircleCheck, Eye, EyeOff, LoaderCircle, Pencil, Trash2, WifiOff, X } from 'lucide-react';
import { errText } from '../lib/format.js';

// Neeche kone mein choti si ittila: toast('Bill save ho gaya.')
const listeners = new Set();
export const toast = (text) => listeners.forEach((fn) => fn(text));

export function Toasts() {
  const [item, setItem] = useState(null);
  useEffect(() => {
    let timer;
    const show = (text) => {
      clearTimeout(timer);
      setItem(text);
      timer = setTimeout(() => setItem(null), 3500);
    };
    listeners.add(show);
    return () => { clearTimeout(timer); listeners.delete(show); };
  }, []);
  return (
    <div className="toasts" role="status">
      {item && <p><CircleCheck size={20} aria-hidden /> {item}</p>}
    </div>
  );
}

export function Field({ label, hint, icon: Icon, type, ...input }) {
  const [show, setShow] = useState(false);
  const secret = type === 'password';
  return (
    <div className="field">
      <label>
        <span>{label}</span>
        <div className={`control${Icon ? ' has-icon' : ''}${secret ? ' has-eye' : ''}`}>
          {Icon && <Icon size={19} aria-hidden />}
          <input type={secret && show ? 'text' : type} {...input} />
        </div>
        {hint && <small>{hint}</small>}
      </label>
      {secret && (
        <button type="button" className="icon-btn eye" onClick={() => setShow(!show)} aria-label={show ? 'Password chupayein' : 'Password dikhayein'}>
          {show ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      )}
    </div>
  );
}

export function Area({ label, ...input }) {
  return <label className="field select"><span>{label}</span><textarea {...input} /></label>;
}

export function Check({ label, ...input }) {
  return <label className="check"><input type="checkbox" {...input} /><span>{label}</span></label>;
}

// Form jo save hote waqt button band rakhta hai aur ghalti dikhata hai.
export function Form({ onSave, submit, icon: Icon = CheckIcon, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  async function handle(e) {
    e.preventDefault();
    setBusy(true); setError(''); setDone('');
    try { setDone((await onSave()) || ''); }
    catch (err) { setError(errText(err)); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={handle} onChange={() => setDone('')}>
      {children}
      {error && <p className="msg bad" role="alert">{error}</p>}
      {done && <p className="msg good" role="status">{done}</p>}
      <button className="btn" disabled={busy}>
        {busy ? <LoaderCircle className="spin" size={19} aria-hidden /> : <Icon size={19} aria-hidden />}{submit}
      </button>
    </form>
  );
}

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  // Bahar click karne se bhi band ho jata hai.
  const outside = (e) => { if (e.target === ref.current) ref.current.close(); };
  return (
    <dialog ref={ref} onClose={onClose} onMouseDown={outside} aria-label={title}>
      <div className="dialog-body">
        <header><h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={() => ref.current.close()} aria-label="Band karein"><X size={22} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function RowActions({ name, onEdit, onDelete }) {
  const [ask, setAsk] = useState(false);
  const [error, setError] = useState('');
  async function del() {
    try { await onDelete(); toast(`Hata diya: ${name}`); }
    catch (e) { setError(errText(e)); }
  }
  if (ask)
    return (
      <span className="row-actions">
        {error || 'Hata dein?'}
        <button className="link danger" onClick={del}>Haan</button>
        <button className="link" onClick={() => setAsk(false)}>Nahi</button>
      </span>
    );
  return (
    <span className="row-actions">
      {onEdit && <button className="icon-btn" onClick={onEdit} title="Edit" aria-label={`${name} edit karein`}><Pencil size={18} /></button>}
      {onDelete && <button className="icon-btn danger" onClick={() => setAsk(true)} title="Hatayein" aria-label={`${name} hatayein`}><Trash2 size={18} /></button>}
    </span>
  );
}

// Laptop par table, mobile par har row ek card. Card ke labels table ke heading se bante hain.
export function Table({ children, compact }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const heads = [...ref.current.querySelectorAll('thead th')].map((th) => th.textContent);
    for (const row of ref.current.querySelectorAll('tbody tr'))
      [...row.cells].forEach((cell, i) => { cell.dataset.label = heads[i] ?? ''; });
  });
  return <div className={`table${compact ? ' compact' : ''}`} ref={ref}><table>{children}</table></div>;
}

// Lambi list tukron mein: pehle thori, phir "Aur dikhayein".
export function useMore(rows, size = 12) {
  const [count, setCount] = useState(size);
  const left = rows.length - count;
  const button = left > 0 && <button className="btn quiet" onClick={() => setCount(count + size * 2)}><ChevronDown size={19} aria-hidden />Aur dikhayein ({left})</button>;
  return [rows.slice(0, count), button];
}

// Page ke andar hisse. Har hissa apne naam se khulta hai.
export function Tabs({ tabs }) {
  const [open, setOpen] = useState(0);
  return (
    <>
      <div className="segments" role="tablist">{tabs.map(([label, Icon], i) => (
        <button key={label} role="tab" id={`tab-${i}`} aria-selected={open === i} onClick={() => setOpen(i)}><Icon size={19} aria-hidden />{label}</button>))}
      </div>
      <div className="tab-body" role="tabpanel" aria-labelledby={`tab-${open}`} key={open}>{Children.toArray(tabs[open][2])}</div>
    </>
  );
}

export function OfflineBar() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on); window.addEventListener('offline', on);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); };
  }, []);
  return online ? null : <p className="offline" role="alert"><WifiOff size={18} aria-hidden />Internet nahi hai. Jo nazar aa raha hai woh dekh sakte hain, lekin save internet aane par hoga.</p>;
}

export function Empty({ icon: Icon, children, action }) {
  return <div className="empty"><Icon size={40} strokeWidth={1.5} aria-hidden /><p>{children}</p>{action}</div>;
}

export function Loading() {
  return (
    <div className="loading" role="status" aria-label="Data aa raha hai">
      <i style={{ width: '38%', height: 34 }} /><i style={{ height: 210 }} /><i style={{ height: 150 }} />
    </div>
  );
}

// Asli meter ki tarah hindson wali khirki. Aakhri lal hindsa point ke baad wala hai.
export function Register({ value }) {
  const [whole, dec] = Number(value).toFixed(1).split('.');
  return (
    <span className="register" role="img" aria-label={`Meter reading ${value}`}>
      {[...whole.padStart(6, '0')].map((d, i) => <i key={i}>{d}</i>)}
      <i className="tenth">{dec}</i>
    </span>
  );
}

export function Breakdown({ bill }) {
  const rows = [
    [`Bijli ke units (${bill.units})`, bill.energy],
    ['Fixed charges', bill.fixed],
    ['Fuel adjustment (FCA)', bill.fca],
    ['Quarterly adjustment (QTA)', bill.qta],
    ['Surcharge', bill.surcharge],
    ['Electricity duty', bill.duty],
    ['GST', bill.gst],
    ['Deegar charges', bill.other],
  ].filter(([, v], i) => i < 2 || v !== 0);
  const f = new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <table className="breakdown">
      <tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{f.format(v)}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">Kul bill (Rs)</th><td>{f.format(bill.total)}</td></tr></tfoot>
    </table>
  );
}
