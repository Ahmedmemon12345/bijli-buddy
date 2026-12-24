// Kaunsi tabdeeli sab se zyada paisa bachayegi? Har mashwara appliance ke apne hindson se nikalta hai,
// aur bachat poore bill ka farq hai, is liye slab badalne ka faida bhi is mein shamil hota hai.
import { applianceUnits, calcBill, slabsOf } from './calc.js';

export const totalUnits = (appliances) => appliances.reduce((s, a) => s + applianceUnits(a), 0);
export const applianceBill = (appliances, settings, slabs) => calcBill(totalUnits(appliances), settings, slabs);

const less = (n) => (a) => ({ hours_per_day: Math.max(0, a.hours_per_day - n) });
const watts = (w) => (a) => ({ watts: Math.min(a.watts, w) });
const RULES = [
  { is: /\bac\b/i, when: (a) => a.watts >= 1700, key: 'inverter', buy: true, title: (a) => `${a.name}: inverter AC lagayein`, how: (a) => `${a.watts} W ki jagah lagbhag 1400 W.`, change: watts(1400) },
  { is: /\bac\b/i, when: (a) => a.hours_per_day >= 2, key: 'less', title: (a) => `${a.name} rozana 1 ghanta kam chalayein`, how: () => 'Sone ke baad timer se band karein, pankha saath chalayein.', change: less(1) },
  { is: /pankh|fan/i, when: (a) => a.watts >= 50, key: 'dc', buy: true, title: (a) => `${a.name}: inverter (DC) pankhe lagayein`, how: (a) => `${a.watts} W ki jagah lagbhag 30 W, ${a.quantity} pankhe.`, change: watts(30) },
  { is: /bulb|light|batti|tube/i, when: (a) => a.watts >= 25, key: 'led', buy: true, title: (a) => `${a.name}: LED lagayein`, how: (a) => `${a.watts} W ki jagah 12 W.`, change: watts(12) },
  { is: /geyser|heater/i, when: (a) => a.hours_per_day > 0, key: 'half', title: (a) => `${a.name} aadha waqt chalayein`, how: () => 'Nahane se thori der pehle on karein, phir foran band.', change: (a) => ({ hours_per_day: a.hours_per_day / 2 }) },
  { is: /motor|pump/i, when: (a) => a.hours_per_day >= 1, key: 'tank', title: (a) => `${a.name} rozana aadha ghanta kam`, how: () => 'Tanki bharte hi band karein; float switch madad karta hai.', change: less(0.5) },
  { is: /istri|iron/i, when: (a) => a.days_per_month >= 10, key: 'batch', title: (a) => `${a.name}: kapre ikathay istri karein`, how: (a) => `${a.days_per_month} din ki jagah ${Math.ceil(a.days_per_month / 2)} din.`, change: (a) => ({ days_per_month: Math.ceil(a.days_per_month / 2) }) },
  { is: /^(?!.*(\bac\b|pankh|fan|geyser|heater|motor|pump|istri|iron|fridge|freezer|router|wifi)).*$/i, when: (a) => a.hours_per_day >= 3, key: 'less', title: (a) => `${a.name} rozana 1 ghanta kam chalayein`, how: () => 'Jab koi istemal na kar raha ho to switch se band karein.', change: less(1) },
];

const apply = (appliances, picks) => appliances.map((a) =>
  picks.filter((p) => p.applianceId === a.id).reduce((x, p) => ({ ...x, ...p.change(x) }), a));

export function savingTips(appliances, settings, slabs) {
  const now = applianceBill(appliances, settings, slabs).total;
  return appliances.flatMap((a) => RULES.filter((r) => r.is.test(a.name) && r.when(a)).map((r) => {
    const tip = { id: `${a.id}-${r.key}`, applianceId: a.id, name: a.name, title: r.title(a), how: r.how(a), buy: Boolean(r.buy), change: r.change };
    return { ...tip, saving: now - applianceBill(apply(appliances, [tip]), settings, slabs).total };
  })).filter((t) => t.saving >= 1).sort((a, b) => b.saving - a.saving);
}
export const billAfter = (appliances, picks, settings, slabs) => applianceBill(apply(appliances, picks), settings, slabs);

// Agar thore se units kam karne se slab neeche aa jaye to yeh sab se sasta faida hai.
export function slabDrop(units, settings, slabs) {
  const now = calcBill(units, settings, slabs);
  const limits = slabsOf(slabs, now.isProtected ? 'protected' : 'unprotected').map((s) => s.max_units).filter((m) => m !== null && m < now.units);
  if (!limits.length) return null;
  const target = Math.max(...limits);
  return { target, cut: now.units - target, saving: now.total - calcBill(target, settings, slabs).total };
}
