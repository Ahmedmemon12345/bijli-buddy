import { useEffect, useState } from 'react';
import { askAgent, readMessages, sendMessage } from '../lib/chat.js';
import { useLive } from '../lib/complaints.js';
import { useData } from '../lib/data.jsx';
import AreaTeam from '../components/AreaTeam.jsx';
import ChatBox from '../components/ChatBox.jsx';

const START = ['Bijli nahi aa rahi', 'Meri shikayat ka kya hua?', 'Agli load-shedding kab hai?', 'Kitna bill baqi hai?'];
export default function Chat() {
  const { messages, info, reload } = useData();
  const [waiting, setWaiting] = useState(false);
  useLive(reload, 15000);
  const unread = messages.some((m) => m.sender !== 'user' && !m.seen);
  useEffect(() => { if (unread) readMessages().then(reload, () => {}); }, [unread]); // eslint-disable-line react-hooks/exhaustive-deps
  async function onSend(body) {
    await sendMessage(body);
    await reload();
    // Jawab ka intezar alag chalta hai, taake user agla paigham likh sake.
    setWaiting(info.agent);
    askAgent().catch(() => {}).then(reload).finally(() => setWaiting(false));
  }
  return (
    <>
      <div><h1>Admin se baat</h1><p className="sub">{info.admin_here ? 'Admin maujood hai. Jo bhi masla ho likhein.' : info.agent ? 'Admin abhi busy hai. Buddy agent foran jawab dega, aur aapka paigham admin ko bhi milega.' : 'Jo bhi masla ho likhein, admin aate hi jawab dega.'}</p></div>
      <ChatBox me="user" messages={messages} onSend={onSend} waiting={waiting} placeholder="Apna masla likhein"
        empty={(send) => <><p>Abhi koi baat nahi hui. Khud likhein, ya in mein se chunein:</p><div className="chips">{START.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div></>} />
      <AreaTeam info={info} chat />
      <p className="fine">Taar giri ho, aag ho ya kisi ko jhatka laga ho to paigham ka intezar na karein: 1122 ya 118 par call karein.</p>
    </>
  );
}
