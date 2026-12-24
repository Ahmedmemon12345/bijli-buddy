const n0 = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const n1 = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const month = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export const rs = (n) => `Rs ${n0.format(n)}`;
export const num = (n) => n0.format(n);
export const num1 = (n) => n1.format(n);
// Sirf tareekh (2026-12-25) waisi hi rehti hai; waqt wali cheezein Pakistan ke din mein.
const pkDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' });
export const fmtDate = (iso) => (iso.length > 10 ? pkDate : date).format(new Date(iso));
export const fmtMonth = (iso) => month.format(new Date(iso));

const MESSAGES = [
  [/invalid login credentials/i, 'Email ya password ghalat hai.'],
  [/email not confirmed/i, 'Pehle apni email mein aaya hua confirmation link kholein.'],
  [/already registered/i, 'Is email ka account pehle se hai. Login karein.'],
  [/password should be|weak.?password/i, 'Password kamzor hai. Kam az kam 8 huroof ka mushkil password rakhein.'],
  [/rate limit|security purposes/i, 'Bohat dafa koshish ho gayi. Thori der baad dobara karein.'],
  [/not authorized|error sending confirmation/i, 'Is email par confirmation nahi ja saki. Admin se kahein ke aapka account bana dein.'],
  [/different from the old password/i, 'Naya password purane se alag hona chahiye.'],
  [/duplicate key/i, 'Is mahine ya tareekh ka record pehle se maujood hai. Usay edit karein.'],
  [/failed to fetch|network/i, 'Internet ya server se raabta nahi hua. Connection dekh kar dobara karein.'],
];
export const noticeNo = (id) => `BB-${String(id).padStart(5, '0')}`;

export function downloadFile(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
// = + - @ se shuru hone wala matn Excel mein formula na ban jaye.
const cell = (v) => {
  const s = String(v ?? '');
  return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};
export const downloadCsv = (name, heads, rows) =>
  downloadFile(name, `\ufeff${[heads, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`, 'text/csv');

export const errText = (e) => {
  if (e?.plain || e?.code === 'P0001') return e.message; // hamare apne likhe hue paigham
  const raw = e?.message ?? String(e);
  return MESSAGES.find(([re]) => re.test(raw))?.[1] ?? `Kaam nahi hua: ${raw}`;
};
