# Bijli Buddy

Ghar ki bijli, bill aur budget ka tracker. React (Vite) + Supabase.

## Chalana

1. [Node.js LTS](https://nodejs.org) install hona chahiye.
2. `start.bat` par double-click karein. Yeh packages check karta hai, app build karta hai aur http://localhost:3000 kholta hai.
3. "Naya account" banayein aur email confirm karein.
4. **Settings** mein pata, phone, load, reading ka din aur budget likhein.

Code badalte waqt: `npm run dev`. Tests: `npm test`. Online dalne ke liye: `npm run build`, phir `dist` folder kisi bhi static host par (`_redirects` aur `vercel.json` tayyar hain).

## Asal rasta

1. **Load-shedding:** user apna area chunta hai, agli bandish, hafte ka schedule aur reminder dekhta hai.
2. **Appliances:** ghar ki machines se mahine ka poora bill nikalta hai (slab, tax, fixed charges ke saath).
3. **Bachat:** kaunsi tabdeeli sab se zyada paisa bachati hai, bari se choti tarteeb mein.
4. **Bonus:** Bills > "Photo se samjhein" mein Gemini bill ki photo parh kar aasan zubaan mein samjhata hai.

## User ke pages

Dashboard, Load-shedding, Appliances, Bachat, Bills, Readings, Notices, Calculator, Settings.

## Admin ka alag hissa (`/admin`)

Sirf admin ko khulta hai: Dashboard, Users (poora data), Sab bills, Notices, Load-shedding schedule, Notice settings. Rok database (RLS) mein lagi hai.

Schedule ki har line: `Area, Shehar, Din, Shuru, Khatam`, jaise `Gulshan Block 5, Karachi, rozana, 10:00, 11:30`. Din: `rozana` ya `peer mangal budh`. Schedule khud nahi aata, admin apni bijli company se le kar daalta hai.

## Electricians aur shikayat

1. Admin > **Electricians** se har area ka electrician lagata hai (naya account ya purana user).
2. User **Shikayat** page se masla likhta hai. Woh sirf us ke area ke electrician ko jata hai.
3. Electrician login karte hi `/kaam` par aata hai: qabool karta hai, jawab aur waqt deta hai, kaam shuru aur hal likhta hai. Area ka live haal bhi wahi badalta hai.
4. User aur admin ko status live nazar aata hai (Supabase Realtime, warna thori der baad khud taza). Masla rahe to user 7 din tak shikayat dobara khol sakta hai.

Kaun kya dekh aur badal sakta hai, yeh database mein tay hai (`007_electricians.sql`).

## Reminder

App khuli ho (peeche bhi) to notification aati hai. App band ho tab ke liye "Calendar mein dalein" se file calendar mein dalein, us mein alarm hota hai.

## Gemini

Supabase > Edge Functions > Secrets mein `GEMINI_API_KEY` dalein (Google AI Studio se). Model badalna ho to `GEMINI_MODEL`. Har user din mein 20 photo parhwa sakta hai. Photo save nahi hoti.

## Users ke account

Admin > Users > **User banayein** se account banta hai aur ek aarzi password milta hai. User pehle login par apna password rakhta hai. Password bhool jaye to admin user ke page par **Password reset** dabaye. Is mein email ki zaroorat nahi. Yeh kaam Supabase function `admin-users` karta hai.

"Naya account" se khud signup ke liye confirmation email chahiye, jo doosre logon ko tabhi jayegi jab Supabase mein custom SMTP lage.

## Bill ka safar

1. User (ya admin) bill likhta hai: **Baqi**. Aakhri tareekh guzar jaye to **Late**.
2. User "Jama kar diya" mein tareekh aur transaction number likhta hai: **Tasdeeq baqi**.
3. Admin dekh kar **Clear** karta hai, ya wajah likh kar wapas baqi karta hai.

Baqi bill pehle 24 ghante ke baad hataya nahi ja sakta. Har tabdeeli `bill_history` mein likhi jati hai.

## Notices

Rozana subah 8:47 (Pakistan) par system un users ko notice bhejta hai jin ka bill 3 mahine se late ho (dobara 30 din baad). Yeh sab Admin > Notice settings mein badla ja sakta hai. Email Supabase function `send-notices` se, Gmail ke zariye jati hai. Is ke liye Supabase > Edge Functions > Secrets mein yeh do cheezein chahiye:

- `GMAIL_USER`: Gmail ka pata
- `GMAIL_APP_PASSWORD`: Google account ka 16 huroof ka app password (asal password nahi)

**Abhi email band hai** kyun ke sahi app password nahi dala gaya. Notices app ke andar pohanchte hain.

## Code

- `src/lib/calc.js` – units, slab aur bill ka saara hisaab
- `src/lib/admin.js` – admin ke kaam
- `src/lib/complaints.js` – shikayat, electricians, live updates
- `src/lib/outage.js` – load-shedding ka hisaab, import, calendar
- `src/lib/savings.js` – bachat ke mashware
- `src/lib/data.jsx` – Supabase se data lana aur save karna
- `src/pages`, `src/components` – screens (icons: lucide-react)
- `sw.template.js`, `public/manifest.webmanifest` – install hone wali app
- `supabase/functions/send-notices` – notice ki email
- `supabase/functions/read-bill` – bill ki photo (Gemini)
- `supabase/functions/admin-users` – user account aur password reset
- `supabase/migrations` – database ki tables aur security. Naye Supabase project mein yeh SQL chalayein.
- `src/lib/config.js` – Supabase ka URL aur publishable key. Yahan `service_role` ya secret key kabhi na rakhein. Doosra project lagana ho to `.env` mein likhein (`.env.example` dekhein).

## Admin

Admin ki email database ki table `private.admin_emails` mein hai. Naya admin banane ke liye Supabase ke SQL Editor mein chalayein:

```sql
insert into private.admin_emails values ('email@example.com'); -- chhote huroof mein
```

## Rates

Slab rates S.R.O. 279(I)/2026 ke gharelu rates hain; FCA, QTA aur tax December 2026 ke. Badlein to Settings mein update karein. Lifeline, TOU meter, solar net metering aur non-filer income tax shamil nahi.
