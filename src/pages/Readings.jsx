import { useState } from 'react';
import { Gauge, Plus } from 'lucide-react';
import { withUnits } from '../lib/calc.js';
import { fmtDate, num1 } from '../lib/format.js';
import { useData } from '../lib/data.jsx';
import { Dialog, Empty, RowActions, Table, useMore } from '../components/ui.jsx';
import ReadingForm from '../components/ReadingForm.jsx';

export default function Readings() {
  const { readings, remove } = useData();
  const [open, setOpen] = useState(null);
  const rows = withUnits(readings).reverse();
  const [shown, more] = useMore(rows);
  const raw = (id) => readings.find((r) => r.id === id);
  return (
    <>
      <div className="head"><h1>Meter readings</h1><button className="btn" onClick={() => setOpen({})}><Plus size={19} aria-hidden />Reading likhein</button></div>
      {rows.length === 0 ? <Empty icon={Gauge}>Meter par jo hindse nazar aate hain wohi likhein. Do readings ke baad units ka hisaab shuru ho jata hai.</Empty> : (
        <><Table compact>
          <thead><tr><th>Tareekh</th><th className="n">Reading</th><th className="n">Units</th><th className="n">Rozana</th><th>Note</th><th /></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id}>
              <td>{fmtDate(r.reading_date)}</td><td className="n">{num1(r.reading)}</td>
              <td className="n">{r.units === null ? '–' : num1(r.units)}</td>
              <td className="n">{r.perDay === null ? '–' : num1(r.perDay)}</td>
              <td>{r.is_new_meter && <b>Naya meter. </b>}{r.note}</td>
              <td><RowActions name={`${fmtDate(r.reading_date)} ki reading`} onEdit={() => setOpen(raw(r.id))} onDelete={() => remove('readings', r.id)} /></td>
            </tr>))}
          </tbody>
        </Table>{more}</>
      )}
      {open && (
        <Dialog title={open.id ? 'Reading edit karein' : 'Reading likhein'} onClose={() => setOpen(null)}>
          <ReadingForm entry={open.id ? open : undefined} onDone={() => setOpen(null)} />
        </Dialog>
      )}
    </>
  );
}
