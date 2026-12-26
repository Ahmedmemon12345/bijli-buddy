import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Bot, MessageCircle, Calculator as CalcIcon, CircleUserRound, LifeBuoy, MapPin, Download, Gauge, HardHat, House, LayoutDashboard, LogOut, Menu, MessageSquareWarning, PiggyBank, Plug, ReceiptText, Settings as Gear, ShieldCheck, SlidersHorizontal, Users, Wrench, Zap, ZapOff } from 'lucide-react';
import { supabase } from './lib/supabase.js';
import { useInstall } from './lib/install.js';
import { useLive } from './lib/complaints.js';
import { countRequests } from './lib/admin.js';
import { adminPing, countWaiting } from './lib/chat.js';
import { useReminder } from './lib/remind.js';
import { DataProvider, useData } from './lib/data.jsx';
import { Dialog, Loading, OfflineBar, Toasts, toast } from './components/ui.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Welcome from './pages/Welcome.jsx';
import { NewPassword } from './pages/Auth.jsx';

// Har page alag file mein build hota hai, is liye app jaldi khulti hai.
const named = (get, name) => lazy(() => get().then((m) => ({ default: m[name] })));
const notices = () => import('./pages/Notices.jsx');
const adminNotices = () => import('./pages/admin/AdminNotices.jsx');

// [address, naam, page, icon, hissa]. Icon na ho to menu mein nahi aata.
const USER_PAGES = [
  ['/', 'Dashboard', lazy(() => import('./pages/Dashboard.jsx')), LayoutDashboard, ''],
  ['/madad', 'Masla hal karein', lazy(() => import('./pages/Guide.jsx')), LifeBuoy, 'Madad'],
  ['/shikayat', 'Shikayat', lazy(() => import('./pages/Complaints.jsx')), MessageSquareWarning, 'Madad'],
  ['/baat', 'Admin se baat', lazy(() => import('./pages/Chat.jsx')), MessageCircle, 'Madad'],
  ['/load-shedding', 'Load-shedding', lazy(() => import('./pages/LoadShedding.jsx')), ZapOff, 'Meri bijli'],
  ['/appliances', 'Appliances', lazy(() => import('./pages/Appliances.jsx')), Plug, 'Meri bijli'],
  ['/bachat', 'Bachat', lazy(() => import('./pages/Savings.jsx')), PiggyBank, 'Meri bijli'],
  ['/bills', 'Bills', lazy(() => import('./pages/Bills.jsx')), ReceiptText, 'Hisaab'],
  ['/readings', 'Readings', lazy(() => import('./pages/Readings.jsx')), Gauge, 'Hisaab'],
  ['/calculator', 'Calculator', lazy(() => import('./pages/Calculator.jsx')), CalcIcon, 'Hisaab'],
  ['/notices', 'Notices', named(notices, 'NoticeList'), Bell, 'Hisaab'],
  ['/settings', 'Settings', lazy(() => import('./pages/Settings.jsx')), Gear, ' '],
  ['/notices/:id', 'Notice', named(notices, 'NoticePage')],
];
const ADMIN_PAGES = [
  ['/admin', 'Control room', lazy(() => import('./pages/admin/Home.jsx')), LayoutDashboard, ''],
  ['/admin/complaints', 'Shikayatein', lazy(() => import('./pages/admin/AdminComplaints.jsx')), MessageSquareWarning, 'Kaam'],
  ['/admin/messages', 'Paigham', lazy(() => import('./pages/admin/Messages.jsx')), MessageCircle, 'Kaam'],
  ['/admin/team', 'Team', lazy(() => import('./pages/admin/Team.jsx')), HardHat, 'Kaam'],
  ['/admin/agent', 'AI agent', lazy(() => import('./pages/admin/Agent.jsx')), Bot, 'Kaam'],
  ['/admin/load-shedding', 'Areas', lazy(() => import('./pages/admin/Schedules.jsx')), MapPin, 'Kaam'],
  ['/admin/users', 'Users', lazy(() => import('./pages/admin/Users.jsx')), Users, 'Users aur bill'],
  ['/admin/bills', 'Sab bills', lazy(() => import('./pages/admin/AllBills.jsx')), ReceiptText, 'Users aur bill'],
  ['/admin/notices', 'Notices', named(adminNotices, 'AdminNotices'), Bell, 'Users aur bill'],
  ['/admin/settings', 'Notice settings', lazy(() => import('./pages/admin/AdminSettings.jsx')), SlidersHorizontal, 'Users aur bill'],
  ['/admin/users/:id', 'User', lazy(() => import('./pages/admin/UserPage.jsx'))],
  ['/admin/notices/:id', 'Notice', named(adminNotices, 'AdminNotice')],
];

