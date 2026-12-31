import { Download, RotateCcw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerTextDownload } from '../../../utils/format';
import { CopyButton } from '../../ui/CopyButton';
import { StatusBanner } from '../../ui/StatusBanner';

// Built-in dictionary of common Pakistani / everyday Urdu words.
// Array values provide multiple plausible Urdu spellings as tappable suggestions.
const URDU_DICT: Record<string, string[]> = {
  // Greetings & courtesy
  salam: ['سلام', 'سالم'],
  assalam: ['السلام'],
  assalamualaikum: ['السلام علیکم'],
  alaikum: ['علیکم'],
  walaikum: ['وعلیکم'],
  adab: ['آداب'],
  shukriya: ['شکریہ'],
  meharbani: ['مہربانی'],
  mehrbani: ['مہربانی'],
  khushamdeed: ['خوش آمدید'],
  mubarak: ['مبارک'],
  maaf: ['معاف'],
  mazrat: ['معذرت'],
  khuda: ['خدا'],
  allah: ['اللہ'],
  inshallah: ['ان شاء اللہ'],
  mashallah: ['ما شاء اللہ'],
  alhamdulillah: ['الحمد للہ'],
  subhanallah: ['سبحان اللہ'],
  jazakallah: ['جزاک اللہ'],
  ameen: ['آمین'],
  hafiz: ['حافظ'],
  dua: ['دعا'],
  jee: ['جی'],
  ji: ['جی'],
  haan: ['ہاں'],
  han: ['ہاں', 'حان'],
  nahi: ['نہیں'],
  nahin: ['نہیں'],
  na: ['نہ', 'نا'],
  bilkul: ['بالکل'],
  zaroor: ['ضرور'],
  shayed: ['شاید'],
  shayad: ['شاید'],
  theek: ['ٹھیک'],
  thik: ['ٹھیک'],
  achha: ['اچھا'],
  accha: ['اچھا'],
  acha: ['اچھا'],
  bura: ['برا'],
  bohat: ['بہت'],
  bahut: ['بہت'],
  boht: ['بہت'],
  bht: ['بہت'],
  ziyada: ['زیادہ'],
  zyada: ['زیادہ'],
  kam: ['کم', 'کام'],
  thora: ['تھوڑا'],
  thori: ['تھوڑی'],
  sab: ['سب'],
  kuch: ['کچھ'],
  kuchh: ['کچھ'],
  koi: ['کوئی'],

  // Pronouns & particles
  main: ['میں', 'مین'],
  mein: ['میں', 'مین'],
  me: ['میں'],
  hum: ['ہم'],
  ham: ['ہم'],
  aap: ['آپ'],
  ap: ['آپ', 'اب'],
  tum: ['تم'],
  tu: ['تو', 'تُ'],
  woh: ['وہ'],
  wo: ['وہ'],
  yeh: ['یہ'],
  ye: ['یہ'],
  mera: ['میرا'],
  meri: ['میری'],
  mere: ['مرے', 'میرے'],
  hamara: ['ہمارا'],
  hamari: ['ہماری'],
  hamare: ['ہمارے'],
  aapka: ['آپ کا'],
  aapki: ['آپ کی'],
  aapke: ['آپ کے'],
  tumhara: ['تمہارا'],
  tumhari: ['تمہاری'],
  tumhare: ['تمہارے'],
  uska: ['اس کا'],
  uski: ['اس کی'],
  uske: ['اس کے'],
  unka: ['ان کا'],
  unki: ['ان کی'],
  unke: ['ان کے'],
  iska: ['اس کا'],
  iski: ['اس کی'],
  iske: ['اس کے'],
  inka: ['ان کا'],
  inki: ['ان کی'],
  inke: ['ان کے'],
  apna: ['اپنا'],
  apni: ['اپنی'],
  apne: ['اپنے'],
  khud: ['خود'],
  jo: ['جو'],
  jis: ['جس'],
  jin: ['جن'],
  ka: ['کا'],
  ki: ['کی'],
  ke: ['کے', 'کہ'],
  ko: ['کو'],
  se: ['سے', 'سہ'],
  par: ['پر', 'پڑ'],
  pe: ['پہ', 'پے'],
  tak: ['تک'],
  ne: ['نے'],
  to: ['تو', 'تُو'],
  toh: ['تو'],
  bhi: ['بھی'],
  hi: ['ہی'],
  aur: ['اور'],
  ya: ['یا'],
  lekin: ['لیکن'],
  magar: ['مگر'],
  phir: ['پھر'],
  kyun: ['کیوں'],
  kyu: ['کیوں'],
  kyunke: ['کیونکہ'],
  agar: ['اگر'],
  warna: ['ورنہ'],
  jab: ['جب'],
  tab: ['تب'],
  ab: ['اب'],
  abhi: ['ابھی'],
  kab: ['کب'],
  kabhi: ['کبھی'],
  kahan: ['کہاں'],
  yahan: ['یہاں'],
  wahan: ['وہاں'],
  idhar: ['ادھر'],
  udhar: ['ادھر'],
  kaise: ['کیسے', 'کَیسے'],
  kaisa: ['کیسا'],
  kaisi: ['کیسی'],
  kitna: ['کتنا'],
  kitni: ['کتنی'],
  kitne: ['کتنے'],
  kya: ['کیا'],
  kon: ['کون'],
  kaun: ['کون'],
  kis: ['کس'],
  liye: ['لیے', 'لئے'],
  saath: ['ساتھ'],
  sath: ['ساتھ'],
  baghair: ['بغیر'],
  andar: ['اندر'],
  bahar: ['باہر'],
  upar: ['اوپر'],
  neeche: ['نیچے'],
  aage: ['آگے'],
  peeche: ['پیچھے'],
  samne: ['سامنے'],
  paas: ['پاس'],
  door: ['دور'],

  // Common verbs & auxiliaries
  hai: ['ہے'],
  he: ['ہے', 'ہی'],
  hain: ['ہیں', 'ہین'],
  hen: ['ہیں'],
  hoon: ['ہوں'],
  hun: ['ہوں', 'ہُن'],
  ho: ['ہو'],
  tha: ['تھا'],
  thi: ['تھی'],
  the: ['تھے'],
  thin: ['تھیں'],
  hoga: ['ہوگا'],
  hogi: ['ہوگی'],
  honge: ['ہوں گے'],
  kar: ['کر', 'کار'],
  karo: ['کرو'],
  karein: ['کریں'],
  karen: ['کریں'],
  karta: ['کرتا'],
  karti: ['کرتی'],
  karte: ['کرتے'],
  karna: ['کرنا'],
  kiya: ['کیا'],
  kyaa: ['کیا'],
  raha: ['رہا'],
  rahi: ['رہی'],
  rahe: ['رہے'],
  jana: ['جانا'],
  jao: ['جاؤ'],
  ja: ['جا'],
  gaya: ['گیا'],
  gayi: ['گئی'],
  gaye: ['گئے'],
  aana: ['آنا'],
  aao: ['آؤ'],
  aa: ['آ'],
  aaya: ['آیا'],
  aayi: ['آئی'],
  aaye: ['آئے'],
  dekh: ['دیکھ'],
  dekhna: ['دیکھنا'],
  dekho: ['دیکھو'],
  dekha: ['دیکھا'],
  sun: ['سن', 'سُن'],
  suno: ['سنو'],
  sunna: ['سننا'],
  bol: ['بول'],
  bolo: ['بولو'],
  kehna: ['کہنا'],
  kaho: ['کہو'],
  kaha: ['کہا'],
  likh: ['لکھ'],
  likho: ['لکھو'],
  likhna: ['لکھنا'],
  likhein: ['لکھیں'],
  parh: ['پڑھ'],
  parho: ['پڑھو'],
  parhna: ['پڑھنا'],
  dena: ['دینا'],
  do: ['دو'],
  diya: ['دیا'],
  lena: ['لینا'],
  lo: ['لو'],
  liya: ['لیا'],
  milna: ['ملنا'],
  milo: ['ملو'],
  mila: ['ملا'],
  chahiye: ['چاہیے', 'چاہئے'],
  chahte: ['چاہتے'],
  chahta: ['چاہتا'],
  chahti: ['چاہتی'],
  sakte: ['سکتے'],
  sakta: ['سکتا'],
  sakti: ['سکتی'],
  samajh: ['سمجھ'],
  samjha: ['سمجھا'],
  pata: ['پتہ', 'پتا'],
  maloom: ['معلوم'],
  banao: ['بناؤ'],
  banaye: ['بنائیں', 'بنائے'],
  banana: ['بنانا'],
  bhejo: ['بھیجو'],
  bhejna: ['بھجنا', 'بھیجنا'],
  ruk: ['رک'],
  ruko: ['رکو'],
  chal: ['چل'],
  chalo: ['چلو'],
  aajao: ['آجاؤ'],
  khana: ['کھانا'],
  peena: ['پینا'],
  sona: ['سونا'],
  jaagna: ['جاگنا'],
  soch: ['سوچ'],
  socho: ['سوچو'],
  rakho: ['رکھو'],
  lagta: ['لگتا'],
  lagti: ['لگتی'],
  lagte: ['لگتے'],
  rehta: ['رہتا'],
  rehti: ['رہتی'],
  rehte: ['رہتے'],
  yaad: ['یاد'],
  bhool: ['بھول'],
  intezaar: ['انتظار'],
  intezar: ['انتظار'],
  shuru: ['شروع'],
  khatam: ['ختم'],
  madad: ['مدد'],
  khabar: ['خبر'],
  baat: ['بات', 'باط'],
  bat: ['بات'],
  pucho: ['پوچھو'],
  pooch: ['پوچھ'],
  batao: ['بتاؤ'],
  bata: ['بتا'],

  // People & family
  log: ['لوگ'],
  insaan: ['انسان'],
  dost: ['دوست'],
  yaar: ['یار'],
  yar: ['یار'],
  bhai: ['بھائی'],
  behan: ['بہن'],
  ammi: ['امی'],
  abbu: ['ابو'],
  baba: ['بابا'],
  mama: ['ماما'],
  beta: ['بیٹا'],
  beti: ['بیٹی'],
  bacha: ['بچہ'],
  bache: ['بچے'],
  ghar: ['گھر'],
  ustad: ['استاد'],
  sir: ['سر'],
  sahab: ['صاحب'],

  // Time & days
  aaj: ['آج'],
  kal: ['کل'],
  parso: ['پرسوں'],
  waqt: ['وقت'],
  samay: ['سمے'],
  din: ['دن', 'دین'],
  raat: ['رات'],
  subah: ['صبح'],
  shaam: ['شام'],
  dopahar: ['دوپہر'],
  hafta: ['ہفتہ'],
  mahina: ['مہینہ'],
  saal: ['سال'],
  sal: ['سال'],
  pehle: ['پہلے'],
  baad: ['بعد', 'باد'],
  bad: ['بعد', 'باد'],
  hamesha: ['ہمیشہ'],
  roz: ['روز'],
  rozana: ['روزانہ'],
  jumma: ['جمعہ'],
  eid: ['عید'],
  ramzan: ['رمضان'],
  ramadan: ['رمضان'],

  // Everyday nouns, Pakistan, business & poetry
  haal: ['حال', 'ہال'],
  hal: ['حال', 'حل'],
  naam: ['نام'],
  nam: ['نام'],
  kaam: ['کام'],
  paisa: ['پیسہ'],
  paise: ['پیسے'],
  rupay: ['روپے'],
  rupee: ['روپے'],
  qeemat: ['قیمت'],
  bill: ['بل'],
  bijli: ['بجلی'],
  petrol: ['پٹرول'],
  gari: ['گاڑی'],
  bike: ['بائیک'],
  pani: ['پانی'],
  roti: ['روٹی'],
  chai: ['چائے'],
  doodh: ['دودھ'],
  safar: ['سفر'],
  rasta: ['راستہ'],
  shehar: ['شہر'],
  shahr: ['شہر'],
  gaon: ['گاؤں'],
  mulk: ['ملک'],
  duniya: ['دنیا'],
  pakistan: ['پاکستان'],
  lahore: ['لاہور'],
  karachi: ['کراچی'],
  islamabad: ['اسلام آباد'],
  peshawar: ['پشاور'],
  quetta: ['کوئٹہ'],
  multan: ['ملتان'],
  faisalabad: ['فیصل آباد'],
  rawalpindi: ['راولپنڈی'],
  urdu: ['اردو'],
  english: ['انگریزی'],
  kitaab: ['کتاب'],
  kitab: ['کتاب'],
  school: ['سکول'],
  college: ['کالج'],
  university: ['یونیورسٹی'],
  sabaq: ['سبق'],
  imtehan: ['امتحان'],
  naukri: ['نوکری'],
  karobar: ['کاروبار'],
  dukaan: ['دکان'],
  bazaar: ['بازار'],
  tasveer: ['تصویر'],
  video: ['ویڈیو'],
  awaz: ['آواز'],
  lafz: ['لفظ'],
  jumla: ['جملہ'],
  zindagi: ['زندگی'],
  mohabbat: ['محبت'],
  pyar: ['پیار'],
  ishq: ['عشق'],
  dil: ['دل', 'دَل'],
  khushi: ['خوشی'],
  gham: ['غم'],
  umeed: ['امید'],
  khwab: ['خواب'],
  arzu: ['آرزو'],
  sher: ['شعر', 'شیر'],
  shayari: ['شاعری'],
  ghazal: ['غزل'],
  manzil: ['منزل'],
  raah: ['راہ'],
  chand: ['چاند'],
  sitara: ['ستارہ'],
  aasman: ['آسمان'],
  zameen: ['زمین'],
  hawa: ['ہوا'],
  barish: ['بارش'],
  dhoop: ['دھوپ'],
  phool: ['پھول'],
  khubsurat: ['خوبصورت'],
  pyara: ['پیارا'],
  zindabad: ['زندہ باد'],
  mashoor: ['مشہور'],
  asan: ['آسان'],
  aasan: ['آسان'],
  mushkil: ['مشکل'],
  zaroori: ['ضروری'],
  naya: ['نیا'],
  nayi: ['نئی'],
  purana: ['پرانا'],
  bara: ['بڑا'],
  bari: ['بڑی'],
  chhota: ['چھوٹا'],
  chota: ['چھوٹا'],
  choti: ['چھوٹی'],
  saaf: ['صاف'],
  tez: ['تیز'],
  ahista: ['آہستہ'],
  sacha: ['سچا'],
  sach: ['سچ'],
  jhooth: ['جھوٹ'],
  haq: ['حق'],
  izazat: ['اجازت'],
  ijazat: ['اجازت'],
  paigham: ['پیغام'],
  rabta: ['رابطہ'],
  number: ['نمبر'],
  phone: ['فون'],
  mobile: ['موبائل'],
  internet: ['انٹرنیٹ'],
  website: ['ویب سائٹ'],

  // Numbers
  ek: ['ایک'],
  aik: ['ایک'],
  teen: ['تین'],
  chaar: ['چار'],
  char: ['چار'],
  paanch: ['پانچ'],
  panch: ['پانچ'],
  chay: ['چھ'],
  saat: ['سات'],
  aath: ['آٹھ'],
  nau: ['نو'],
  das: ['دس'],
  bees: ['بیس'],
  pachas: ['پچاس'],
  sau: ['سو'],
  hazaar: ['ہزار'],
  hazar: ['ہزار'],
  lakh: ['لاکھ'],
  crore: ['کروڑ'],
};

