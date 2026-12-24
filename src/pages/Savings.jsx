import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PiggyBank, Plug, ShoppingCart } from 'lucide-react';
import { useData } from '../lib/data.jsx';
import { num, rs } from '../lib/format.js';
import { applianceBill, billAfter, savingTips, slabDrop } from '../lib/savings.js';
import { applianceIcon } from '../components/applianceIcon.js';
import { Empty } from '../components/ui.jsx';

export default function Savings() {
  const { appliances, settings, slabs } = useData();
  const tips = useMemo(() => savingTips(appliances, settings, slabs), [appliances, settings, slabs]);
  const [off, setOff] = useState(null); // null = abhi user ne kuch nahi badla: muft wale chune hue
  const chosen = (t) => (off ? !off.has(t.id) : !t.buy);
  const picks = tips.filter(chosen);
  const now = applianceBill(appliances, settings, slabs);
  const after = billAfter(appliances, picks, settings, slabs);
  const drop = slabDrop(now.units, settings, slabs);
  function toggle(t) {
    const next = off ? new Set(off) : new Set(tips.filter((x) => x.buy).map((x) => x.id));
    if (next.has(t.id)) next.delete(t.id); else next.add(t.id);
    setOff(next);
  }
  if (!appliances.length)
    return <><h1>Bachat</h1><Empty icon={PiggyBank} action={<Link className="btn" to="/appliances"><Plug size={19} aria-hidden />Appliances likhein</Link>}>Pehle ghar ki machines likhein. Phir yahan nazar aayega ke kaunsi tabdeeli sab se zyada paisa bachati hai.</Empty></>;
  return (
    <>
      <h1>Bachat</h1>
      <section className="plate saving">
        <div><h2>Har mahine bachat</h2><b>{rs(now.total - after.total)}</b><p>Saal mein lagbhag {rs((now.total - after.total) * 12)}</p></div>
        <dl><div><dt>Abhi ka bill</dt><dd>{rs(now.total)}</dd></div><div><dt>Tabdeeli ke baad</dt><dd>{rs(after.total)}</dd></div><div><dt>Units</dt><dd>{num(now.units)} se {num(after.units)}</dd></div></dl>
      </section>
      {drop && drop.cut <= 60 && drop.saving > 0 && (
        <p className="notice-call"><PiggyBank size={24} aria-hidden /><span>Mahine ke sirf {num(drop.cut)} units kam karein to {num(drop.target)} units wale slab mein aa jayenge aur {rs(drop.saving)} bachenge.</span></p>
      )}
      <section className="panel">
        <h2>Sab se zyada bachat pehle</h2>
        {tips.length === 0 ? <p>Aapki machines ke hisaab se koi bari bachat nahi mili. Watt aur ghante sahi likhe hon to dobara dekhein.</p> : (
          <ol className="tips">{tips.map((t) => {
            const Icon = applianceIcon(t.name);
            return (
              <li key={t.id}><label>
                <input type="checkbox" checked={chosen(t)} onChange={() => toggle(t)} />
                <Icon size={26} aria-hidden />
                <span><b>{t.title}</b><small className="note">{t.how}{t.buy && <span className="buy"><ShoppingCart size={14} aria-hidden />Khareedna parega</span>}</small></span>
                <strong>{rs(t.saving)}<small>har mahine</small></strong>
              </label></li>);
          })}</ol>
        )}
        <p className="fine">Nishan lagayein ya hatayein, oopar naya bill foran badal jata hai. Yeh andaza aapke likhe hue watt aur ghanton se hai; nayi cheez ki qeemat is mein shamil nahi.</p>
      </section>
    </>
  );
}
