import { Link } from 'react-router-dom';
import { Bot, HardHat, Mail, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { span } from '../lib/outage.js';

// User ke kaam ki maloomat: area mein kaun duty par hai aur admin se raabta kaise ho.
export default function AreaTeam({ info, chat }) {
  return (
    <section className="panel area-team">
      <div><h2><HardHat size={22} aria-hidden />{info.area ? `${info.area} ki team` : 'Aapke area ki team'}</h2>
        {!info.area ? <p><Link to="/load-shedding">Apna area chunein</Link>, phir yahan us ke electrician nazar aayenge.</p>
          : info.team.length === 0 ? <p>Is area ka apna electrician abhi nahi. Aapka kaam doosre area ke farigh electrician ko diya jata hai.</p>
            : <ul>{info.team.map((t, i) => <li key={i}><span>{t.name}</span><span className={`tag pill ${t.active ? 'good' : ''}`}>{t.active ? 'Duty par' : 'Chutti par'}</span></li>)}</ul>}
        {info.area && <p className="fine">Area mein {info.open} shikayat khuli{info.minutes ? `, masla ausatan ${span(info.minutes * 6e4)} mein hal hota hai` : ''}.</p>}</div>
      <div><h2>{info.admin_here ? <ShieldCheck size={22} aria-hidden /> : <Bot size={22} aria-hidden />}{info.admin_here ? 'Admin maujood hai' : info.agent ? 'Buddy agent jawab de raha hai' : 'Admin abhi maujood nahi'}</h2>
        <p>{info.admin_here ? 'Koi bhi masla ho to seedha likhein.' : info.agent ? 'Admin busy ya ghair hazir hai. Agent foran jawab dega aur aapka paigham admin ko bhi milega.' : 'Paigham chor dein, admin aate hi jawab dega.'}</p>
        {info.phone && <p className="contact"><a href={`tel:${info.phone.replace(/[^\d+]/g, '')}`}><Phone size={17} aria-hidden />{info.phone}</a></p>}
        {info.email && <p className="contact"><a href={`mailto:${info.email}`}><Mail size={17} aria-hidden />{info.email}</a></p>}
        {!chat && <Link className="btn" to="/baat"><MessageCircle size={19} aria-hidden />Admin se baat karein</Link>}</div>
    </section>
  );
}
