import { useState } from 'react';
import { Bot, MessageCircle, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchAppSettings, fetchOverview, saveAppSettings } from '../../lib/admin.js';
import { adminPing, agentHasAi, agentLog, fetchAllTalk } from '../../lib/chat.js';
import { complaintNo, useLive } from '../../lib/complaints.js';
import { errText } from '../../lib/format.js';
import { when } from '../../components/Complaint.jsx';
import { toast } from '../../components/ui.jsx';
import { Waiting, nameOf, useLoad } from './parts.jsx';

const MODES = [
  ['auto', 'Khud faisla kare', 'Aap app mein maujood hon to chup rehta hai. Busy karein ya app band karein to 3 minute mein kaam sambhal leta hai.'],
  ['on', 'Hamesha jawab de', 'Aap maujood hon tab bhi agent jawab deta hai aur kaam bhejta hai. Aazmane ke liye bhi yahi chunein.'],
  ['off', 'Band', 'Agent kuch nahi karta. Sab paigham aur shikayatein aapka intezar karti hain.'],
];
export default function Agent() {
  const { data, error, reload } = useLoad(async () => {
    const active = await adminPing();
    const [s, ai, sent, talk, users] = await Promise.all([fetchAppSettings(), agentHasAi(), agentLog(), fetchAllTalk(), fetchOverview()]);
    const name = Object.fromEntries(users.map((u) => [u.user_id, nameOf(u)]));
    const log = [...sent.map((e) => ({ key: `e${e.id}`, at: e.created_at, icon: Send, text: `${complaintNo(e.complaint_id)}: ${e.note}`, to: '/admin/complaints' })),
      ...talk.filter((m) => m.sender === 'agent').slice(-20).map((m) => ({ key: `m${m.id}`, at: m.created_at, icon: MessageCircle, text: `${name[m.user_id] ?? 'User'} ko jawab: ${m.body}`, to: `/admin/messages?user=${m.user_id}` }))]
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 20);
    return { s, ai, active, log };
  }, 'agent');
  useLive(reload);
  const [problem, setProblem] = useState('');
  if (!data) return <><h1>AI agent</h1><Waiting error={error} /></>;
  const { s, ai, active, log } = data;
  async function set(change) {
    try { setProblem(''); await saveAppSettings({ id: s.id, ...change }); toast('Agent ki setting badal gayi.'); await reload(); window.dispatchEvent(new Event('agent')); } catch (e) { setProblem(errText(e)); }
  }
  return (
    <>
      <div><h1>AI agent</h1><p className="sub">Aap busy hon ya app band ho to agent user ko jawab deta hai aur nayi shikayat area ke bande ko bhejta hai.</p></div>
      {problem && <p className="banner bad" role="alert">{problem}</p>}
      <section className={`agent-now ${active ? 'on' : ''}`}><Bot size={40} aria-hidden /><div><h2>{active ? 'Agent abhi kaam sambhal raha hai' : s.agent_mode === 'off' ? 'Agent band hai' : 'Aap maujood hain, agent chup hai'}</h2>
        <p>{active ? 'Naye paigham aur shikayatein agent dekh raha hai.' : s.agent_mode === 'off' ? 'Neeche se chalu kar sakte hain.' : 'Aap jaye ya busy hon to khud chalu ho jayega.'}</p></div>
        {s.agent_mode === 'auto' && <button className="btn light" onClick={() => set({ admin_busy: !s.admin_busy })}>{s.admin_busy ? 'Main wapas aa gaya' : 'Main busy hoon'}</button>}</section>
      <div className="desk">
        <section className="panel"><fieldset className="people"><legend>Agent kab kaam kare</legend>{MODES.map(([k, label, text]) => (
          <label key={k}><input type="radio" name="mode" checked={s.agent_mode === k} onChange={() => set({ agent_mode: k })} /><span><b>{label}</b><small>{text}</small></span></label>))}</fieldset></section>
        <section className="panel"><h2>Jawab kahan se aate hain</h2>
          {ai === null ? <p>Agent ke server se raabta nahi hua. Internet dekh kar page dobara kholein.</p> : ai ? <p><span className="tag good">Gemini AI juda hua hai.</span> Agent user ki baat samajh kar us ke apne data se jawab deta hai.</p>
            : <><p>Gemini AI abhi juda nahi. Agent pakke jawab de raha hai: shikayat ka status, load-shedding, bill, voltage, meter aur khatra. Jo baat na samjhe woh aapke liye rakh deta hai.</p>
              <p className="fine">AI chalu karne ke liye Google AI Studio se key lein aur Supabase &gt; Edge Functions &gt; Secrets mein <b>GEMINI_API_KEY</b> ke naam se dalein. Code badalne ki zaroorat nahi.</p></>}
          <p className="fine">Agent bill maaf nahi karta, data nahi badalta aur har jawab par &quot;khudkaar&quot; likha hota hai.</p></section>
      </div>
      <section className="panel"><h2>Agent ne kya kiya</h2>
        {log.length === 0 ? <p>Abhi kuch nahi kiya.</p> : <ul className="slots">{log.map(({ key, at, icon: Icon, text, to }) => <li key={key}><span className="log"><Icon size={18} aria-hidden /><span>{text}<small className="note">{when(at)}</small></span></span><Link to={to}>Dekhein</Link></li>)}</ul>}</section>
    </>
  );
}
