// Load-shedding ka hisaab: agli bandish, hafte ka naqsha, admin ka import, calendar file.
export const DAYS = ['Itwar', 'Peer', 'Mangal', 'Budh', 'Jumerat', 'Juma', 'Hafta'];
const MIN = 60000;
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export function fmtTime(t) {
  const m = typeof t === 'string' ? toMin(t) : t.getHours() * 60 + t.getMinutes();
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export const daysLabel = (days) =>
  days.length === 7 ? 'Rozana' : [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAYS[d]).join(', ');
export const minutesOf = (o) => (toMin(o.end_time) - toMin(o.start_time) + 1440) % 1440;
export const span = (ms) => {
  const m = Math.max(1, Math.round(ms / MIN));
  const h = Math.floor(m / 60);
  return [h && `${h} ghante`, m % 60 && `${m % 60} minute`].filter(Boolean).join(' ');
};

// Aane wali bandishein, waqt ke hisaab se. Jo aapas mein milti hon woh ek ho jati hain.
export function upcoming(outages, now, ahead = 7) {
  const list = [];
  for (let i = -1; i <= ahead; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    for (const o of outages) {
      if (!o.days.includes(day.getDay())) continue;
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, toMin(o.start_time));
      const end = new Date(start.getTime() + minutesOf(o) * MIN);
      if (end > now) list.push({ start, end });
    }
  }
  list.sort((a, b) => a.start - b.start);
  return list.reduce((out, x) => {
    const last = out.at(-1);
    if (last && x.start <= last.end) last.end = new Date(Math.max(last.end, x.end));
    else out.push({ ...x });
    return out;
  }, []);
}

// Hafte ka naqsha: har din ke hisse (minute mein). Raat 12 ke paar wali bandish do dinon mein bant jati hai.
export function weekParts(outages) {
  const week = DAYS.map(() => []);
  for (const o of outages)
    for (const d of o.days) {
      const from = toMin(o.start_time);
      const to = from + minutesOf(o);
      week[d].push([from, Math.min(to, 1440)]);
      if (to > 1440) week[(d + 1) % 7].push([0, to - 1440]);
    }
  return week.map((parts) => parts.sort((a, b) => a[0] - b[0]).reduce((out, [a, b]) => {
    const last = out.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
    return out;
  }, []));
}

const NAMES = [
  ['itwar', 'sun', 'sunday', 'sunnday'], ['peer', 'pir', 'mon', 'monday'], ['mangal', 'tue', 'tues', 'tuesday'], ['budh', 'wed', 'wednesday'],
  ['jumerat', 'thu', 'thurs', 'thursday'], ['juma', 'jumma', 'fri', 'friday'], ['hafta', 'sat', 'saturday'],
];
function parseDays(s) {
  const words = s.toLowerCase().split(/[\s/+;]+/).filter(Boolean);
  if (words.length === 1 && ['rozana', 'roz', 'daily'].includes(words[0])) return [0, 1, 2, 3, 4, 5, 6];
  const days = words.map((w) => NAMES.findIndex((n) => n.includes(w)));
  return days.length && !days.includes(-1) ? [...new Set(days)].sort() : null;
}
function parseTime(s) {
  const m = s.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (m[3]) { if (h < 1 || h > 12) return null; h = (h % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0); }
  if (h === 24 && min === 0) h = 0;
  return h > 23 || min > 59 ? null : `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
// Har line: Area, Shehar, Din, Shuru, Khatam, aur marzi se Feeder
export function parseSchedule(text) {
  const rows = [];
  const errors = [];
  text.replace(/^\ufeff/, '').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = line.split(/\t|,/).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (i === 0 && /^area$/i.test(cells[0])) return;
    const [area, city, d, s, e, feeder = ''] = cells;
    const days = d && parseDays(d);
    const start = s && parseTime(s);
    const end = e && parseTime(e);
    const bad = cells.length < 5 || cells.length > 6 ? '5 ya 6 khane hone chahiyein' : !area ? 'area ka naam nahi' : !days ? `din samajh nahi aaya (${d})`
      : !start || !end ? 'waqt samajh nahi aaya' : start === end ? 'shuru aur khatam ek hi waqt hai' : null;
    if (bad) errors.push(`Line ${i + 1}: ${bad}`);
    else rows.push({ area: area.slice(0, 80), city: city.slice(0, 60), days, start, end, feeder: feeder.slice(0, 80) });
  });
  return { rows, errors };
}

// Phone ya Google Calendar ke liye file, har hafte dohrane aur alarm ke saath.
const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export function toCalendar(outages, remind, now) {
  const p = (n) => String(n).padStart(2, '0');
  const stamp = (d) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const events = outages.map((o) => {
    let day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    while (!o.days.includes(day.getDay())) day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, toMin(o.start_time));
    const end = new Date(start.getTime() + minutesOf(o) * MIN);
    return ['BEGIN:VEVENT', `UID:bijli-buddy-${o.id}`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${o.days.map((d) => BY[d]).join(',')}`, 'SUMMARY:Load-shedding', 'BEGIN:VALARM', 'ACTION:DISPLAY',
      'DESCRIPTION:Load-shedding hone wali hai', `TRIGGER:-PT${remind || 15}M`, 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bijli Buddy//UR', ...events.flat(), 'END:VCALENDAR', ''].join('\r\n');
}
