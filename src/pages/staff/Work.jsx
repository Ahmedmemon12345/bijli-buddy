import { useState } from 'react';
import { RadioTower } from 'lucide-react';
import { fetchArea, fetchComplaints, isOpen, useLive } from '../../lib/complaints.js';
import { useData } from '../../lib/data.jsx';
import { todayISO } from '../../lib/calc.js';
import { num } from '../../lib/format.js';
import { Dialog } from '../../components/ui.jsx';
import { AreaLive } from '../../components/Complaint.jsx';
import LiveForm from '../../components/LiveForm.jsx';
import WorkList from '../../components/WorkList.jsx';
import { Waiting, useLoad } from '../admin/parts.jsx';

export default function Work({ areaId }) {
  const { settings } = useData();
  const { data, error, reload } = useLoad(async () => {
    const [area, complaints] = await Promise.all([fetchArea(areaId), fetchComplaints(areaId)]);
    return { area, complaints };
  }, areaId);
  useLive(reload);
  const [open, setOpen] = useState(false);
  if (!data) return <><h1>Mera kaam</h1><Waiting error={error} /></>;
  const { area, complaints } = data;
  const count = (test) => num(complaints.filter(test).length);
  return (
    <>
      <div className="head"><div><h1>{area.name} ka kaam</h1><p className="sub">{settings.full_name.trim() || 'Electrician'}, aapko sirf apne area ki shikayatein nazar aati hain.</p></div>
        <button className="btn" onClick={() => setOpen(true)}><RadioTower size={19} aria-hidden />Area ka haal batayein</button></div>
      <AreaLive area={area} />
      {area.live_status !== 'normal' && !complaints.some(isOpen) && <p className="banner">Koi shikayat khuli nahi. Bijli theek ho gayi ho to area ka haal &quot;mamool par&quot; kar dein.</p>}
      <dl className="facts panel big">
        <div><dt>Nayi</dt><dd>{count((c) => c.status === 'new')}</dd></div><div><dt>Kaam jari</dt><dd>{count((c) => ['accepted', 'working'].includes(c.status))}</dd></div>
        <div><dt>Aaj hal hui</dt><dd>{count((c) => c.done_at && todayISO(new Date(c.done_at)) === todayISO())}</dd></div><div><dt>Kul hal hui</dt><dd>{count((c) => c.status === 'done')}</dd></div>
      </dl>
      <WorkList complaints={complaints} reload={reload} />
      {open && <Dialog title="Area ka live haal" onClose={() => setOpen(false)}><LiveForm area={area} onDone={async () => { setOpen(false); await reload(); }} /></Dialog>}
    </>
  );
}
