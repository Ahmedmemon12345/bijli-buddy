// Saara hisaab yahan hai: tareekhein, units, slab aur bill.
const DAY = 86400000;

export const toDay = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
export const fromDay = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (iso, n) => fromDay(toDay(iso) + n);
export const daysBetween = (a, b) => toDay(b) - toDay(a);

export function todayISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, d)).toISOString().slice(0, 10);
}

// Billing cycle: meter reading ki tareekh se agle mahine ki usi tareekh tak.
export function cycleFor(today, billingDay) {
  const thisMonth = `${today.slice(0, 8)}${String(billingDay).padStart(2, '0')}`;
  const start = today >= thisMonth ? thisMonth : addMonths(thisMonth, -1);
  const end = addMonths(start, 1);
  return { start, end, days: daysBetween(start, end) };
}

export const sortReadings = (readings) =>
  [...readings].sort((a, b) => a.reading_date.localeCompare(b.reading_date));

// Har reading ke saath pichli reading se units aur kul jama units.
export function withUnits(readings) {
  let cum = 0;
  return sortReadings(readings).map((r, i, all) => {
    const prev = all[i - 1];
    if (!prev) return { ...r, units: null, days: null, perDay: null, cum };
    const days = daysBetween(prev.reading_date, r.reading_date);
    const units = r.is_new_meter ? null : r.reading - prev.reading;
    cum += units ?? 0;
    return { ...r, units, days, perDay: units === null ? null : units / days, cum };
  });
}

// Kisi bhi din tak jama units (do readings ke darmiyan seedha andaza).
function cumAt(rows, iso) {
  const i = rows.findIndex((r) => r.reading_date >= iso);
  if (i === -1) return rows.at(-1).cum;
  if (i === 0 || rows[i].reading_date === iso) return rows[i].cum;
  const a = rows[i - 1];
  const b = rows[i];
  const part = daysBetween(a.reading_date, iso) / daysBetween(a.reading_date, b.reading_date);
  return a.cum + (b.cum - a.cum) * part;
}

// Is cycle ke units aur mahine ke aakhir ka andaza.
export function forecast(readings, today, billingDay) {
  const cycle = cycleFor(today, billingDay);
  const rows = withUnits(readings).filter((r) => r.reading_date <= today);
  const base = { cycle, used: null, projected: null, perDay: null, stale: false };
  if (rows.length < 2) return base;

  const first = rows[0].reading_date;
  const last = rows.at(-1).reading_date;
  const covered = first > cycle.start ? first : cycle.start;

  if (last > covered) {
    const used = rows.at(-1).cum - cumAt(rows, covered);
    const perDay = used / daysBetween(covered, last);
    // Cycle ke jin dinon ki reading nahi, wahan rozana ka ausat lagta hai.
    const missing = cycle.days - daysBetween(covered, last);
    return { ...base, used, perDay, projected: Math.round(used + perDay * missing) };
  }

  // Is cycle mein abhi reading nahi: pichle 30 din ka ausat istemal karo.
  const from = addDays(last, -30) > first ? addDays(last, -30) : first;
  const perDay = (rows.at(-1).cum - cumAt(rows, from)) / daysBetween(from, last);
  return { ...base, perDay, projected: Math.round(perDay * cycle.days), stale: true };
}

const byMax = (a, b) => (a.max_units ?? Infinity) - (b.max_units ?? Infinity);
export const slabsOf = (slabs, category) =>
  slabs.filter((s) => s.category === category).sort(byMax);
const findSlab = (list, units) => list.find((s) => units <= (s.max_units ?? Infinity));

