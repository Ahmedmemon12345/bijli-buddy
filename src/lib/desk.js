import { fetchOverview } from './admin.js';
import { fetchAreas, fetchComplaints, fetchStaff } from './complaints.js';
import { teamOf } from '../components/AssignForm.jsx';

// Admin ke kaam wale pages ka sanjha data: shikayatein, team aur areas.
export async function fetchDesk() {
  const [users, complaints, staff, areas] = await Promise.all([fetchOverview(), fetchComplaints(), fetchStaff(), fetchAreas()]);
  return { users, complaints, staff, areas, team: teamOf(staff, users, complaints, areas) };
}
const hours = (c) => (Date.parse(c.done_at) - Date.parse(c.created_at));
export const avgTime = (list) => { const d = list.filter((c) => c.status === 'done' && c.done_at); return d.length ? d.reduce((s, c) => s + hours(c), 0) / d.length : null; };
export const avgRating = (list) => { const r = list.filter((c) => c.rating); return r.length ? r.reduce((s, c) => s + c.rating, 0) / r.length : null; };