// Phonetic fallback transliterator for words not in the dictionary
function phoneticToUrdu(rawWord: string): string {
  const w = rawWord.toLowerCase();
  if (!w) return '';

  const digraphs: Record<string, string> = {
    kh: 'خ',
    gh: 'غ',
    ch: 'چ',
    sh: 'ش',
    ph: 'پھ',
    th: 'تھ',
    dh: 'دھ',
    bh: 'بھ',
    jh: 'جھ',
    zh: 'ژ',
    ng: 'نگ',
    aa: 'آ',
    ee: 'ی',
    ii: 'ی',
    oo: 'و',
    uu: 'و',
    ai: 'ے',
    ay: 'ے',
    au: 'و',
    ou: 'و',
  };

  const singles: Record<string, string> = {
    a: 'ا',
    b: 'ب',
    c: 'ک',
    d: 'د',
    e: 'ے',
    f: 'ف',
    g: 'گ',
    h: 'ہ',
    i: 'ی',
    j: 'ج',
    k: 'ک',
    l: 'ل',
    m: 'م',
    n: 'ن',
    o: 'و',
    p: 'پ',
    q: 'ق',
    r: 'ر',
    s: 'س',
    t: 'ت',
    u: 'و',
    v: 'و',
    w: 'و',
    x: 'کس',
    y: 'ی',
    z: 'ز',
  };

  let out = '';
  let i = 0;
  while (i < w.length) {
    const pair = w.slice(i, i + 2);
    if (pair.length === 2 && digraphs[pair]) {
      if (pair === 'aa' && i > 0) out += 'ا';
      else if ((pair === 'ai' || pair === 'ay') && i === 0) out += 'اے';
      else if ((pair === 'au' || pair === 'ou') && i === 0) out += 'او';
      else out += digraphs[pair];
      i += 2;
      continue;
    }

    const ch = w[i];
    if (i === 0) {
      if (ch === 'e') { out += 'اے'; i++; continue; }
      if (ch === 'o' || ch === 'u') { out += 'او'; i++; continue; }
      if (ch === 'i') { out += 'ا'; i++; continue; }
      if (ch === 'a') { out += 'ا'; i++; continue; }
    } else if (ch === 'a' && i < w.length - 1) {
      // Skip short medial 'a' for natural Urdu consonant joining
      i++;
      continue;
    } else if ((ch === 'i' || ch === 'u') && i < w.length - 1 && !'aeiou'.includes(w[i - 1])) {
      // Keep vowel letter only when it stands out or ends the word
      if (ch === 'i') out += 'ی';
      i++;
      continue;
    } else if (ch === 'e' && i < w.length - 1) {
      out += 'ی';
      i++;
      continue;
    }

    out += singles[ch] ?? ch;
    i++;
  }
  return out;
}

