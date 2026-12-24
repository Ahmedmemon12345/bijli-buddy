import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Calculator as CalcIcon, Download, Gauge, HardHat, House, LayoutDashboard, LogOut, Menu, MessageSquareWarning, PiggyBank, Plug, ReceiptText, Settings as Gear, ShieldCheck, SlidersHorizontal, Users, Zap, ZapOff } from 'lucide-react';
import { supabase } from './lib/supabase.js';
import { useInstall } from './lib/install.js';
import { useLive } from './lib/complaints.js';
import { useReminder } from './lib/remind.js';
import { DataProvider, useData } from './lib/data.jsx';
import { Dialog, Loading, OfflineBar, Toasts, toast } from './components/ui.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Auth, { NewPassword } from './pages/Auth.jsx';

// Har page alag file mein build hota hai, is liye app jaldi khulti hai.
const named = (get, name) => lazy(() => get().then((m) => ({ default: m[name] })));
const notices = () => import('./pages/Notices.jsx');
const adminNotices = () => import('./pages/admin/AdminNotices.jsx');

// [address, naam, page, icon]. Icon na ho to menu mein nahi aata.
const USER_PAGES = [
  ['/', 'Dashboard', lazy(() => import('./pages/Dashboard.jsx')), LayoutDashboard],
  ['/load-shedding', 'Load-shedding', lazy(() => import('./pages/LoadShedding.jsx')), ZapOff],
  ['/appliances', 'Appliances', lazy(() => import('./pages/Appliances.jsx')), Plug],
  ['/bachat', 'Bachat', lazy(() => import('./pages/Savings.jsx')), PiggyBank],
  ['/shikayat', 'Shikayat', lazy(() => import('./pages/Complaints.jsx')), MessageSquareWarning],
  ['/bills', 'Bills', lazy(() => import('./pages/Bills.jsx')), ReceiptText],
  ['/readings', 'Readings', lazy(() => import('./pages/Readings.jsx')), Gauge],
  ['/notices', 'Notices', named(notices, 'NoticeList'), Bell],
  ['/calculator', 'Calculator', lazy(() => import('./pages/Calculator.jsx')), CalcIcon],
  ['/settings', 'Settings', lazy(() => import('./pages/Settings.jsx')), Gear],
  ['/notices/:id', 'Notice', named(notices, 'NoticePage')],
];
const ADMIN_PAGES = [
  ['/admin', 'Dashboard', lazy(() => import('./pages/admin/Home.jsx')), LayoutDashboard],
  ['/admin/users', 'Users', lazy(() => import('./pages/admin/Users.jsx')), Users],
  ['/admin/bills', 'Sab bills', lazy(() => import('./pages/admin/AllBills.jsx')), ReceiptText],
  ['/admin/complaints', 'Shikayatein', lazy(() => import('./pages/admin/AdminComplaints.jsx')), MessageSquareWarning],
  ['/admin/electricians', 'Electricians', lazy(() => import('./pages/admin/Electricians.jsx')), HardHat],
  ['/admin/notices', 'Notices', named(adminNotices, 'AdminNotices'), Bell],
  ['/admin/load-shedding', 'Load-shedding', lazy(() => import('./pages/admin/Schedules.jsx')), ZapOff],
  ['/admin/settings', 'Notice settings', lazy(() => import('./pages/admin/AdminSettings.jsx')), SlidersHorizontal],
  ['/admin/users/:id', 'User', lazy(() => import('./pages/admin/UserPage.jsx'))],
  ['/admin/notices/:id', 'Notice', named(adminNotices, 'AdminNotice')],
];

const STAFF_PAGES = [['/kaam', 'Mera kaam', lazy(() => import('./pages/staff/Work.jsx')), HardHat]];
const AREAS = { user: ['/', USER_PAGES, ''], admin: ['/admin', ADMIN_PAGES, 'Admin'], staff: ['/kaam', STAFF_PAGES, 'Electrician'] };

function Item({ page: [to, label, , Icon], onClick, unread }) {
  const count = to === '/notices' ? unread : 0;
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
      {part !== 'staff' && role.staff_area && <Link className="logout" to="/kaam" onClick={close}><HardHat size={21} aria-hidden /><span>Mera kaam</span></Link>}
      {install && <button className="logout" onClick={install}><Download size={21} aria-hidden /><span>App install karein</span></button>}
      <button className="logout" onClick={() => supabase.auth.signOut()}><LogOut size={21} aria-hidden /><span>Logout</span></button>
    </>
  );
  return (
    <div className={`shell ${part}`}>
      <a className="skip" href="#main">Seedha page par jayein</a>
      <header className="side">
        <strong><Zap size={25} fill="currentColor" aria-hidden /><span>Bijli Buddy{title && <small>{title}</small>}</span></strong>
        <nav aria-label="Menu">{pages.map((p) => <Item key={p[0]} page={p} unread={unread} />)}</nav>
        <div className="side-end">{extra}</div>
      </header>
      <main id="main" tabIndex={-1}><OfflineBar />{children}</main>
      <nav className="tabs" aria-label="Mobile menu">
        {pages.slice(0, 4).map((p) => <Item key={p[0]} page={p} unread={0} />)}
        <button className={rest.includes(current) ? 'active' : ''} onClick={() => setMore(true)}><Menu size={21} aria-hidden /><span>Mazeed</span>{part === 'user' && unread > 0 && <b className="badge" aria-label={`${unread} naye notice`}>{unread}</b>}</button>
      </nav>
      {more && (
        <Dialog title="Mazeed" onClose={close}>
          <nav className="more">{rest.map((p) => <Item key={p[0]} page={p} onClick={close} unread={unread} />)}{extra}</nav>
        </Dialog>
      )}
    </div>
  );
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
  const [unread, setUnread] = useState(0);
  const userId = session?.user.id;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const part = role?.admin && /^\/admin(\/|$)/.test(pathname) ? 'admin' : role?.staff_area && pathname.startsWith('/kaam') ? 'staff' : 'user';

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
    if (!(role?.admin || role?.staff_area) || sessionStorage.getItem('landed')) return;
    sessionStorage.setItem('landed', '1');
    if (pathname === '/') navigate(role.admin ? '/admin' : '/kaam', { replace: true });
  }, [role, session]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session === undefined) return <div className="splash"><Zap size={54} fill="currentColor" aria-label="Bijli Buddy khul raha hai" /></div>;
  if (!session) return <Auth />;
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />;
  if (session.user.user_metadata?.must_change_password) return <NewPassword first onDone={() => {}} />;
  if (role === null) return <div className="splash"><Zap size={54} fill="currentColor" aria-label="Bijli Buddy khul raha hai" /></div>;

  return (
    <Shell part={part} role={role} unread={unread}>
      <ErrorBoundary>
        <DataProvider key={userId} userId={userId} onUnread={setUnread}>
          <Reminder />
          <Suspense fallback={<Loading />}>
            <Routes>
              {[...USER_PAGES, ...(role.admin ? ADMIN_PAGES : [])].map(([path, , Page]) => <Route key={path} path={path} element={<Page />} />)}
              {role.staff_area && STAFF_PAGES.map(([path, , Page]) => <Route key={path} path={path} element={<Page areaId={role.staff_area} />} />)}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </DataProvider>
      </ErrorBoundary>
      <Toasts />
    </Shell>
  );
}
