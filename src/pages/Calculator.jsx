import { useState } from 'react';
import { calcBill, nextSlab } from '../lib/calc.js';
import { rs } from '../lib/format.js';
import { useData } from '../lib/data.jsx';
import { Breakdown, Field } from '../components/ui.jsx';
import SlabStairs from '../components/SlabStairs.jsx';

export default function Calculator() {
  const { settings, slabs } = useData();
  const [text, setText] = useState('300');
  const units = Math.min(99999, Math.max(0, Math.round(Number(text) || 0)));
  const bill = calcBill(units, settings, slabs);
  const next = nextSlab(units, settings, slabs);
  return (
    <>
      <h1>Bill calculator</h1>
      <div className="cols">
        <section className="panel">
          <Field label="Mahine ke units" type="number" min="0" max="99999" step="1" value={text} onChange={(e) => setText(e.target.value)} />
          <input className="slider" type="range" min="0" max="1000" step="5" value={Math.min(units, 1000)} onChange={(e) => setText(e.target.value)} aria-label="Units ka slider" />
          <div className="chips">{[100, 200, 300, 500, 700].map((u) => <button key={u} type="button" className="chip" aria-pressed={units === u} onClick={() => setText(String(u))}>{u}</button>)}</div>
          <SlabStairs used={null} projected={units} settings={settings} slabs={slabs} />
          {next && <p className="lead">{next.limit} units ki had paar karte hi bill {rs(next.jump)} barh jata hai. Abhi {next.left} units ki gunjaish hai.</p>}
        </section>
        <section className="panel">
          <h2>{bill.isProtected ? 'Protected' : 'Unprotected'} bill</h2>
          <Breakdown bill={bill} />
          <p className="fine">Yeh andaza hai. Rates aur tax Settings mein badle ja sakte hain; asal bill mein FCA har mahine badalta hai.</p>
        </section>
      </div>
    </>
  );
}
