// Masla hal karne ki guide. Har qadam ek sawal hai; jawab agle qadam ya natije tak le jata hai.
// Natija: hal = khud theek ho sakta hai, shikayat = admin ko bhejein, khatra = door rahein.
export const GUIDE = {
  start: { ask: 'Bijli ka kya masla hai?', options: [
    ['Ghar mein bijli nahi', 'neighbours'], ['Bijli tez ya kam aa rahi hai', 'volt'], ['Breaker bar bar girta hai', 'trip'],
    ['Taar, khamba ya transformer', 'danger'], ['Bill achanak zyada aaya', 'bill'], ['Meter theek nahi chal raha', 'meter']] },
  neighbours: { ask: 'Kya aas paas ke gharon mein bijli hai?', note: 'Khirki se dekh lein ya padosi se pooch lein.', options: [
    ['Nahi, sab ki band hai', 'schedule'], ['Haan, sirf meri band hai', 'breaker'], ['Pata nahi', 'breaker']] },
  schedule: { ask: 'Kya abhi load-shedding ka waqt hai?', note: 'Neeche aapke area ka haal likha hai.', area: true, options: [
    ['Haan, schedule ka waqt hai', 'wait'], ['Nahi, schedule mein nahi', 'areaDown']] },
  breaker: { ask: 'Main breaker ya MCB neeche gira hua hai?', note: 'Haath sookhe hon aur joote pehne hon. Board geela ho ya jalne ki boo aaye to haath na lagayein.', options: [
    ['Haan, gira hua hai', 'reset'], ['Nahi, oopar hi hai', 'homeDown'], ['Boo aa rahi hai ya board garam hai', 'burn']] },
  reset: { ask: 'Sab machines band kar ke breaker oopar karein. Kya hua?', options: [
    ['Bijli aa gayi', 'fixedReset'], ['Phir gir gaya', 'fault'], ['Oopar hai, phir bhi bijli nahi', 'homeDown']] },
  volt: { ask: 'Kya padosiyon ke haan bhi voltage aisi hi hai?', note: 'Is dauran fridge, AC aur motor band kar dein taake kharab na hon.', options: [
    ['Haan, sab ke haan', 'voltArea'], ['Nahi, sirf mere ghar', 'voltHome']] },
  trip: { ask: 'Breaker kab girta hai?', options: [
    ['Jab zyada machines chalti hain', 'overload'], ['Jab ek khaas machine chalti hai', 'machine'], ['Kisi bhi waqt', 'fault']] },
  bill: { ask: 'Bill par likhi reading aur meter ki reading milti hai?', note: 'Bill par "present reading" dekhein, phir meter par.', options: [
    ['Haan, lagbhag barabar', 'usage'], ['Nahi, bill mein zyada likhi hai', 'wrongReading'], ['Meter parha nahi ja raha', 'meterBad']] },
  meter: { ask: 'Main switch band karne par bhi meter chalta rehta hai?', note: 'Sab machines aur main switch band kar ke 5 minute meter dekhein.', options: [
    ['Haan, chalta rehta hai', 'meterRuns'], ['Nahi, ruk jata hai', 'meterOk'], ['Screen band hai ya reading nahi dikhti', 'meterBad']] },

  wait: { type: 'hal', title: 'Yeh load-shedding hai, kharabi nahi', steps: ['Fridge aur AC ka switch band rakhein; bijli aate waqt jhatka lagta hai.', 'Waqt khatam hone ke 15 minute baad bhi bijli na aaye to shikayat bhejein.'], link: ['/load-shedding', 'Poora schedule dekhein'], kind: 'Bijli nahi aa rahi' },
  areaDown: { type: 'shikayat', title: 'Poore area ki bijli band lagti hai', steps: ['Fridge kam se kam kholein, thandak 4 ghante tak rehti hai.', 'Shikayat bhejein taake admin area ke electrician ko bhej sake.'], kind: 'Bijli nahi aa rahi' },
  fixedReset: { type: 'hal', title: 'Breaker ka masla tha, bijli aa gayi', steps: ['Machines ek ek kar ke chalayein.', 'Jis machine par breaker gire woh kharab hai, usay plug se nikal dein.', 'Breaker phir gire to shikayat bhejein.'], kind: 'Doosra masla' },
  homeDown: { type: 'shikayat', title: 'Meter ya service line ka masla lagta hai', steps: ['Main breaker band kar dein.', 'Meter ya us ki taar ko khud na kholein.'], kind: 'Bijli nahi aa rahi' },
  fault: { type: 'shikayat', title: 'Wiring mein short circuit ho sakta hai', steps: ['Breaker neeche hi rehne dein, bar bar na uthayein.', 'Sab plug nikal dein.'], kind: 'Doosra masla' },
  burn: { type: 'khatra', title: 'Board ko haath na lagayein', steps: ['Ghar walon ko door karein aur board par paani na dalein.', 'Dhuan ya aag ho to bahar niklein aur 1122 ko call karein.', 'Bahar nikal kar shikayat bhejein.'], kind: 'Doosra masla' },
  voltArea: { type: 'shikayat', title: 'Area ke transformer par load ya kharabi hai', steps: ['Fridge, AC aur motor band rakhein.', 'Stabilizer ho to usi se chalayein.'], kind: 'Voltage kam ya zyada' },
  voltHome: { type: 'shikayat', title: 'Aapke connection ki taar dheeli ho sakti hai', steps: ['Bari machines band kar dein.', 'Light kabhi tez kabhi halki ho to main switch bhi band kar dein.'], kind: 'Voltage kam ya zyada' },
  overload: { type: 'hal', title: 'Ek waqt mein load zyada ho raha hai', steps: ['AC, istri, motor aur geyser ek sath na chalayein.', 'Appliances page par dekhein kaunsi machine sab se zyada bijli leti hai.', 'Phir bhi gire to electrician se wiring dikhayein.'], link: ['/appliances', 'Machines ka load dekhein'], kind: 'Doosra masla' },
  machine: { type: 'hal', title: 'Us machine mein kharabi hai', steps: ['Usay plug se nikal dein aur dobara na chalayein.', 'Machine ke mistri ko dikhayein. Ghar ki bijli theek hai.'], kind: 'Doosra masla' },
  danger: { type: 'khatra', title: 'Door rahein, kam az kam 10 meter', steps: ['Giri hui taar, khambe ya paani ko haath na lagayein. Bachon ko door rakhein.', 'Aag, dhuan ya koi zakhmi ho to foran 1122 ko call karein.', 'Bijli company ko 118 par call karein.', 'Phir yahan shikayat bhejein. Yeh "Zaroori" ban kar admin ko jayegi.'], kind: 'Taar ya khamba' },
  usage: { type: 'hal', title: 'Bill istemal ki wajah se barha hai', steps: ['200, 300 ya 400 units ki had paar karte hi rate barh jata hai.', 'Bachat page par dekhein kaunsi tabdeeli sab se zyada paisa bachati hai.'], link: ['/bachat', 'Bachat ke tareeqe dekhein'], kind: 'Meter kharab' },
  wrongReading: { type: 'shikayat', title: 'Bill ki reading ghalat lagti hai', steps: ['Meter ki photo tareekh ke sath khench lein.', 'Aaj ki reading Readings page par likh lein, yeh saboot hai.', 'Bill theek karwane ke liye bijli company ke daftar bhi jayein.'], kind: 'Meter kharab' },
  meterRuns: { type: 'shikayat', title: 'Meter ya wiring mein kharabi ho sakti hai', steps: ['Meter ki 5 minute ki video bana lein.', 'Meter ki seal ko haath na lagayein.'], kind: 'Meter kharab' },
  meterOk: { type: 'hal', title: 'Meter theek lagta hai', steps: ['Rozana reading likhein to pata chalega ke bijli kab zyada lagti hai.'], link: ['/readings', 'Reading likhein'], kind: 'Meter kharab' },
  meterBad: { type: 'shikayat', title: 'Meter kharab lagta hai', steps: ['Meter ki photo khench lein.', 'Meter ki seal ko haath na lagayein.'], kind: 'Meter kharab' },
};
