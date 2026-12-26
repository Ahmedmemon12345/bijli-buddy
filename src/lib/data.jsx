import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { errText } from './format.js';
import { fetchInfo, fetchTalk } from './chat.js';
import { Loading } from '../components/ui.jsx';

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

const PAGE = 1000; // Supabase ek dafa mein itni hi rows deta hai
export async function fetchPaged(query) {
  const rows = [];
  for (;;) {
    const { data, error } = await query().range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

// Admin ko database sab users ki rows deta hai, is liye user_id ka filter har jagah zaroori hai.
export async function fetchUserData(userId) {
  const all = (table, orderBy) =>
    fetchPaged(() => supabase.from(table).select('*').eq('user_id', userId).order(orderBy).order('id'));
  const [settings, slabs, readings, bills, appliances, notices, areas, complaints, messages, info] = await Promise.all([
    supabase.from('settings').select('*').eq('user_id', userId).single().then(({ data, error }) => {
      if (error) throw error;
      return data;
    }),
    all('tariff_slabs', 'category'), all('readings', 'reading_date'), all('bills', 'bill_month'),
    all('appliances', 'name'), all('notices', 'created_at'),
    fetchPaged(() => supabase.from('areas').select('*').order('city').order('name')),
    fetchPaged(() => supabase.from('complaints').select('*, events:complaint_events(*)').eq('user_id', userId).order('id', { ascending: false })),
    fetchTalk(userId), fetchInfo(),
  ]);
  // Load-shedding: chune hue area ka schedule, aur ghar ka apna.
  const mine = `user_id.eq.${userId}`;
  const every = await fetchPaged(() => supabase.from('outages').select('*')
    .or(settings.area_id ? `area_id.eq.${settings.area_id},${mine}` : mine).order('start_time').order('id'));
  // Area mein har feeder ka apna waqt hai: user ko sirf apne feeder ka dikhta hai.
  const feeders = [...new Set(every.map((o) => o.feeder).filter(Boolean))].sort();
  const outages = every.filter((o) => !o.feeder || o.feeder === settings.feeder);
  return { settings, feeders, slabs, readings, bills, appliances, notices, areas, outages, complaints, messages, info };
}

export function DataProvider({ userId, onUnread, children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setData(await fetchUserData(userId));
      setError('');
    } catch (e) {
      setError(errText(e));
    }
  }, [userId]);
  useEffect(() => { reload(); }, [reload]);

  // App par wapas aate hi naye notice aur admin ki tabdeeliyan aa jayein.
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [reload]);

  const notices = data?.notices.filter((n) => !n.read_at).length ?? 0;
  const talk = data?.messages.filter((m) => m.sender !== 'user' && !m.seen).length ?? 0;
  useEffect(() => { onUnread({ notices, talk }); }, [notices, talk, onUnread]);

  // Har tabdeeli ke baad taza data dobara aata hai.
  const run = async (query) => {
    const { error: e } = await query;
    if (e) throw e;
    await reload();
  };
  const save = (table, { id, ...row }) =>
    run(id ? supabase.from(table).update(row).eq('id', id) : supabase.from(table).insert(row));
  const remove = async (table, id) => {
    const { data: gone, error: e } = await supabase.from(table).delete().eq('id', id).select('id');
    if (e) throw e;
    if (!gone.length) throw { plain: true, message: 'Yeh hataya nahi ja sakta.' };
    await reload();
  };
  const markNoticeRead = (id) => run(supabase.rpc('mark_notice_read', { p_id: id }));
  const saveSettings = ({ user_id, ...row }) =>
    run(supabase.from('settings').update(row).eq('user_id', user_id));
  const saveSlabs = (rows) => run(supabase.from('tariff_slabs').upsert(rows));

  if (!data && !error) return <Loading />;
  if (!data)
    return (
      <div className="center">
            <p role="alert">{error}</p>
            <button className="btn" onClick={reload}>Dobara koshish karein</button>
            <button className="btn quiet" onClick={() => supabase.auth.signOut()}>Logout</button>
      </div>
    );
  return (
    <DataContext.Provider value={{ ...data, reload, save, remove, markNoticeRead, saveSettings, saveSlabs }}>
      {error && <p className="banner bad" role="alert">{error}</p>}
      {children}
    </DataContext.Provider>
  );
}
