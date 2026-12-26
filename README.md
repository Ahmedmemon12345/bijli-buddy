# Bijli Buddy

Bijli ka masla, load-shedding aur bill, teeno ka system. **Frontend:** React (Vite), `src` folder. **Backend:** Supabase (database, login, live updates, functions), `supabase` folder.

## Chalana

1. [Node.js LTS](https://nodejs.org) install hona chahiye.
2. `start.bat` par double-click karein. Yeh packages check karta hai, app build karta hai aur http://localhost:3000 kholta hai.
3. Admin apne account se login kare. Naye user "Naya account" se darkhwast bhejte hain.
4. **Settings** mein pata, phone, load, reading ka din aur budget likhein.

Code badalte waqt: `npm run dev`. Tests: `npm test`. Online dalne ke liye: `npm run build`, phir `dist` folder kisi bhi static host par (`_redirects` aur `vercel.json` tayyar hain).

## Asal rasta

1. **Load-shedding:** user apna area chunta hai, agli bandish, hafte ka schedule aur reminder dekhta hai.
2. **Appliances:** ghar ki machines se mahine ka poora bill nikalta hai (slab, tax, fixed charges ke saath).
3. **Bachat:** kaunsi tabdeeli sab se zyada paisa bachati hai, bari se choti tarteeb mein.
4. **Bonus:** Bills > "Photo se samjhein" mein Gemini bill ki photo parh kar aasan zubaan mein samjhata hai.

## Teen dashboard

| Kaun | Address | Kya karta hai |
|---|---|---|
| User | `/` | Masla hal karne ki guide, shikayat, admin se baat, load-shedding, machines ka bill, bachat, bills, readings |
| Admin | `/admin` | Control room, shikayaton ka board, paigham, team, AI agent, areas, users, bills, notices |
| Electrician | `/kaam` | Sirf woh kaam jo admin ne usay bheja |

Login ke baad app khud sahi dashboard kholti hai. Rok database (RLS) mein lagi hai, sirf screen par nahi.

Schedule ki har line: `Area, Shehar, Din, Shuru, Khatam, Feeder`, jaise `Clifton, Karachi, rozana, 07:05, 09:35, Caltex`. Feeder marzi se hai; K-Electric har feeder ka alag waqt deta hai, is liye user apna feeder chunta hai. Abhi Clifton, Gulshan aur North Nazimabad grid ka schedule ke.com.pk (23 Oct 2026) se liya hai; naya schedule aaye to admin dalta hai. Din: `rozana` ya `peer mangal budh`. Schedule khud nahi aata, admin apni bijli company se le kar daalta hai.

## Masla hal hone ka safar

1. User **Masla hal karein** mein chand sawalon ke jawab deta hai. Khud theek ho sakta ho to tareeqa milta hai, warna wahin se shikayat banti hai (jawab sath jate hain).
2. Shikayat **admin** ko aati hai: Nayi. Taar, khamba aur transformer khud "Zaroori" ban jate hain.
3. Admin us area ke bande ko bhejta hai, ek ek kar ke ya **Sab ko area ke hisaab se bhejein** se sab ek sath. Ek area mein kai bande hon to kam kaam wale ko milta hai.
4. Electrician qabool karta hai aur waqt deta hai, ya wajah likh kar wapas karta hai. Phir kaam shuru, phir hal.
5. User har qadam live dekhta hai, hal hone par 1 se 5 sitare deta hai, ya 7 din tak dobara khol sakta hai.
6. Banda chutti par jaye ya team se hate to us ka khula kaam khud wapas admin ke paas aa jata hai.

Pehli dafa: Admin > **Areas** mein area, phir **Team** > **Electrician dalein** se naam, phone aur area. Login zaroori nahi: **Link** dabane se bande ka apna khufia link banta hai (`/bande#...`), jo admin WhatsApp par bhejta hai. Banda usi se kaam dekhta aur status likhta hai. Link gum ho to "Naya link" purane ko band kar deta hai. Jis area mein koi banda na ho, us ka kaam doosre area ke farigh bande ko jata hai. **Sab areas mein barabar baantein** team ko areas mein baant deta hai (jis ke hath mein kaam ho woh apni jagah rehta hai).

## User aur admin ki baat

User **Admin se baat** mein likhta hai, admin **Paigham** mein jawab deta hai. User ko apne area ki team (naam aur haazri), khuli shikayaton ki tadaad aur admin maujood hai ya nahi, yeh sab nazar aata hai. Electrician ka phone sirf usi user ko dikhta hai jis ka kaam us ke paas ho. Admin ka phone Notice settings se aata hai.

## AI agent

Admin > **AI agent**. "Khud faisla kare" mein agent tab chalta hai jab admin "Main busy hoon" dabaye ya app 3 minute se band ho.

- Nayi shikayat area ke us bande ko bhejta hai jis ke paas kam kaam ho (database khud karta hai, har 2 minute mein check bhi).
- User ke paigham ka jawab deta hai (`supabase/functions/buddy-agent`). `GEMINI_API_KEY` ho to Gemini se, warna `rules.ts` ke pakke jawab. Khatre wali baat par hamesha pakka jawab: 1122 aur 118.
- Purani "bijli band" ittila khud hatata hai (andaze ke 1 ghante baad, ya 6 ghante baad).
- User ka data nahi badalta. Jo na samjhe woh admin ke jawab ke liye nishan laga deta hai.

Tables aur rules: `007_electricians.sql`, `008_dispatch.sql`, `009_team_messages_agent.sql`, `010_feeders_links_requests.sql`. Guide ke sawal: `src/lib/guide.js`.

## Reminder

App khuli ho (peeche bhi) to notification aati hai. App band ho tab ke liye "Calendar mein dalein" se file calendar mein dalein, us mein alarm hota hai.

## Gemini

Supabase > Edge Functions > Secrets mein `GEMINI_API_KEY` dalein (Google AI Studio se). Model badalna ho to `GEMINI_MODEL`. Har user din mein 20 photo parhwa sakta hai. Photo save nahi hoti.

## Users ke account

Admin > Users > **User banayein** se account banta hai aur ek aarzi password milta hai. User pehle login par apna password rakhta hai. Password bhool jaye to admin user ke page par **Password reset** dabaye. Is mein email ki zaroorat nahi. Yeh kaam Supabase function `admin-users` karta hai.

Email ke baghair bhi naya user aa sakta hai: "Naya account" ya "Password bhool gaye?" se darkhwast Admin > Users par aati hai. Admin ek button se account ya naya aarzi password banata hai aur WhatsApp par bhejta hai. Password ki darkhwast mein phone account se na mile to app khabardar karti hai.

## Internet par

Asal pata: https://bijli-buddy-sage.vercel.app . Vercel is repo ki `main` branch se juda hai: push karte hi naya code khud lag jata hai. Electrician ke link bhi isi pate se bante hain; pata badle to Vercel mein `VITE_SITE_URL` likhein.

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
- `src/lib/desk.js` – admin ke board aur team ka data
- `src/lib/guide.js` – masla hal karne ke sawal jawab
- `src/lib/chat.js` – baat-cheet aur agent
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
