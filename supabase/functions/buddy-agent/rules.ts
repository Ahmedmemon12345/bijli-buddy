// Agent ke pakke jawab. Gemini key na ho, had poori ho ya khatra ho, to yahi chalte hain.
// Yeh sirf user ke apne data se jawab dete hain; jo na samjhein woh admin ke liye rakh dete hain.
export type Slot = { days: number[]; start_time: string; end_time: string };
export type Complaint = { id: number; kind: string; status: string; assigned_name: string; assigned_phone: string; eta: string | null };
export type Bill = { bill_month: string; amount: number; late_surcharge: number; due_date: string | null; paid_on: string | null };
export type Facts = {
  name: string; area: { name: string; live_status: string; live_note: string; live_eta: string | null } | null;
  outages: Slot[]; complaints: Complaint[]; bills: Bill[]; team: { name: string; active: boolean }[]; phone: string; feeder?: string; needs_feeder?: boolean;
};
export type Reply = { body: string; action: string; needs_admin: boolean };

const DAYS = ["Itwar", "Peer", "Mangal", "Budh", "Jumerat", "Juma", "Hafta"];
const local = (d: Date) => new Date(d.getTime() + 5 * 36e5); // Pakistan ka waqt, UTC methods se parha jata hai
const clock = (min: number) => { const m = ((min % 1440) + 1440) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-PK")}`;
const at = (iso: string) => { const d = local(new Date(iso)); return `${DAYS[d.getUTCDay()]} ${clock(d.getUTCHours() * 60 + d.getUTCMinutes())}`; };

// Abhi ya agli bandish.
export function nextOutage(slots: Slot[], now: Date) {
  const p = local(now), day = p.getUTCDay(), t = p.getUTCHours() * 60 + p.getUTCMinutes();
  const list = [];
  for (let i = -1; i <= 7; i++) for (const s of slots) {
    if (!s.days.includes((day + i + 7) % 7)) continue;
    const start = i * 1440 + mins(s.start_time);
    let end = i * 1440 + mins(s.end_time);
    if (end <= start) end += 1440;
    if (end > t) list.push({ start, end, now: start <= t, label: `${i === 0 ? "aaj" : i === 1 ? "kal" : DAYS[(day + i + 7) % 7]} ${clock(start)} se ${clock(end)} tak` });
  }
  return list.sort((a, b) => a.start - b.start)[0] ?? null;
}

const STATUS: Record<string, string> = { new: "admin ke paas hai", assigned: "electrician ko bhej di gayi hai", accepted: "electrician ne qabool kar li hai", working: "par kaam chal raha hai" };
export const isDanger = (q: string) =>
  /\b(aag|fire|dhu?w?an|dhuaan|jhatk\w*|current lag\w*|shock|spark\w*|chingari\w*|jal (rah|gay|gai)\w*|jalne|zakhmi|blast|dhamaka)\b/.test(q) ||
  /\b(taar\w*|wire|khamba|khambe|pole)\b.*\b(gir\w*|toot\w*|latak\w*|neeche|paani)\b/.test(q) || /\b(gir\w*|toot\w*)\b.*\b(taar\w*|wire|khamba|pole)\b/.test(q);

export function answer(text: string, f: Facts, now = new Date()): Reply {
  const q = text.toLowerCase();
  const has = (re: RegExp) => re.test(q);
  const say = (body: string, action = "", needs_admin = false): Reply => ({ body, action, needs_admin });
  if (isDanger(q)) return say("Yeh khatre wali baat hai. Foran door hatein aur bachon ko bhi door rakhein. Kisi cheez ko haath na lagayein aur paani na dalein. Abhi 1122 (emergency) aur 118 (bijli company) par call karein. Mehfooz jagah pohanch kar neeche se shikayat bhej dein.", "shikayat:Taar ya khamba", true);

  const open = f.complaints.filter((c) => STATUS[c.status]);
  if (has(/\b(admin|insaan|kisi se baat|manager|malik)\b/)) return say(`Admin abhi maujood nahi. Aapka paigham un ke liye rakh diya hai, aate hi jawab denge.${f.phone ? ` Zaroori ho to ${f.phone} par call karein.` : ""}`, "", true);
  if (has(/\b(shikayat|complain\w*|status|kab (tak )?(aaye|aye|theek|hal)\w*|electrician|banda|bande|lineman|mistri)\b/) && !has(/\b(nayi|new|likhni|karni|darj)\b/)) {
    if (open.length) return say(open.slice(0, 3).map((c) => `Aapki "${c.kind}" wali shikayat ${STATUS[c.status]}.${c.assigned_name ? ` Electrician: ${c.assigned_name}${c.assigned_phone ? `, ${c.assigned_phone}` : ""}.` : ""}${c.eta ? ` Andaza: ${at(c.eta)}.` : ""}`).join(" "), "link:/shikayat");
    const men = f.team.filter((t) => t.active).map((t) => t.name);
    return say(`Aapki koi shikayat khuli nahi.${men.length ? ` Aapke area mein duty par: ${men.join(", ")}.` : ""} Masla ho to neeche se shikayat bhejein, main usay area ke bande ko bhej dunga.`, "shikayat:Bijli nahi aa rahi");
  }
  if (has(/\b(bill|raqam|jama|paisa|paise|udhar|baqi|due)\b/)) {
    if (has(/\b(zyada|ziada|ghalat|galat|wrong)\b/)) return say("Pehle bill ki \"present reading\" ko meter ki reading se milayein. Bill mein zyada ho to meter ki photo lein aur \"Meter kharab\" ki shikayat bhejein. Barabar ho to Bachat page par dekhein kaunsi machine sab se zyada kharcha karti hai.", "link:/madad?masla=4");
    const due = f.bills.filter((b) => !b.paid_on);
    if (!due.length) return say("Aapka koi bill baqi nahi.", "link:/bills");
    const today = local(now).toISOString().slice(0, 10);
    const total = due.reduce((s, b) => s + b.amount + (b.due_date && b.due_date < today ? b.late_surcharge : 0), 0);
    return say(`Aapke ${due.length} bill baqi hain, kul ${rs(total)}.${due[0].due_date ? ` Sab se purane ki aakhri tareekh ${due[0].due_date.split("-").reverse().join("-")} hai.` : ""} Jama kar ke Bills page par "Jama kar diya" dabayein.`, "link:/bills");
  }
  if (has(/\b(voltage|volt|tez|kam aa|dim|halki)\b/)) return say("Fridge, AC aur motor abhi band kar dein taake kharab na hon. Padosiyon ke haan bhi aisa ho to area ka masla hai, warna aapke connection ka. Neeche se shikayat bhej dein.", "shikayat:Voltage kam ya zyada");
  if (has(/\bmeter\b/)) return say("Meter ki photo lein aur us ki seal ko haath na lagayein. Phir neeche se shikayat bhej dein.", "shikayat:Meter kharab");
  if (has(/\b(breaker|mcb|trip|fuse)\b/)) return say("Sab machines band kar ke breaker ek dafa oopar karein. Phir gire to bar bar na uthayein, wiring mein kharabi ho sakti hai. Guide mein poora tareeqa hai.", "link:/madad?masla=2");
  if (has(/\b(load ?-?shedding|schedule|bijli|light|lite|batti|power|andhera)\b/)) {
    if (!f.area) return say("Pehle Load-shedding page par apna area chunein, phir main aapko waqt aur area ka haal bata sakunga.", "link:/load-shedding");
    const n = nextOutage(f.outages, now);
    if (f.area.live_status !== "normal") return say(`${f.area.name} mein ${f.area.live_status === "outage" ? "bijli band hai" : "marammat ka kaam jari hai"}.${f.area.live_note ? ` ${f.area.live_note}.` : ""}${f.area.live_eta ? ` Theek hone ka andaza ${at(f.area.live_eta)}.` : ""}`, "link:/load-shedding");
    if (n?.now) return say(`Schedule ke mutabiq abhi load-shedding hai, ${clock(n.end)} tak. Us ke baad bhi bijli na aaye to shikayat bhej dein.`, "shikayat:Bijli nahi aa rahi");
    const pick = f.needs_feeder ? " Sahi waqt ke liye Load-shedding page par apna feeder chunein, naam bill par likha hota hai." : "";
    const when = n ? ` Agli bandish ${n.label}.` : pick;
    if (has(/\b(nahi|nai|band|gayi|gai|chali|off|andhera|gone)\b/)) return say(`${f.needs_feeder ? `${f.area.name} mein koi kharabi darj nahi.` : `Schedule ke mutabiq is waqt ${f.area.name} mein bijli aani chahiye.`}${when} Pehle breaker dekh lein; theek ho to neeche se shikayat bhej dein.`, "shikayat:Bijli nahi aa rahi");
    return say(`${f.area.name} mein koi kharabi darj nahi.${when || " Schedule mein koi bandish nahi likhi."}`, "link:/load-shedding");
  }
  if (has(/\b(shukriya|thanks|thank|jazak\w*|theek hai|ok|okay)\b/)) return say("Khushi hui. Kuch aur poochna ho to likh dein.");
  if (has(/\b(salam|salaam|assalam\w*|hello|hi|aoa)\b/)) return say(`Walaikum assalam${f.name ? `, ${f.name}` : ""}. Main Buddy agent hoon, khudkaar jawab deta hoon. Bijli, shikayat, load-shedding ya bill ke baare mein poochein.`);
  if (has(/\b(shikayat|complain\w*)\b/)) return say("Neeche se shikayat likhein, main usay aapke area ke bande ko bhej dunga.", "shikayat:Bijli nahi aa rahi");
  return say("Yeh baat main theek se nahi samjha. Aapka paigham admin ke liye rakh diya hai, woh aate hi jawab denge. Bijli ka masla ho to guide se bhi madad mil sakti hai.", "link:/madad", true);
}
