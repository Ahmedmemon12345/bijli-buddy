import { ArrowDown, Gauge, HardHat, House, LifeBuoy, PiggyBank, Plug, ShieldCheck, Zap, ZapOff } from 'lucide-react';
import AuthForm from './Auth.jsx';
import { Feeder } from '../components/Complaint.jsx';

// Ghar: x, y neeche ka markaz. lit = khirkiyan roshan.
const Home = ({ x, y, lit }) => (
  <g transform={`translate(${x} ${y})`} className={lit ? 'lit' : 'dark'}>
    <path d="M-20 0v-24L0-41l20 17V0z" /><rect x="-11" y="-19" width="8" height="9" /><rect x="3" y="-19" width="8" height="9" />
  </g>
);
// Shehar ki line: ek grid, teen area. Ek area band hai aur banda raaste mein hai.
function CityLine() {
  return (
    <svg className="city" viewBox="0 0 640 300" role="img" aria-label="Misaal: do area roshan hain, teesre mein bijli band hai aur electrician raaste mein hai">
      <g className="wire"><path d="M64 96H560" /><path d="M170 96V196M365 96V196" /><path className="cut" d="M560 96V196" /></g>
      <g className="flow-wire"><path d="M64 96H560" /><path d="M170 96V196M365 96V196" /></g>
      <g className="pylon"><path d="M64 62 40 196M64 62l24 134M50 140h28M46 164h36M38 84h52M44 104h40" /></g>
      {[170, 365, 560].map((x, i) => <circle key={x} cx={x} cy="96" r="9" className={i === 2 ? 'node off' : 'node'} />)}
      <path className="ground" d="M20 236H620" />
      {[[140, 1], [200, 1], [335, 1], [395, 1], [530, 0], [590, 0]].map(([x, lit]) => <Home key={x} x={x} y={236} lit={!!lit} />)}
      <g className="van"><path d="M440 236v-20h26l10 10v10z" /><circle cx="448" cy="237" r="5" /><circle cx="468" cy="237" r="5" /></g>
      <g className="labels"><text x="170" y="266">Gulshan</text><text x="365" y="266">Clifton</text><text x="560" y="266">Nazimabad</text>
        <text x="170" y="285" className="ok">Bijli mamool par</text><text x="365" y="285" className="ok">Bijli mamool par</text><text x="560" y="285" className="bad">Banda raaste mein</text></g>
    </svg>
  );
}

const JOBS = [
  [ZapOff, 'Load-shedding ka waqt', 'Apne area ka schedule dekhein. Bijli jane se pehle app yaad dilati hai.'],
  [LifeBuoy, 'Masla khud pehchanein', 'Chand sawalon ke jawab dein; breaker, voltage ya meter, pata chal jata hai.'],
  [Gauge, 'Bill aane se pehle andaza', 'Meter ki reading likhein aur dekhein mahine ka bill kitna banega.'],
  [Plug, 'Kaunsi machine kitna kha rahi hai', 'AC, fridge, motor: har machine ka mahine ka kharcha alag.'],
  [PiggyBank, 'Bachat ki list', 'Sab se zyada paisa bachane wali tabdeeli sab se oopar.'],
];
const ROLES = [
  [House, 'User', 'Shikayat likhta hai, status aur electrician ka phone dekhta hai, kaam ke baad raaye deta hai.'],
  [ShieldCheck, 'Admin', 'Sab shikayatein ek board par dekhta hai aur har kaam us area ke bande ko bhejta hai.'],
  [HardHat, 'Electrician', 'Sirf apna kaam dekhta hai: pata, phone aur naqsha. Wahin se qabool, shuru aur hal likhta hai.'],
];

export default function Welcome() {
  return (
    <div className="welcome">
      <header className="w-top"><strong><Zap size={26} fill="currentColor" aria-hidden />Bijli Buddy</strong>
        <nav aria-label="Is page par"><a href="#safar">Shikayat ka safar</a><a href="#suhulat">Suhulatein</a></nav><a className="btn light" href="#login">Login</a></header>
      <main>
        <section className="hero">
          <div className="hero-text"><h1>Bijli ka masla ho to pata ho kaun theek kar raha hai</h1>
            <p>Shikayat likhein. Admin aapke area ke electrician ko bhejta hai, aur aap har qadam apne phone par dekhte hain.</p>
            <CityLine /></div>
          <AuthForm />
        </section>
        <section className="w-band" id="safar">
          <h2>Shikayat ka safar</h2>
          <p className="lead">Shikayat likhne se masla hal hone tak paanch qadam. Kaam jahan tak pohanche, line wahan tak roshan hoti hai.</p>
          <Feeder status="working" />
          <ol className="walk">{['Aap shikayat likhte hain, admin ko foran milti hai.', 'Admin us area ke bande ko bhejta hai.', 'Banda qabool karta hai aur waqt batata hai.', 'Kaam shuru hota hai, aapko nazar aata hai.', 'Masla hal. Aap raaye dete hain, ya dobara kholte hain.'].map((t) => <li key={t}>{t}</li>)}</ol>
        </section>
        <section className="w-jobs" id="suhulat">
          <h2>Ghar ki bijli ka poora hisaab</h2>
          <dl>{JOBS.map(([Icon, title, text]) => <div key={title}><dt><Icon size={24} aria-hidden />{title}</dt><dd>{text}</dd></div>)}</dl>
        </section>
        <section className="w-roles">
          <h2>Teen log, teen alag dashboard</h2>
          <ul>{ROLES.map(([Icon, title, text]) => <li key={title}><Icon size={30} aria-hidden /><h3>{title}</h3><p>{text}</p></li>)}</ul>
          <a className="btn" href="#login"><ArrowDown size={19} aria-hidden className="up" />Login ya naya account</a>
        </section>
      </main>
      <footer className="w-foot"><p><b>Khatra ho to app ka intezar na karein.</b> Bijli company 118, emergency 1122.</p><p>Bijli Buddy kisi bijli company ki sarkari app nahi.</p></footer>
    </div>
  );
}
