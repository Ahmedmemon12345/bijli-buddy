import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bot, MessageCircle } from 'lucide-react';
import { fetchOverview } from '../../lib/admin.js';
import { fetchAllTalk, readMessages, sendMessage } from '../../lib/chat.js';
import { useLive } from '../../lib/complaints.js';
import ChatBox from '../../components/ChatBox.jsx';
import { when } from '../../components/Complaint.jsx';
import { Empty } from '../../components/ui.jsx';
import { Waiting, nameOf, useLoad } from './parts.jsx';

const wants = (m) => (m.sender === 'user' && !m.seen) || m.needs_admin;
export default function Messages() {
  const [params, setParams] = useSearchParams();
  const who = params.get('user');
  const { data, error, reload } = useLoad(async () => {
    const [users, talk] = await Promise.all([fetchOverview(), fetchAllTalk()]);
    return { users, talk };
  }, 'talk');
  useLive(reload, 15000);
  const mine = data?.talk.filter((m) => m.user_id === who) ?? [];
  const unread = mine.some((m) => m.sender === 'user' && !m.seen);
  useEffect(() => { if (unread) readMessages(who).then(reload, () => {}); }, [who, unread]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return <><h1>Paigham</h1><Waiting error={error} /></>;
  const user = data.users.find((u) => u.user_id === who);
  const threads = [...new Set(data.talk.map((m) => m.user_id))].map((id) => {
    const list = data.talk.filter((m) => m.user_id === id);
    return { id, user: data.users.find((u) => u.user_id === id), last: list.at(-1), wants: list.filter(wants).length };
  }).sort((a, b) => (b.wants > 0) - (a.wants > 0) || b.last.id - a.last.id);
  return (
    <>
      <div><h1>Paigham</h1><p className="sub">Jin users ko aapka jawab chahiye woh sab se oopar hain. Agent ke jawab peele rang mein hain.</p></div>
      {threads.length === 0 && !who ? <Empty icon={MessageCircle}>Abhi kisi user ne paigham nahi bheja.</Empty> : (
        <div className={`inbox${who ? ' open' : ''}`}>
          <ul className="threads panel">{threads.map((t) => (
            <li key={t.id}><button aria-current={t.id === who ? 'true' : undefined} onClick={() => setParams({ user: t.id })}>
              <span><b>{t.user ? nameOf(t.user) : 'User'}</b>{t.wants > 0 && <i className="badge">{t.wants}</i>}</span>
              <span className="snip">{t.last.sender === 'agent' && <Bot size={15} aria-label="Agent" />}{t.last.body}</span><small>{when(t.last.created_at)}</small></button></li>))}</ul>
          {who && user ? (
            <div className="thread">
              <div className="head"><h2><button className="icon-btn back-btn" aria-label="Sab paigham" onClick={() => setParams({})}><ArrowLeft size={21} /></button>{nameOf(user)}</h2><Link to={`/admin/users/${who}`}>Poora data dekhein</Link></div>
              <ChatBox key={who} me="admin" messages={mine} placeholder={`${nameOf(user)} ko jawab`} onSend={async (b) => { await sendMessage(b, who); await reload(); }}
                empty={() => <p>Is user se abhi koi baat nahi hui. Neeche se pehla paigham likhein.</p>} />
            </div>) : <p className="empty thread-none">Baat dekhne ke liye user chunein.</p>}
        </div>)}
    </>
  );
}