const JobLink = lazy(() => import('./pages/staff/JobLink.jsx'));
const STAFF_PAGES = [['/kaam', 'Mera kaam', lazy(() => import('./pages/staff/Work.jsx')), Wrench, '']];
const AREAS = { user: ['/', USER_PAGES, ''], admin: ['/admin', ADMIN_PAGES, 'Admin'], staff: ['/kaam', STAFF_PAGES, 'Electrician'] };
const LIVE = { normal: 'bijli mamool par', outage: 'bijli band', working: 'marammat jari' };

function Item({ page: [to, label, , Icon], onClick, unread }) {
  const count = unread[to] ?? 0;
  return <NavLink to={to} end={to === '/' || to === '/admin'} onClick={onClick}><Icon size={21} aria-hidden /><span>{label}</span>{count > 0 && <b className="badge" aria-label={`${count} naye`}>{count}</b>}</NavLink>;
}

function Shell({ part, role, unread, children }) {
  const install = useInstall();
  const [more, setMore] = useState(false);
  const { pathname } = useLocation();
  const [home, list, title] = AREAS[part];
  const pages = list.filter(([, , , Icon]) => Icon);
  const rest = pages.slice(4);
  const current = pages.find(([to]) => (to === home ? pathname === home : pathname.startsWith(to)));

  useEffect(() => {
    document.title = `${current?.[1] ?? 'Ghar ki bijli'} | ${`Bijli Buddy ${title}`.trim()}`;
    window.scrollTo(0, 0);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => setMore(false);
  const extra = (
    <>
      {part !== 'user' && <Link className="logout" to="/" onClick={close}><House size={21} aria-hidden /><span>Mera ghar</span></Link>}
      {part !== 'admin' && role.admin && <Link className="logout" to="/admin" onClick={close}><ShieldCheck size={21} aria-hidden /><span>Admin dashboard</span></Link>}
      {part !== 'staff' && role.staff_id && <Link className="logout" to="/kaam" onClick={close}><HardHat size={21} aria-hidden /><span>Mera kaam</span></Link>}
      {install && <button className="logout" onClick={install}><Download size={21} aria-hidden /><span>App install karein</span></button>}
      <button className="logout" onClick={async () => { if (role.admin) await adminPing(false).catch(() => {}); supabase.auth.signOut(); }}><LogOut size={21} aria-hidden /><span>Logout</span></button>
    </>
  );
  return (
    <div className={`shell ${part}`}>
      <a className="skip" href="#main">Seedha page par jayein</a>
      <header className="side">
        <strong><Zap size={25} fill="currentColor" aria-hidden /><span>Bijli Buddy{title && <small>{title}</small>}</span></strong>
        <nav aria-label="Menu">{[...new Set(pages.map((p) => p[4]))].map((g) => (
          <div key={g} className="nav-group">{g.trim() && <p>{g}</p>}{pages.filter((p) => p[4] === g).map((p) => <Item key={p[0]} page={p} unread={unread} />)}</div>))}</nav>
        <div className="side-end">{extra}</div>
      </header>
      <main id="main" tabIndex={-1}><OfflineBar />{children}</main>
      <nav className="tabs" aria-label="Mobile menu">
        {pages.slice(0, 4).map((p) => <Item key={p[0]} page={p} unread={unread} />)}
        <button className={rest.includes(current) ? 'active' : ''} onClick={() => setMore(true)}><Menu size={21} aria-hidden /><span>Mazeed</span>{rest.some((p) => unread[p[0]]) && <b className="badge" aria-label="Kuch naya hai">!</b>}</button>
      </nav>
      {more && (
        <Dialog title="Mazeed" onClose={close}>
          <nav className="more">{rest.map((p) => <Item key={p[0]} page={p} onClick={close} unread={unread} />)}{extra}</nav>
        </Dialog>
      )}
    </div>
  );
}

// Har page ke oopar: area ka live haal, naye notice, aur kaun login hai.
function TopBar({ part, unread, agent }) {
  const { settings, areas } = useData();
  const area = areas.find((a) => a.id === settings.area_id);
  return (
    <div className="topbar">
      {part === 'user' && (area
        ? <Link className={`area-chip ${area.live_status}`} to="/load-shedding"><MapPin size={17} aria-hidden /><span>{area.name}: <b>{LIVE[area.live_status]}</b></span></Link>
        : <Link className="area-chip" to="/load-shedding"><MapPin size={17} aria-hidden /><span>Apna area chunein</span></Link>)}
      {part === 'admin' && <Link className={`area-chip ${agent ? 'working' : 'normal'}`} to="/admin/agent"><Bot size={17} aria-hidden /><span>{agent ? 'Agent jawab de raha hai' : 'Aap maujood hain'}</span></Link>}
      <span className="topbar-end">
        {part === 'user' && <Link className="icon-btn" to="/notices" aria-label={unread['/notices'] ? `${unread['/notices']} naye notice` : 'Notices'} title="Notices"><Bell size={21} />{unread['/notices'] > 0 && <i className="dot" />}</Link>}
        <Link className="who" to="/settings"><CircleUserRound size={24} aria-hidden /><span>{settings.full_name.trim() || 'Mera account'}</span></Link>
      </span>
    </div>
  );
}

// Admin app mein hai: har minute server ko batata hai, taake agent ko pata ho ke kaam kis ne sambhalna hai.
function AdminWatch({ onChange }) {
  useEffect(() => {
    let live = true;
    const check = async () => {
      try { const agent = await adminPing(); const [waiting, asks] = await Promise.all([countWaiting(), countRequests()]); if (live) onChange({ agent, waiting, asks }); } catch { /* agle minute dobara */ }
    };
    check();
    const timer = setInterval(check, 60000);
    window.addEventListener('agent', check);
    return () => { live = false; clearInterval(timer); window.removeEventListener('agent', check); };
  }, [onChange]);
  const { pathname } = useLocation();
  useEffect(() => { window.dispatchEvent(new Event('agent')); }, [pathname]);
  return null;
}

// Load-shedding ka reminder har page par chalta hai.
function Reminder() {
  const { outages, settings, reload } = useData();
  useLive(reload, 120000);
  useReminder(outages, settings.remind_minutes, toast);
  return null;
}

export default function App() {
  const [session, setSession] = useState(undefined);
  const [recovery, setRecovery] = useState(false);
  const [role, setRole] = useState(null); // null = abhi poocha ja raha hai
  const [news, setNews] = useState({ notices: 0, talk: 0 });
  const [desk, setDesk] = useState({ agent: false, waiting: 0, asks: 0 });
  const unread = { '/notices': news.notices, '/baat': news.talk, '/admin/messages': desk.waiting, '/admin/users': desk.asks };
  const userId = session?.user.id;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const part = role?.admin && /^\/admin(\/|$)/.test(pathname) ? 'admin' : role?.staff_id && pathname.startsWith('/kaam') ? 'staff' : 'user';

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Yeh sirf menu ke liye hai; asal rok database mein lagi hai.
  useEffect(() => {
    setRole(null);
    if (!userId) return undefined;
    let live = true;
    supabase.rpc('my_role').then(({ data }) => { if (live) setRole(data ?? {}); });
    return () => { live = false; };
  }, [userId]);

  // Admin aur electrician login karte hi apne dashboard par jate hain (refresh par wahin rehta hai jahan tha).
  useEffect(() => {
    if (session === null) sessionStorage.removeItem('landed');
    if (!(role?.admin || role?.staff_id) || sessionStorage.getItem('landed')) return;
    sessionStorage.setItem('landed', '1');
    if (pathname === '/') navigate(role.admin ? '/admin' : '/kaam', { replace: true });
  }, [role, session]); // eslint-disable-line react-hooks/exhaustive-deps

  if (pathname === '/bande') return <Suspense fallback={null}><JobLink /></Suspense>;
  if (session === undefined) return <div className="splash"><Zap size={54} fill="currentColor" aria-label="Bijli Buddy khul raha hai" /></div>;
  if (!session) return <Welcome />;
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />;
  if (session.user.user_metadata?.must_change_password) return <NewPassword first onDone={() => {}} />;
  if (role === null) return <div className="splash"><Zap size={54} fill="currentColor" aria-label="Bijli Buddy khul raha hai" /></div>;

  return (
    <Shell part={part} role={role} unread={unread}>
      <ErrorBoundary>
        <DataProvider key={userId} userId={userId} onUnread={setNews}>
          <Reminder />
          <TopBar part={part} unread={unread} agent={desk.agent} />
          {role.admin && <AdminWatch onChange={setDesk} />}
          <Suspense fallback={<Loading />}>
            <Routes>
              {[...USER_PAGES, ...(role.admin ? ADMIN_PAGES : [])].map(([path, , Page]) => <Route key={path} path={path} element={<Page />} />)}
              {role.staff_id && STAFF_PAGES.map(([path, , Page]) => <Route key={path} path={path} element={<Page areaId={role.staff_area} staffId={role.staff_id} />} />)}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </DataProvider>
      </ErrorBoundary>
      <Toasts />
    </Shell>
  );
}
