import { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Check, CircleCheck, Hammer, HardHat, MessageSquare, RefreshCw, Undo2, Zap } from 'lucide-react';
import { workAction, workView } from '../../lib/complaints.js';
import { errText } from '../../lib/format.js';
import { canNotify } from '../../lib/remind.js';
import ActForm, { actTitle } from '../../components/ActForm.jsx';
import { ComplaintCard } from '../../components/Complaint.jsx';
import { Dialog, Loading, OfflineBar, Toasts } from '../../components/ui.jsx';

// Electrician ka page, login ke baghair. Link ka khufia hissa # ke baad hota hai.
export default function JobLink() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [data, setData] = useState(undefined); // null = link nahi chalta
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [permission, setPermission] = useState(canNotify);
  const known = useRef(null);
  const load = useCallback(async () => {
    try {
      const d = token ? await workView(token) : null;
      const fresh = d?.jobs.filter((j) => j.status === 'assigned') ?? [];
      if (known.current && fresh.some((j) => !known.current.has(j.id))) {
        navigator.vibrate?.([200, 100, 200]);
        if (canNotify() === 'granted') { const reg = await navigator.serviceWorker?.getRegistration(); reg?.showNotification('Naya kaam aaya hai', { body: fresh.map((j) => `${j.kind}, ${j.area_name}`).join('\n'), tag: 'kaam' }); }
      }
      known.current = new Set(fresh.map((j) => j.id));
      setData(d); setError('');
    } catch (e) { setError(errText(e)); }
  }, [token]);
  useEffect(() => {
    document.title = 'Mera kaam | Bijli Buddy';
    load();
    const timer = setInterval(load, 20000);
    const back = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  }, [load]);
  const button = (j, action, Icon, label, main) => <button className={main ? 'chip main' : 'chip'} onClick={() => setOpen({ id: j.id, action })}><Icon size={17} aria-hidden />{label}</button>;
  return (
    <div className="job-page">
      <header className="w-top"><strong><Zap size={26} fill="currentColor" aria-hidden />Bijli Buddy</strong><span>Electrician</span></header>
      <main>
        <OfflineBar />
        {error && <p className="banner bad" role="alert">{error}</p>}
        {data === undefined ? !error && <Loading /> : data === null ? (
          <section className="panel"><h1>Yeh link nahi chalta</h1><p className="lead">Admin ne link badal diya hai, ya aap chutti par hain. Admin se WhatsApp par naya link mangwayein.</p></section>
        ) : (
          <>
            <div className="head"><div><h1>{data.name}</h1><p className="sub"><HardHat size={16} aria-hidden /> {data.area ?? 'Area tay nahi'}, {data.done} kaam hal kiye</p></div>
              <span className="head-actions">{permission === 'default' && <button className="btn quiet" onClick={async () => setPermission(await Notification.requestPermission())}><BellRing size={19} aria-hidden />Naye kaam ki ghanti</button>}<button className="btn quiet" onClick={load}><RefreshCw size={19} aria-hidden />Taza karein</button></span></div>
            {data.jobs.length === 0 ? <p className="empty">Abhi koi kaam nahi. Naya kaam aate hi yahan khud nazar aayega.</p> : data.jobs.map((j) => (
              <ComplaintCard key={j.id} complaint={j} forStaff showArea>
                {j.status === 'assigned' && button(j, 'accept', Check, 'Qabool karein', true)}
                {j.status === 'accepted' && button(j, 'start', Hammer, 'Kaam shuru', true)}
                {j.status === 'working' && button(j, 'done', CircleCheck, 'Hal ho gayi', true)}
                {button(j, 'note', MessageSquare, 'Jawab dein')}
                {j.status !== 'working' && button(j, 'decline', Undo2, 'Wapas karein')}
              </ComplaintCard>))}
            <p className="fine">Yeh link sirf aapka hai, kisi ko na dein. Is mein users ke phone aur pate hain.</p>
          </>)}
      </main>
      {open && <Dialog title={actTitle(open.action)} onClose={() => setOpen(null)}><ActForm {...open} run={(...a) => workAction(token, ...a)} onDone={async () => { setOpen(null); await load(); }} /></Dialog>}
      <Toasts />
    </div>
  );
}
