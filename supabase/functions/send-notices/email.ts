// Notice ki email ka mazmoon. Users ka likha hua sab kuch esc() se guzarta hai.
// deno-lint-ignore-file no-explicit-any
const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const rs = (n: number) => `Rs ${new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(n)}`;
const day = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: iso.length > 10 ? "Asia/Karachi" : "UTC" }).format(new Date(iso));
const month = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

export const noticeNo = (id: number) => `BB-${String(id).padStart(5, "0")}`;

export function buildEmail(n: any) {
  const r = n.recipient, s = n.sender;
  const oneLine = (v: string) => String(v ?? "").replace(/[\r\n]+/g, " ").trim();
  const contact = [s.phone, s.email, s.address].filter(Boolean);
  const facts = [
    ["Naam", r.name], ["Pata", [r.address, r.city].filter(Boolean).join(", ")], ["Reference number", r.reference_no],
    ["Meter number", r.meter_no], ["Bijli company", r.disco],
  ].filter(([, v]) => v);
  const cell = 'style="padding:9px 10px;border-bottom:1px solid #cbd6d8;text-align:left"';
  const cellR = 'style="padding:9px 10px;border-bottom:1px solid #cbd6d8;text-align:right;white-space:nowrap"';
  const footer = `Yeh notice ${s.name} ke admin ki taraf se hai. Yeh bijli company ka sarkari notice nahi. Agar aap bill jama kar chuke hain to app mein "Jama kar diya" likh dein.`;

  const html = `<!doctype html><html><body style="margin:0;background:#edf2f2;font-family:Arial,sans-serif;color:#10262f;font-size:16px;line-height:1.5">
<div style="max-width:620px;margin:0 auto;padding:20px 12px"><div style="background:#0a3d52;color:#fff;padding:18px 24px;font-size:22px;font-weight:bold">${esc(s.name)}</div>
<div style="background:#fff;padding:24px"><h1 style="font-size:22px;margin:0 0 4px">Baqi bill ka notice</h1>
<p style="margin:0 0 16px;color:#4d6069">Notice ${noticeNo(n.id)}, ${day(n.created_at)}</p>
<p>${esc(r.name || "Janab")}, aapke yeh bijli ke bills aakhri tareekh guzarne ke baad bhi jama nahi hue.</p>
<p style="font-size:20px"><b>${rs(n.total)}</b> ${day(n.pay_by)} tak jama kar dein.</p>
${n.message ? `<p style="border-left:5px solid #f5b700;padding:4px 14px;white-space:pre-line">${esc(n.message)}</p>` : ""}
<table style="border-collapse:collapse;width:100%;margin:18px 0"><tr><th ${cell}>Mahina</th><th ${cell}>Aakhri tareekh</th><th ${cellR}>Units</th><th ${cellR}>Raqam</th></tr>
${n.bills.map((b: any) => `<tr><td ${cell}>${month(b.bill_month)}</td><td ${cell}>${day(b.due_date)}</td><td ${cellR}>${esc(b.units)}</td><td ${cellR}>${rs(b.amount + b.late_surcharge)}</td></tr>`).join("")}
<tr><td colspan="3" ${cell}><b>Kul</b></td><td ${cellR}><b>${rs(n.total)}</b></td></tr></table>
${facts.map(([k, v]) => `<div><span style="color:#4d6069">${k}:</span> ${esc(v)}</div>`).join("")}
${contact.length ? `<p>Sawal ho to raabta karein: ${contact.map(esc).join(", ")}</p>` : ""}
<p style="font-size:14px;color:#4d6069;border-top:1px solid #cbd6d8;padding-top:14px">${esc(footer)}</p></div></div></body></html>`;

  const text = [
    `Baqi bill ka notice ${noticeNo(n.id)}`, "",
    `${rs(n.total)} ${day(n.pay_by)} tak jama kar dein.`, n.message, "",
    ...n.bills.map((b: any) => `${month(b.bill_month)}: ${rs(b.amount + b.late_surcharge)} (aakhri tareekh ${day(b.due_date)})`), "",
    ...facts.map(([k, v]) => `${k}: ${v}`), "", contact.length ? `Raabta: ${contact.join(", ")}` : "", footer,
  ].join("\n");
  return { fromName: oneLine(s.name), to: oneLine(r.email), subject: `Baqi bijli bill ka notice ${noticeNo(n.id)}: ${rs(n.total)}`, html, text };
}
