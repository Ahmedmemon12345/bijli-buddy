import { supabase } from './supabase.js';

const must = ({ data, error }) => { if (error) throw error; return data; };
export const fetchInfo = async () => must(await supabase.rpc('area_info'));
// Taza 200 paigham, purane se naye ki tarteeb mein.
export const fetchTalk = async (userId) => must(await supabase.from('messages').select('*').eq('user_id', userId).order('id', { ascending: false }).limit(200)).reverse();
export const fetchAllTalk = async () => must(await supabase.from('messages').select('*').order('id', { ascending: false }).limit(1000)).reverse();
export const sendMessage = async (body, userId) => must(await supabase.rpc('send_message', userId ? { p_body: body, p_user: userId } : { p_body: body }));
export const readMessages = async (userId) => must(await supabase.rpc('read_messages', userId ? { p_user: userId } : {}));
export const countWaiting = async () => {
  const { count, error } = await supabase.from('messages').select('id', { count: 'exact', head: true }).or('and(sender.eq.user,seen.is.false),needs_admin.is.true');
  if (error) throw error;
  return count ?? 0;
};
// Agent khud dekhta hai ke admin maujood hai ya nahi; maujood ho to chup rehta hai.
export async function askAgent() {
  const { data, error } = await supabase.functions.invoke('buddy-agent', { body: {} });
  if (error) throw error;
  return data;
}
export async function agentHasAi() {
  const { data, error } = await supabase.functions.invoke('buddy-agent', { body: { status: true } });
  return error ? null : data.ai;
}
export const adminPing = async (here = true) => must(await supabase.rpc('admin_ping', { p_here: here }));
export const agentLog = async () => must(await supabase.from('complaint_events').select('*').eq('by_role', 'agent').order('id', { ascending: false }).limit(20));

// WhatsApp par kaam ki tafseel, admin ke apne WhatsApp se jati hai.
export function whatsapp(phone, text) {
  const n = (phone ?? '').replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '92');
  return n.length >= 11 ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}