// Protected ghar 200 units se upar jaye to poora bill unprotected rate par banta hai.
export function calcBill(rawUnits, settings, slabs) {
  const units = Math.max(0, Math.round(rawUnits));
  const prot = slabsOf(slabs, 'protected');
  const isProtected = settings.is_protected && !!findSlab(prot, units);
  const list = isProtected ? prot : slabsOf(slabs, 'unprotected');
  const slab = findSlab(list, units);

  let energy = 0;
  if (isProtected) {
    // Protected: har slab ke units apne rate par.
    let from = 0;
    for (const s of list) {
      const n = Math.min(units, s.max_units) - from;
      if (n <= 0) break;
      energy += n * s.rate;
      from = s.max_units;
    }
  } else {
    // Unprotected: saare units aakhri slab ke rate par.
    energy = units * slab.rate;
  }

  const fixed = slab.fixed_per_kw * settings.sanctioned_load_kw;
  const fca = units * settings.fca_per_unit;
  const qta = units * settings.qta_per_unit;
  const surcharge = units * settings.surcharge_per_unit;
  const duty = (energy * settings.duty_pct) / 100;
  const subtotal = energy + fixed + fca + qta + surcharge + duty;
  const gst = (subtotal * settings.gst_pct) / 100;
  const other = settings.other_charges;
  return {
    units, isProtected, slab, energy, fixed, fca, qta, surcharge, duty, gst, other,
    total: subtotal + gst + other,
  };
}

// Agle slab tak kitne units bache hain aur pehla unit kitna mehnga parega.
export function nextSlab(units, settings, slabs) {
  const now = calcBill(units, settings, slabs);
  const limit = now.slab.max_units;
  if (limit === null) return null;
  const jump =
    calcBill(limit + 1, settings, slabs).total - calcBill(limit, settings, slabs).total;
  return { limit, left: limit - now.units, jump };
}

// Ek zyada unit ka kharcha, isi slab ke andar.
export function unitCost(units, settings, slabs) {
  const { slab } = calcBill(units, settings, slabs);
  const s = settings;
  return (
    (slab.rate * (1 + s.duty_pct / 100) + s.fca_per_unit + s.qta_per_unit + s.surcharge_per_unit) *
    (1 + s.gst_pct / 100)
  );
}

// Bill ki haalat: clear (admin ne tasdeeq ki), verify (user ne jama likha), late, ya due.
export const dueOf = (b) => b.due_date ?? addDays(addMonths(b.bill_month, 1), -1);
export function billState(b, today) {
  if (b.cleared_at) return 'clear';
  if (b.paid_on) return 'verify';
  return dueOf(b) < today ? 'late' : 'due';
}
// Aakhri tareekh ke baad surcharge bhi lagta hai.
export const payable = (b, today) =>
  b.amount + ((b.paid_on ?? today) > dueOf(b) ? b.late_surcharge : 0);
// Database mein bhi yahi qaida hai: baqi bill sirf pehle 24 ghante hataya ja sakta hai.
export const canDeleteBill = (b) => Boolean(b.cleared_at) || Date.now() - Date.parse(b.created_at) < DAY;

export const applianceUnits = (a) =>
  (a.watts * a.quantity * a.hours_per_day * a.days_per_month) / 1000;

// Nayi reading apni pehli aur agli reading ke darmiyan honi chahiye.
export function readingProblem(entry, readings, today) {
  if (entry.reading_date > today) return 'Aane wali tareekh ki reading nahi daal sakte.';
  const others = sortReadings(readings).filter((r) => r.id !== entry.id);
  if (others.some((r) => r.reading_date === entry.reading_date))
    return 'Is tareekh ki reading pehle se maujood hai. Usay edit karein.';
  const prev = others.filter((r) => r.reading_date < entry.reading_date).at(-1);
  const next = others.find((r) => r.reading_date > entry.reading_date);
  if (prev && !entry.is_new_meter && entry.reading < prev.reading)
    return `Reading pichli reading (${prev.reading}) se kam hai. Meter badla hai to neeche nishan lagayein.`;
  if (next && !next.is_new_meter && entry.reading > next.reading)
    return `Reading agli reading (${next.reading}, ${next.reading_date}) se zyada hai.`;
  return null;
}
