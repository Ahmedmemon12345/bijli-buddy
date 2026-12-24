import { calcBill, slabsOf } from '../lib/calc.js';
import { num } from '../lib/format.js';

// Slab ki seerhi: har qadam ki oonchai us slab ka per unit rate hai.
export default function SlabStairs({ used, projected, settings, slabs }) {
  const { isProtected } = calcBill(projected, settings, slabs);
  const unprotected = slabsOf(slabs, 'unprotected');
  const list = isProtected
    ? [...slabsOf(slabs, 'protected'), ...unprotected.filter((s) => (s.max_units ?? Infinity) > 200)]
    : unprotected;
  const top = Math.max(...list.map((s) => s.rate));
  const steps = list.map((s, i) => ({ ...s, min: list[i - 1]?.max_units ?? 0 }));
  const inStep = (s, u) => (u > s.min || (u === 0 && s.min === 0)) && u <= (s.max_units ?? Infinity);
  const pos = (s, u) => `${Math.min(96, ((u - s.min) / ((s.max_units ?? s.min + 300) - s.min)) * 100)}%`;

  return (
    <div>
      <ol className="stairs">
        {steps.map((s) => {
          const target = inStep(s, projected);
          const state = target ? 'target' : projected > s.min ? 'passed' : '';
          return (
            <li key={s.id ?? `${s.category}${s.max_units}`} className={state}
              title={`${s.max_units ? `${s.min + 1} se ${s.max_units}` : `${s.min} se upar`} units: Rs ${s.rate} per unit`}>
              <b>{s.rate}</b>
              <div className="step" style={{ height: `${(s.rate / top) * 130}px` }}>
                {used !== null && inStep(s, used) && <u className="now" style={{ left: pos(s, used) }} />}
                {target && <u className="end" style={{ left: pos(s, projected) }} />}
              </div>
              <span>{s.max_units ? `${s.max_units}` : `${s.min}+`}</span>
            </li>
          );
        })}
      </ol>
      <p className="legend">
        {used !== null && <span><i className="now" />Ab tak: {num(used)} units</span>}
        <span><i className="end" />Andaza: {num(projected)} units</span>
        <span>Oopar rate (Rs per unit), neeche slab ki aakhri had (units)</span>
      </p>
    </div>
  );
}
