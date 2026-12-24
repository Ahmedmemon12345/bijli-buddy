import { useState } from 'react';
import { fetchComplaints, useLive } from '../../lib/complaints.js';
import WorkList from '../../components/WorkList.jsx';
import { Waiting, useLoad } from './parts.jsx';

export default function AdminComplaints() {
  const { data, error, reload } = useLoad(() => fetchComplaints(), 'all');
  useLive(reload);
  const [area, setArea] = useState('');
  if (!data) return <><h1>Shikayatein</h1><Waiting error={error} /></>;
  const names = [...new Set(data.map((c) => c.area_name))].sort();
  return (
    <>
      <h1>Shikayatein</h1>
      <label className="field select narrow"><span>Area</span><select value={area} onChange={(e) => setArea(e.target.value)}><option value="">Sab areas</option>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
      <WorkList complaints={data.filter((c) => !area || c.area_name === area)} reload={reload} showArea />
    </>
  );
}
