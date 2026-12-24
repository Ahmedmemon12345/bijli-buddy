import { useEffect, useRef } from 'react';
import { supabase } from './supabase.js';
import { fetchPaged } from './data.jsx';

export const KINDS = ['Bijli nahi aa rahi', 'Voltage kam ya zyada', 'Taar ya khamba', 'Transformer', 'Meter kharab', 'Doosra masla'];
export const isOpen = (c) => ['new', 'accepted', 'working'].includes(c.status);
export const complaintNo = (id) => `SH-${String(id).padStart(4, '0')}`;
const must = ({ data, error }) => { if (error) throw error; return data; };

// RLS khud tay karta hai: electrician ko apne area ki, admin ko sab ki shikayatein milti hain.
export const fetchComplaints = (areaId) => fetchPaged(() => {
  const q = supabase.from('complaints').select('*, events:complaint_events(*)').order('id', { ascending: false });
  return areaId ? q.eq('area_id', areaId) : q;
});
export const fetchArea = async (id) => must(await supabase.from('areas').select('*').eq('id', id).single());
export const fetchAreas = () => fetchPaged(() => supabase.from('areas').select('*').order('city').order('name'));
export const act = async (id, action, note = '', minutes = null) =>
  must(await supabase.rpc('complaint_action', { p_id: id, p_action: action, p_note: note, p_minutes: minutes }));
export const setAreaStatus = async (area, status, note, minutes) =>
  must(await supabase.rpc('set_area_status', { p_area: area, p_status: status, p_note: note, p_minutes: minutes }));

export const fetchStaff = async () => must(await supabase.from('staff').select('*'));
export const saveStaff = async (row) => must(await supabase.from('staff').upsert(row));
export const removeStaff = async (userId) => must(await supabase.from('staff').delete().eq('user_id', userId));

// Shikayat ya area ka haal badle to foran taza data. Live connection na bane to har 30 second baad.
let channels = 0;
export function useLive(refresh, every = 30000) {
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    let timer;
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => latest.current(), 400); };
    const channel = supabase.channel(`live-${++channels}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'complaints' }, soon)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'areas' }, soon)
      .subscribe();
    const poll = setInterval(() => { if (document.visibilityState === 'visible') latest.current(); }, every);
    return () => { clearTimeout(timer); clearInterval(poll); supabase.removeChannel(channel); };
  }, [every]);
}
