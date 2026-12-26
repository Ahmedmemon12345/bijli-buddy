import { supabase } from './supabase.js';
import { fetchPaged } from './data.jsx';

const must = ({ data, error }) => { if (error) throw error; return data; };

export const fetchOverview = () =>
  fetchPaged(() => supabase.from('user_overview').select('*').order('created_at', { ascending: false }).order('user_id'));
export const fetchAllNotices = () => fetchPaged(() => supabase.from('notices').select('*').order('id', { ascending: false }));
export const fetchNotice = async (id) => must(await supabase.from('notices').select('*').eq('id', id).single());
export const fetchHistory = (userId) =>
  fetchPaged(() => supabase.from('bill_history').select('*').eq('user_id', userId).order('id', { ascending: false }));
export const fetchAppSettings = async () => must(await supabase.from('app_settings').select('*').single());
export async function saveAppSettings({ id, ...row }) {
  const rows = must(await supabase.from('app_settings').update(row).eq('id', id).select('id'));
  if (!rows.length) throw { plain: true, message: 'Sirf admin yeh settings badal sakta hai.' };
}
export async function saveUserBill(userId, { id, ...row }) {
  must(id ? await supabase.from('bills').update(row).eq('id', id) : await supabase.from('bills').insert({ ...row, user_id: userId }));
}
export const reviewBill = async (id, approve, note = '') =>
  must(await supabase.rpc('admin_review_bill', { p_bill: id, p_approve: approve, p_note: note }));

// Email bhejo aur natija aam zubaan mein batao.
export async function emailNotice(id) {
  const { data, error } = await supabase.functions.invoke('send-notices', { body: { notice_id: id } });
  if (error) return 'Email ka server jawab nahi de raha. Notice app mein maujood hai, email baad mein dobara bhejein.';
  if (!data.configured) return 'Notice app mein bhej diya. Email abhi nahi gayi, kyun ke Gmail set nahi hai.';
  if (data.sent) return 'Notice app aur email dono par bhej diya.';
  return 'Notice app mein bhej diya, lekin email nahi gayi. Wajah Notices mein dekhein.';
}
export async function sendNotice(userId, message) {
  const id = must(await supabase.rpc('admin_send_notice', { p_user: userId, p_message: message }));
  return emailNotice(id);
}

async function adminUsers(body) {
  const { data, error } = await supabase.functions.invoke('admin-users', { body });
  if (error) throw { plain: true, message: 'Server jawab nahi de raha ya ijazat nahi. Dobara login kar ke koshish karein.' };
  if (data.problem) throw { plain: true, message: data.problem };
  return data; // { user_id, email, password }
}
export const createUser = (details) => adminUsers({ action: 'create', ...details });
export const resetPassword = (userId) => adminUsers({ action: 'reset_password', user_id: userId });

export const fetchAllBills = () => fetchPaged(() => supabase.from('bills').select('*').order('bill_month', { ascending: false }).order('id'));
export const fetchAreaOutages = () => fetchPaged(() => supabase.from('outages').select('*').not('area_id', 'is', null).order('start_time').order('id'));
export const importSchedule = async (rows, source) => must(await supabase.rpc('admin_import_schedule', { p_rows: rows, p_source: source }));
export const deleteArea = async (id) => must(await supabase.from('areas').delete().eq('id', id));

// Bahar se aayi hui darkhwastein: naya account ya password.
export const fetchRequests = async () => must(await supabase.from('account_requests').select('*').order('id'));
export const dropRequest = async (id) => must(await supabase.from('account_requests').delete().eq('id', id));
export const requestAccount = async (f) => must(await supabase.rpc('request_account', { p_kind: f.kind, p_email: f.email, p_phone: f.phone, p_name: f.name ?? '', p_address: f.address ?? '', p_city: f.city ?? '' }));
export async function countRequests() {
  const { count, error } = await supabase.from('account_requests').select('id', { count: 'exact', head: true });
  if (error) throw error;
  return count ?? 0;
}