interface Token {
  id: number;
  raw: string;
  isWord: boolean;
  key: string;
  options: string[];
}

function tokenizeAndConvert(input: string): Token[] {
  const parts = input.split(/([A-Za-z']+)/);
  let id = 0;
  return parts.map((part) => {
    const currentId = id++;
    if (/^[A-Za-z']+$/.test(part)) {
      const key = part.toLowerCase().replace(/'/g, '');
      const dictOptions = URDU_DICT[key];
      const phonetic = phoneticToUrdu(key);
      const options = dictOptions
        ? Array.from(new Set([...dictOptions]))
        : [phonetic];
      return { id: currentId, raw: part, isWord: true, key, options };
    }

    // Punctuation mapping
    const mapped = part
      .replace(/\./g, '۔')
      .replace(/\?/g, '؟')
      .replace(/,/g, '،');
    return { id: currentId, raw: mapped, isWord: false, key: '', options: [mapped] };
  });
}

const EXAMPLES = [
  'aap kaise hain',
  'assalam o alaikum bhai',
  'shukriya dost bohat meharbani',
  'pakistan zindabad',
  'kya haal hai aaj kal',
];

export function RomanUrduTypingPadTool() {
  const [roman, setRoman] = useState('aap kaise hain');
  const [choices, setChoices] = useState<Record<number, string>>({});
  const [manualOverride, setManualOverride] = useState<string | null>(null);

  const tokens = useMemo(() => tokenizeAndConvert(roman), [roman]);

  const convertedText = useMemo(() => {
    return tokens
      .map((t) => (t.isWord ? choices[t.id] ?? t.options[0] : t.raw))
      .join('');
  }, [tokens, choices]);

  const ambiguousTokens = useMemo(
    () => tokens.filter((t) => t.isWord && t.options.length > 1),
    [tokens],
  );

  const displayOutput = manualOverride !== null ? manualOverride : convertedText;

  const handleRomanChange = (val: string) => {
    setRoman(val);
    setChoices({});
    setManualOverride(null);
  };

  const handleSelectSuggestion = (tokenId: number, option: string) => {
    setManualOverride(null);
    setChoices((prev) => ({ ...prev, [tokenId]: option }));
  };

  const handleClear = () => {
    setRoman('');
    setChoices({});
    setManualOverride(null);
  };

  return (
    <div className="space-y-5">
      <StatusBanner variant="info" title="Assisted Conversion — Review Suggestions">
        This tool runs 100% locally using a built-in dictionary of common Urdu words and phonetic mapping (not perfect AI translation). When a Roman Urdu word has multiple spellings, tap the suggested option below to pick the right one.
      </StatusBanner>

      {/* Quick Examples */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Try:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => handleRomanChange(ex)}
            className="rounded-lg border border-slate-200 dark:border-[#1B263B] bg-slate-50 dark:bg-[#0A101D] px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 hover:border-blue-500/60 cursor-pointer"
          >
            {ex}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Roman Urdu Input */}
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Roman Urdu Input
          </span>
          <textarea
            rows={7}
            value={roman}
            onChange={(e) => handleRomanChange(e.target.value)}
            placeholder="Type Roman Urdu here, e.g. aap kaise hain..."
            className="w-full rounded-xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] p-3.5 text-sm sm:text-base text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </label>

        {/* Editable Urdu Output */}
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Urdu Script Output (Editable)
            </span>
            {manualOverride !== null && (
              <button
                type="button"
                onClick={() => setManualOverride(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Re-sync from Roman
              </button>
            )}
          </div>
          <textarea
            lang="ur"
            dir="rtl"
            rows={7}
            value={displayOutput}
            onChange={(e) => setManualOverride(e.target.value)}
            placeholder="اردو تحریر یہاں نظر آئے گی..."
            className="w-full rounded-xl border border-emerald-500/40 bg-slate-50/70 dark:bg-[#0A101D] p-3.5 text-right text-lg sm:text-xl leading-loose text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none font-['Noto_Naskh_Arabic','Urdu_Typesetting','Segoe_UI',Tahoma,Arial,sans-serif]"
          />
        </label>
      </div>

      {/* Tappable Suggestions for Ambiguous Words */}
      {ambiguousTokens.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1B263B] bg-slate-50/70 dark:bg-[#0A101D]/70 p-3.5 space-y-2.5">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Multiple possible spellings — tap to choose:
          </p>
          <div className="flex flex-wrap gap-3">
            {ambiguousTokens.map((tok) => {
              const selected = choices[tok.id] ?? tok.options[0];
              return (
                <div
                  key={tok.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] px-2.5 py-1.5"
                >
                  <span className="text-[11px] font-mono text-slate-500">{tok.raw}:</span>
                  {tok.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      lang="ur"
                      dir="rtl"
                      onClick={() => handleSelectSuggestion(tok.id, opt)}
                      className={`rounded-md px-2 py-0.5 text-sm font-medium cursor-pointer transition-colors ${
                        selected === opt
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-[#152038] text-slate-700 dark:text-slate-200 hover:bg-emerald-500/20'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <CopyButton value={displayOutput} label="Copy Urdu Text" />
        <button
          type="button"
          onClick={() => {
            if (!displayOutput.trim()) return;
            triggerTextDownload(displayOutput, 'smarttools-urdu-text.txt', 'text/plain;charset=utf-8');
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" /> Download .txt
        </button>
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] hover:bg-slate-100 dark:hover:bg-[#152038] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" /> Clear
        </button>
      </div>
    </div>
  );
}
