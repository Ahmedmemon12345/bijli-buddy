import { useState } from 'react';
import { Camera, FileCheck2 } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { num, rs } from '../lib/format.js';
import { Form } from './ui.jsx';

// Photo ko chota kar ke bhejte hain: tez bhi, aur internet bhi kam.
async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => { throw { plain: true, message: 'Yeh photo nahi khul saki. JPG ya PNG chunein.' }; });
  const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') && !Number.isNaN(Date.parse(v)) ? v : undefined);
const amount = (v) => (Number.isFinite(v) && v >= 0 ? v : undefined);
// Gemini ka jawab form mein jane se pehle janchte hain; jo theek na ho woh khali rehta hai.
export function toEntry(b) {
  const prev = amount(b.prev_reading);
  const curr = amount(b.curr_reading);
  const order = prev === undefined || curr === undefined || curr >= prev;
  return {
    bill_month: /^\d{4}-(0[1-9]|1[0-2])$/.test(b.bill_month ?? '') ? `${b.bill_month}-01` : undefined,
    bill_no: String(b.bill_no ?? '').slice(0, 40), prev_reading: order ? prev : undefined, curr_reading: order ? curr : undefined,
    units: amount(b.units) === undefined ? undefined : Math.round(b.units), amount: amount(b.amount), late_surcharge: amount(b.late_surcharge),
    issue_date: date(b.issue_date), due_date: date(b.due_date),
  };
}

export default function ScanBill({ onUse }) {
  const [file, setFile] = useState(null);
  const [bill, setBill] = useState(null);
  async function onSave() {
    const image = await shrink(file);
    const { data, error } = await supabase.functions.invoke('read-bill', { body: { image, mime: 'image/jpeg' } });
    if (error) throw { plain: true, message: 'Server jawab nahi de raha. Thori der baad karein.' };
    if (data.problem) throw { plain: true, message: data.problem };
    setBill(data.bill);
  }
  if (bill)
    return (
      <>
        <p className="lead">{bill.summary}</p>
        <table className="breakdown explain"><tbody>{bill.lines.map((l, i) => <tr key={i}><th scope="row"><b>{l.name}</b><small className="note">{l.meaning}</small></th><td>{Number.isFinite(l.amount) ? rs(l.amount) : '–'}</td></tr>)}</tbody></table>
        <p className="fine">Yeh Gemini ne photo se parha hai aur ghalti ho sakti hai. {Number.isFinite(bill.units) && `${num(bill.units)} units, `}raqam aur tareekh apne bill se zaroor mila lein.</p>
        <button className="btn" onClick={() => onUse(toEntry(bill))}><FileCheck2 size={19} aria-hidden />Bill form mein bharein</button>
      </>
    );
  return (
    <Form onSave={onSave} submit="Bill parh kar samjhayein" icon={Camera}>
      <p className="lead">Bill ki saaf photo dein. Gemini usay parh kar aasan zubaan mein samjhayega, aur form bhi bhar dega.</p>
      <div className="field"><label><span>Bill ki photo</span><input type="file" accept="image/*" required onChange={(e) => setFile(e.target.files[0])} /></label></div>
      <p className="fine">Photo samajhne ke liye Google Gemini ko bheji jati hai. Us par aapka naam aur pata bhi hota hai; chahein to pehle dhaanp dein. Bijli Buddy photo save nahi karta.</p>
    </Form>
  );
}
