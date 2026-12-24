import { Printer, Zap } from 'lucide-react';
import { fmtDate, fmtMonth, num, noticeNo, rs } from '../lib/format.js';

// Kaghaz jaisi report: screen par bhi, print aur PDF mein bhi.
export default function NoticeReport({ notice: n }) {
  const { recipient: r, sender: s } = n;
  const facts = [
    ['Naam', r.name], ['Pata', [r.address, r.city].filter(Boolean).join(', ')], ['Phone', r.phone], ['Email', r.email],
    ['Reference number', r.reference_no], ['Meter number', r.meter_no], ['Bijli company', r.disco],
  ].filter(([, v]) => v);
  const contact = [s.phone, s.email, s.address].filter(Boolean).join(', ');
  return (
    <>
      <p className="no-print"><button className="btn" onClick={() => window.print()}><Printer size={19} aria-hidden />Print ya PDF banayein</button></p>
      <article className="paper">
        <header><strong><Zap size={24} fill="currentColor" aria-hidden />{s.name}</strong><span>Notice {noticeNo(n.id)}<br />{fmtDate(n.created_at)}</span></header>
        <h1>Baqi bill ka notice</h1>
        <p>{r.name || 'Janab'}, aapke yeh bijli ke bills aakhri tareekh guzarne ke baad bhi jama nahi hue.</p>
        <p className="demand"><b>{rs(n.total)}</b> {fmtDate(n.pay_by)} tak jama kar dein.</p>
        {n.message && <blockquote>{n.message}</blockquote>}
        <table>
          <thead><tr><th>Mahina</th><th>Aakhri tareekh</th><th className="n">Units</th><th className="n">Bill</th><th className="n">Surcharge</th><th className="n">Kul</th></tr></thead>
          <tbody>{n.bills.map((b) => (
            <tr key={b.id}><td>{fmtMonth(b.bill_month)}</td><td>{fmtDate(b.due_date)}</td><td className="n">{num(b.units)}</td>
              <td className="n">{rs(b.amount)}</td><td className="n">{rs(b.late_surcharge)}</td><td className="n">{rs(b.amount + b.late_surcharge)}</td></tr>))}</tbody>
          <tfoot><tr><th colSpan={5}>Kul baqi raqam</th><td className="n">{rs(n.total)}</td></tr></tfoot>
        </table>
        <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {contact && <p>Sawal ho to raabta karein: {contact}</p>}
        <footer>Yeh notice {s.name} ke admin ki taraf se hai. Yeh bijli company ka sarkari notice nahi. Agar aap bill jama kar chuke hain to app mein Bills par &quot;Jama kar diya&quot; likh dein.</footer>
      </article>
    </>
  );
}
