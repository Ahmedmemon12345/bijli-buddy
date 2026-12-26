import { useEffect, useRef } from 'react';
import { supabase } from './supabase.js';
import { SITE_URL } from './config.js';
import { fetchPaged } from './data.jsx';

export const KINDS = ['Bijli nahi aa rahi', 'Voltage kam ya zyada', 'Taar ya khamba', 'Transformer', 'Meter kharab', 'Doosra masla'];
export const isOpen = (c) => ['new', 'assigned', 'accepted', 'working'].includes(c.status);
export const isUrgent = (c) => c.priority === 'urgent' && isOpen(c);
export const complaintNo = (id) => `SH-${String(id).padStart(4, '0')}`;
const must = ({ data, error }) => { if (error) throw error; return data; };

// RLS khud tay karta hai: electrician ko sirf use bheji hui, admin ko sab shikayatein milti hain.
export const fetchComplaints = (staffId) => fetchPaged(() => {
  const q = supabase.from('complaints').select('*, events:complaint_events(*)').order('id', { ascending: false });
  return staffId ? q.eq('assigned_staff', staffId) : q;
});
export const fetchArea = async (id) => must(await supabase.from('areas').select('*').eq('id', id).single());
export const fetchAreas = () => fetchPaged(() => supabase.from('areas').select('*').order('city').order('name'));
export const act = async (id, action, note = '', minutes = null) =>
  must(await supabase.rpc('complaint_action', { p_id: id, p_action: action, p_note: note, p_minutes: minutes }));
// Sirf admin: shikayat ek bande ko bhejna, ya sab nayi shikayatein area ke hisaab se baantna.
export const assign = async (id, staff, note = '', priority = null) =>
  must(await supabase.rpc('assign_complaint', { p_id: id, p_staff: staff, p_note: note, p_priority: priority }));
export const assignAll = async () => must(await supabase.rpc('assign_all'));
export const rate = async (id, rating, feedback = '') =>
  must(await supabase.rpc('rate_complaint', { p_id: id, p_rating: rating, p_feedback: feedback }));
export const setAreaStatus = async (area, status, note, minutes) =>
  must(await supabase.rpc('set_area_status', { p_area: area, p_status: status, p_note: note, p_minutes: minutes }));

export const fetchStaff = async () => must(await supabase.from('staff').select('*').order('id'));
export const saveStaff = async ({ id, ...row }) => must(id ? await supabase.from('staff').update(row).eq('id', id) : await supabase.from('staff').insert(row));
export const divideTeam = async () => must(await supabase.rpc('divide_team'));
export const removeStaff = async (id) => must(await supabase.from('staff').delete().eq('id', id));

// Electrician ka apna link. Khufia hissa # ke baad hai, is liye kisi server ke record mein nahi jata.
export const siteUrl = () => SITE_URL || `${window.location.origin}${import.meta.env.BASE_URL}`;
export const staffLink = async (id, fresh = false) => `${siteUrl()}bande#${must(await supabase.rpc('staff_link', { p_staff: id, p_new: fresh }))}`;
export const workView = async (token) => must(await supabase.rpc('work_view', { p_token: token }));
export const workAction = async (token, id, action, note = '', minutes = null) =>
  must(await supabase.rpc('work_action', { p_token: token, p_id: id, p_action: action, p_note: note, p_minutes: minutes }));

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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'account_requests' }, soon)
      .subscribe();
    const poll = setInterval(() => { if (document.visibilityState === 'visible') latest.current(); }, every);
    return () => { clearTimeout(timer); clearInterval(poll); supabase.removeChannel(channel); };
  }, [every]);
}
