// "שאלו אותי": בוט שעונה על שאלות בעברית מתוך הנתונים של המשפחה.
// הכל מחושב כאן במכשיר. שום שאלה ושום נתון לא נשלחים לשום מקום, ואין עלות.
// מבנה: when() מבין זמן, who() מבין קטגוריה או בית עסק, answer() בוחר סוג שאלה ומחזיר תשובה.
(function () {
  'use strict';
  const P = LazyApp.period;
  const num = v => +v || 0;
  const EXP = ['הוצאות קבועות', 'הוצאות משתנות', 'צריכה שוטפת', 'מעשרות וצדקה'];
  const abs = n => '\u2066₪ ' + Math.round(Math.abs(n)).toLocaleString('en-US') + '\u2069';
  const F = n => `<b class="ltr">${n < -0.5 ? '−' : ''}${abs(n)}</b>`;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const iso = d => d.toLocaleDateString('sv-SE');
  const day0 = (off = 0) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d; };
  const dOf = r => String(r.date || r.created_at || '').slice(0, 10);
  const dm = s => { const [, m, d] = s.split('-'); return `${+d}/${+m}`; };
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const MON = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const NUM = { אחד: 1, אחת: 1, שני: 2, שתי: 2, שניים: 2, שתיים: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, חמש: 5, שישה: 6, שש: 6, שבעה: 7, שבע: 7, שמונה: 8, תשעה: 9, תשע: 9, עשרה: 10, עשר: 10 };
  const dayName = s => { const i = new Date(s + 'T12:00:00').getDay(); return i === 6 ? 'שבת' : 'יום ' + DAYS[i]; };

  const norm = q => ' ' + String(q || '').replace(/[\u0591-\u05C7\u200e\u200f]/g, '').replace(/(\d),(\d{3})/g, '$1$2').replace(/["'״׳`]/g, '').replace(/[?!;:()\[\]–—]/g, ' ').replace(/,|\.(?!\d)/g, ' ').replace(/([א-ת])-(?=[\dא-ת])/g, '$1 ').replace(/\s+/g, ' ').trim() + ' ';

  // ---------- זמן ----------
  // מחזיר { from, to, label, text (מה שנתפס בשאלה), point (יום אחד), key (חודש תקציב), keys }
  function when(q) {
    const T = iso(day0()), wd = day0().getDay();
    const R = (from, to, label, text, x) => ({ from, to, label, text, ...x });
    const pt = (d, label, text) => R(d, d, label, text, { point: true });
    const since = (m1, a, text) => /^(מ|מה|מאז|החל מ)$/.test((m1 || '').trim()) ? R(a, T, `מאז ${dm(a)}`, text) : pt(a, `ב-${dm(a)}`, text);
    const month = (k, label, text) => { const r = P.range(k); return R(iso(r.from), iso(r.to), label, text, { key: k, keys: [k] }); };
    const months = (n, text) => { const keys = Array.from({ length: n }, (_, i) => P.shift(P.now(), i - n + 1)); return R(iso(P.range(keys[0]).from), T, n === 6 ? 'בחצי השנה האחרונה' : n === 2 ? 'בחודשיים האחרונים' : `ב-${n} החודשים האחרונים`, text, { keys }); };
    const n = s => /^\d+$/.test(s) ? +s : NUM[s] || 0;
    const fix = (d, mo, y) => { let yy = y ? (+y < 100 ? 2000 + +y : +y) : new Date().getFullYear(); const s = () => `${yy}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (!y && s() > T) yy--; return s(); };
    const ok = (d, mo) => +d >= 1 && +d <= 31 && +mo >= 1 && +mo <= 12;
    const D = '(\\d{1,2})[/.](\\d{1,2})(?:[/.](\\d{2,4}))?', MO = MON.join('|') + '|מרס';
    const mon = s => (MON.indexOf(s) + 1) || 3;
    let m;
    // בין תאריכים, ותאריך מדויק
    if ((m = new RegExp(` (?:מ|מה|בין) ?(?:ה ?)?${D} (?:עד|ל|ו)(?: ?ה)? ?${D} `).exec(q)) && ok(m[1], m[2]) && ok(m[4], m[5])) { const b = fix(m[4], m[5], m[6]); let a = fix(m[1], m[2], m[3]); if (a > b) a = (+a.slice(0, 4) - 1) + a.slice(4); return R(a, b, `מ-${dm(a)} עד ${dm(b)}`, m[0]); }
    if ((m = new RegExp(` (מאז|מה|מ|החל מ|בתאריך ה|בתאריך|לתאריך|ב|ל|עד)? ?(?:ה ?)?${D} `).exec(q)) && ok(m[2], m[3])) return since(m[1], fix(m[2], m[3], m[4]), m[0]);
    if ((m = new RegExp(` (מאז|מה|מ|ב)? ?ה? ?(\\d{1,2}) (?:ב|ל)(${MO}) `).exec(q)) && ok(m[2], 1)) return since(m[1], fix(m[2], mon(m[3])), m[0]);
    if ((m = / (מאז|מה|מ|ב)? ?ה? ?(\d{1,2}) (?:לחודש|בחודש) /.exec(q)) && ok(m[2], 1)) { const now = new Date(); let y = now.getFullYear(), mo = now.getMonth() + 1; if (+m[2] > now.getDate()) { mo--; if (!mo) { mo = 12; y--; } } return since(m[1], `${y}-${String(mo).padStart(2, '0')}-${m[2].padStart(2, '0')}`, m[0]); }
    // ימים
    if ((m = / (מאז |מ|ב|של )?(שלשום|אתמול|היום) /.exec(q))) { const a = iso(day0({ שלשום: -2, אתמול: -1, היום: 0 }[m[2]])); return /^מ/.test(m[1] || '') ? R(a, T, `מאז ${m[2]}`, m[0]) : pt(a, m[2], m[0]); }
    // לפני שבוע, לפני 3 ימים
    if ((m = / (מאז |מ)?לפני (?:כ )?(?:(\d+|[א-ת]+) )?(יום|יומיים|ימים|שבוע|שבועיים|שבועות|חודש|חודשיים|חודשים|שנה) /.exec(q)) && (!m[2] || n(m[2]) || m[2] === 'חצי')) {
      const c = n(m[2] || '') || 1, u = m[3], d = day0();
      if (/^(יום|ימים)$/.test(u)) d.setDate(d.getDate() - c);
      else if (u === 'יומיים') d.setDate(d.getDate() - 2);
      else if (u === 'שבועיים') d.setDate(d.getDate() - 14);
      else if (/^שבוע/.test(u)) d.setDate(d.getDate() - 7 * c);
      else { const back = u === 'חודשיים' ? 2 : m[2] === 'חצי' ? 6 : u === 'שנה' ? 12 : c, dd = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - back); d.setDate(Math.min(dd, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
      const a = iso(d);
      return m[1] ? R(a, T, `מאז ${dm(a)}`, m[0]) : pt(a, `${m[0].trim()} (${dayName(a)}, ${dm(a)})`, m[0]);
    }
    // שבוע
    if ((m = / [בשל]*ה?שבוע (?:שעבר|הקודם|קודם) /.exec(q))) return R(iso(day0(-wd - 7)), iso(day0(-wd - 1)), 'בשבוע שעבר', m[0]);
    if ((m = / ב?ה?שבוע האחרון /.exec(q))) return R(iso(day0(-6)), T, 'ב-7 הימים האחרונים', m[0]);
    if ((m = / ב?ה?שבועיים האחרונים /.exec(q))) return R(iso(day0(-13)), T, 'בשבועיים האחרונים', m[0]);
    if ((m = / ב? ?ה?(\d+|[א-ת]+) ה?(ימים|שבועות|חודשים) ה?אחרונים /.exec(q))) { const c = n(m[1]) || n(m[1].replace(/^[בה]+/, '')); if (c) return m[2] === 'חודשים' ? months(Math.min(24, c), m[0]) : R(iso(day0(1 - c * (m[2] === 'ימים' ? 1 : 7))), T, `ב-${c} ה${m[2]} האחרונים`, m[0]); }
    if ((m = / (?:(?:מתחילת|מאז תחילת|בתחילת) )?[במ]?ה?שבוע(?: הזה| הנוכחי)? /.exec(q))) return R(iso(day0(-wd)), T, 'מתחילת השבוע', m[0]);
    if ((m = new RegExp(` (מאז |מ|ב|של )?(?:יום )(${DAYS.join('|')}) `).exec(q)) || (m = / (מ|ב)?(שבת) /.exec(q))) { const a = iso(day0(-((wd - DAYS.indexOf(m[2]) + 7) % 7))); return /^מ/.test(m[1] || '') ? R(a, T, `מ${dayName(a)}, ${dm(a)}`, m[0]) : pt(a, `ב${dayName(a)}, ${dm(a)}`, m[0]); }
    // חודש ושנה
    if ((m = / [במלש]*ה?חודש (?:שעבר|הקודם|קודם) /.exec(q))) return month(P.shift(P.now(), -1), 'בחודש שעבר', m[0]);
    if ((m = / [בל]?ה?חודש הבא /.exec(q))) return { ...month(P.shift(P.now(), 1), 'בחודש הבא', m[0]), next: true };
    if ((m = / ב?ה?חודשיים האחרונים /.exec(q))) return months(2, m[0]);
    if ((m = / ב?ה?חצי ה?שנה(?: האחרונה)? /.exec(q))) return months(6, m[0]);
    if ((m = / ב?ה?שנה האחרונה /.exec(q))) return months(12, m[0]);
    if ((m = / (?:השנה|מתחילת ה?שנה) /.exec(q))) return { ...months(+P.now().slice(5), m[0]), label: `מתחילת ${P.now().slice(0, 4)}` };
    if ((m = new RegExp(` (?:(?:מ|ב)?חודש )?[בלמש]?ה?(${MO})(?: (\\d{4}))? `).exec(q))) { let k = `${m[2] || P.now().slice(0, 4)}-${String(mon(m[1])).padStart(2, '0')}`; if (!m[2] && k > P.now()) k = P.shift(k, -12); return month(k, `ב${m[1]}`, m[0]); }
    if ((m = / (?:(?:מתחילת|עד סוף|בסוף|סוף) )?[בלמ]?ה?חודש(?: הזה| הנוכחי)? /.exec(q))) return month(P.now(), 'החודש', m[0]);
    return null;
  }
  const inTime = (r, t) => t.keys ? t.keys.includes(P.txKey(r)) : dOf(r) >= t.from && dOf(r) <= t.to;
  // לצד "בנובמבר" כתוב מאיזה תאריך עד איזה, כי החודש לא תמיד מתחיל ב-1
  const cap = t => t.key && P.start() !== 1 ? `${t.label} (${P.label(t.key)})` : t.label;
  const cut = (q, t) => t ? q.replace(t.text.trim(), ' ').replace(/\s+/g, ' ') : q;
  const wordsN = q => q.trim().split(' ').length;

  // ---------- על מה שואלים ----------
  const SYN = [
    [/^(סופר|סופרים|מכולת|מכולות)$/, /סופר|מרוכזות/, 'סופר'],
    [/^(אוכל|מזון|אכילה)$/, /סופר|מרוכזות|אוכל|מאפי/, 'אוכל (סופר, מאפייה ואוכל בחוץ)'],
    [/^(מסעדה|מסעדות)$/, /אוכל בחוץ/], [/^(מאפיה|מאפייה|לחם|מאפים)$/, /מאפי/],
    [/^(טלפון|טלפונים|נייד|ניידים|סלולר|סלולרי|פלאפון|פלאפונים)$/, /נייד/], [/^(אינטרנט|מחשב|מחשבים)$/, /מחשבים/],
    [/^(בגד|בגדים|נעל|נעליים|ביגוד|הנעלה)$/, /ביגוד/],
    [/^(שכירות|דירה|משכנתא)$/, /שכר דירה/], [/^(מעון|מעונות|מטפלת|גן|גנים)$/, /מטפלת|מעונות/],
    [/^(רופא|רופאים|תרופות|קופה|בריאות)$/, /קופת חולים/], [/^(ביטוח|ביטוחים)$/, /ביטוח/],
    [/^(צדקה|צדקות|תרומה|תרומות)$/, /צדקה|חברים|ערבים|סטלין|ברידער/, 'צדקה ותרומות'], [/^(מעשר|מעשרות|חומש)$/, /מעשר/],
    [/^(משכורת|משכורות|שכר)$/, /משכורת/], [/^(קצבה|קצבת|קצבאות)$/, /קצבת/], [/^(מנוי|מנויים)$/, /מנויים/],
    [/^(לימודים|שיעור|שיעורים|למידה)$/, /שיעורים/], [/^(מזומן|מזומנים)$/, /מזומן/]
  ];
  const STOP = new Set(('כמה מה מתי לאן איפה מאיפה איך האם למה מי איזה איזו אילו כל הכל הכול של על את עם אל זה זאת זו יש אין היה היתה הייתה היו יהיה תהיה יהיו אני אנחנו אתה לי לנו שלי שלנו שלך לך אותי אותנו עד מאז לא כן רק גם או כבר עוד עכשיו כרגע בערך סך סהכ יצא יצאו יצאה יוצא יוצאים הוצאתי הוצאנו הוצאת הוצאות הוצאה מוציא מוציאים להוציא נוציא בזבזנו בזבזתי שילמתי שילמנו משלם משלמים לשלם שולם נתנו נתתי עלה עלתה עולה עלו קניתי קנינו קנה קניה קנייה קניות לקנות ירד ירדו ירדה יורד יורדת נכנס נכנסה נכנסו נכנסים הכנסה הכנסות קיבלתי קיבלנו הרווחתי הרווחנו כסף שקל שקלים שח תנועה תנועות פעם פעמים פעולות פעולה חיוב חיובים עסקה עסקאות סכום סכומים בנק חשבון יתרה תראה תראי תגיד הראה תציג הצג תן רשימה רשימת פירוט אחרון אחרונה אחרונים אחרונות הפעם גדול גדולה גדולות יקר יקרה הכי הרבה יותר פחות ממוצע חודשי לעומת מול בהשוואה השוואה קטגוריה קטגוריות נשאר נשארו נשארה תקציב חריגה חרגנו חרגתי אפשר יכול יכולה יכולים מותר כדאי בכלל בדיוק היי שלום בבקשה תודה חנות חנויות עסק מקום הלך הלכו מגיע הגיע הגיעה הגיעו חודש יום ימים שבוע שנה מתחילת בין פלוס מינוס צריך צריכים רוצה נגיד בשביל עבור סוף היום אשראי כרטיס כרטיסים דרך טוב עשיתי עשינו ביצעתי בוצעו תחילת לפי אחד אחת בדרך').split(' '));
  const variants = w => { const l = [w]; let s = w; for (let i = 0; i < 3 && /^[ובלמהשכ]/.test(s) && s.length > 2; i++) { s = s.slice(1); l.push(s); } return l; };
  const isStop = w => variants(w).some(v => STOP.has(v)) || /^\d/.test(w) || w.length < 2;
  function who(q, t, h, side) {
    const txt = ' ' + cut(q, t).trim() + ' ', words = txt.trim().split(/\s+/).filter(Boolean);
    const cats = (h.rows.categories || []).filter(c => !side || (c.group === 'הכנסות') === (side === 'inc'));
    const wife = words.some(w => /^[ולבשמה]*אשתי$/.test(w));
    // שם מלא של קטגוריה
    const full = cats.filter(c => { const nm = norm(c.name).trim(); return nm.includes(' ') ? new RegExp(` [ובלמהש]{0,2}${nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} `).test(txt) : words.some(w => variants(w).includes(nm)) && !STOP.has(nm); });
    if (full.length && !(full.length === 1 && /^צדקה$/.test(full[0].name))) return { cats: full, name: full.map(c => c.name).join(', ') };
    // מילה נרדפת
    for (const w of words) for (const v of variants(w)) {
      const s = SYN.find(x => x[0].test(v));
      if (!s) continue;
      let l = cats.filter(c => s[1].test(c.name));
      if (/משכור/.test(v) && l.length > 1 && (wife || words.some(x => /^שלי$/.test(x)))) l = l.filter(c => /אשתי/.test(c.name) === wife);
      if (l.length) return { cats: l, name: l.length === 1 ? l[0].name : s[2] || l.map(c => c.name).join(', ') };
    }
    // מילה מתוך שם של קטגוריה
    const left = words.filter(w => !isStop(w));
    for (const w of left) for (const v of variants(w)) {
      const l = v.length < 2 ? [] : cats.filter(c => c.name.split(/[\s\/\-]+/).some(x => x === v && !STOP.has(x)));
      if (l.length) return { cats: l, name: l.map(c => c.name).join(', ') };
    }
    if (!left.length) return null;
    // בית עסק: מילים מתוך התיאור של התנועה
    const clean = s => ' ' + String(s || '').replace(/["'״׳]/g, '').replace(/[().,\-\/]/g, ' ').toLowerCase() + ' ';
    let cur = (h.rows.tx || []).map(r => [r, clean(r.desc) + clean(r.notes)]);
    const used = [];
    for (const w of left) for (const v of variants(w.toLowerCase())) {
      if (v.length < 2) continue;
      const m = cur.filter(([, d]) => d.includes(' ' + v + (v.length < 4 ? ' ' : '')));
      if (m.length) { cur = m; used.push(v); break; }
    }
    if (!used.length) return { none: true, name: left.join(' ') };
    return { ids: new Set(cur.map(x => x[0].id)), name: used.join(' '), shop: true };
  }
  const isFor = (r, w) => !w || (w.ids ? w.ids.has(r.id) : w.cats.some(c => c.id === r.category));

  // ---------- סכומים ----------
  const pick = (h, t, w, side) => (h.rows.tx || []).filter(r => (!side || (r.kind === 'הכנסה') === (side === 'inc')) && inTime(r, t) && isFor(r, w));
  const total = l => l.reduce((a, r) => a + (LazyApp.counted(r) ? num(r.amount) : 0), 0);
  const byDate = l => [...l].sort((a, b) => dOf(b).localeCompare(dOf(a)));
  const title = r => String(r.desc || 'בלי תיאור').replace(/\(?תאריך ערך[\s\S]*$/, '').trim() || 'בלי תיאור';
  const rowsOf = (l, max = 6) => l.slice(0, max).map(r => ({ l: title(r), s: `${dayName(dOf(r))}, ${dm(dOf(r))}${LazyApp.counted(r) ? '' : ' · ' + r.count}`, v: (r.kind === 'הכנסה' ? '+' : '−') + abs(num(r.amount)), c: r.kind === 'הכנסה' ? 'pos' : '', href: '#/t/tx/' + r.id }));
  const cnt = (n, one, many) => n === 1 ? one : `${n} ${many}`;
  // כמה נשאר בחודש טיפוסי: האמצעי מתוך 6 החודשים הקודמים, כדי שחודש אחד חריג לא יטה את התשובה
  const avgLeft = h => { const a = [1, 2, 3, 4, 5, 6].map(n => { const t = { keys: [P.shift(P.now(), -n)] }; return [total(pick(h, t, null, 'inc')), total(pick(h, t, null, 'exp'))]; }).filter(x => x[0] > 0 && x[1] > 0).map(x => x[0] - x[1]).sort((x, y) => x - y), m = a.length >> 1; return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : 0; };
  const bankOf = h => h.settings.bank_balance && typeof h.settings.bank_balance.amount === 'number' ? h.settings.bank_balance : null;
  const upcoming = (h, till) => Object.entries(h.settings.card_upcoming || {}).filter(([, x]) => x && x.sum > 0.5 && new Date(x.date) > new Date() && (!till || new Date(x.date) <= till)).map(([n, x]) => ({ n, ...x }));
  const balAt = (b, d) => { if (d >= iso(day0())) return { v: b.amount, d: iso(day0()) }; const k = Object.keys(b.days || {}).sort().filter(x => x <= d).pop(); return k ? { v: b.days[k], d: k } : null; };

  // כמה כסף צפוי להישאר בסוף החודש. לא לפי קצב כללי, אלא לפי מה שבאמת נכנס ויצא
  // באותם ימים (ממחר ועד סוף החודש) בכל אחד מ-3 החודשים הקודמים. לפי תאריך התנועה, כי זה הכסף שבבנק
  function outlook(h) {
    const f = LazyApp.forecast(h), b = bankOf(h), s = l => l.reduce((a, x) => a + x.amount, 0), cur = P.now(), left = Math.max(1, f.dT - f.dE);
    const cat = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c])), FIX = ['הוצאות קבועות', 'מעשרות וצדקה'];
    const wins = [1, 2, 3].map(n => { const r = P.range(P.shift(cur, -n)), a = new Date(r.from); a.setHours(12); a.setDate(a.getDate() + f.dE); return { from: iso(a), to: iso(r.to), inc: {}, fix: {}, soft: 0, n: 0 }; });
    for (const r of h.rows.tx || []) {
      if (!LazyApp.counted(r)) continue;
      const w = wins.find(x => dOf(r) >= x.from && dOf(r) <= x.to), a = num(r.amount), c = cat[r.category];
      if (!w) continue;
      w.n++;
      if (r.kind === 'הכנסה') { if (c) w.inc[c.id] = (w.inc[c.id] || 0) + a; } else if (c && FIX.includes(c.group)) w.fix[c.id] = (w.fix[c.id] || 0) + a; else if (a < 800) w.soft += a; // קנייה גדולה חד-פעמית לא נחשבת כהרגל
    }
    const W = wins.filter(x => x.n), nm = id => (cat[id] || {}).name || '';
    let inn = f.incMiss, fix = f.fixMiss, varr = f.remVar;
    if (W.length >= 2) {
      const ids = k => [...new Set(W.flatMap(x => Object.keys(x[k])))], vals = (k, id) => W.map(x => x[k][id] || 0);
      // הכנסה: רק אם הגיעה גם בחודש שעבר וגם בעוד חודש, ולפי הסכום הנמוך. הוצאה קבועה: לפי הממוצע
      if (b) inn = ids('inc').map(id => ({ name: nm(id), v: vals('inc', id) })).filter(x => x.v[0] > 0 && x.v.filter(v => v > 0).length >= 2).map(x => ({ name: x.name, amount: Math.min(...x.v.filter(v => v > 0)) }));
      const seen = ids('fix').map(id => ({ name: nm(id), v: vals('fix', id) })).filter(x => x.v.filter(v => v > 0).length >= 2).map(x => ({ name: x.name, amount: x.v.reduce((a, v) => a + v, 0) / W.length }));
      fix = [...seen, ...f.fixMiss.filter(x => !seen.some(y => y.name === x.name))];
      varr = W.reduce((a, x) => a + x.soft, 0) / W.length;
    }
    const up = b ? upcoming(h, P.range(cur).to).reduce((a, x) => a + x.sum, 0) : 0, fixed = s(fix) + up;
    return { f, b, inn: s(inn), inL: inn, fixL: fix, fixed, varr, end: (b ? b.amount : f.income - f.spent) + s(inn) - fixed - varr, left };
  }
  const lookRows = o => [
    o.b ? { l: 'בבנק עכשיו', v: F(o.b.amount) } : { l: 'נשאר מההכנסות עד עכשיו', v: F(o.f.income - o.f.spent) },
    o.inn > 0.5 && { l: 'עוד צפוי להיכנס', s: o.inL.map(x => x.name).join(', '), v: '+' + abs(o.inn), c: 'pos' },
    o.fixed > 0.5 && { l: 'עוד צפוי לרדת', s: o.fixL.map(x => x.name).join(', ') || 'אשראי', v: '−' + abs(o.fixed) },
    o.varr > 0.5 && { l: 'קניות ושוטף', s: `${cnt(o.left, 'יום אחד', 'ימים')}, לפי 3 החודשים הקודמים`, v: '−' + abs(o.varr) }
  ].filter(Boolean);
  const why = o => `זו הערכה, לפי מה שבאמת נכנס ויצא בסוף כל אחד מ-3 החודשים הקודמים.${o.b && Math.abs(o.end - o.f.end) > 200 ? ` במסך הבית מופיע צפי אחר, ${F(o.f.end)}, כי שם החישוב הוא לפי קצב כללי.` : ''}`;

  const ALF = { שלושת: 3, ארבעת: 4, חמשת: 5, ששת: 6, שבעת: 7, שמונת: 8, תשעת: 9, עשרת: 10 };
  const PAYS = / ב? ?(\d+|[א-ת]+) תשלומים /;
  const payN = q => { const m = PAYS.exec(q); return m ? Math.min(60, +m[1] || NUM[m[1]] || NUM[m[1].replace(/^ב/, '')] || 0) : 0; };
  function priceOf(q, t) {
    const s = cut(q, t).replace(PAYS, ' ').replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, ' ');
    let m;
    if ((m = / ב?([א-ת]+) (?:אלף|אלפים) /.exec(s)) && ALF[m[1].replace(/^ב/, '')]) return ALF[m[1].replace(/^ב/, '')] * 1000;
    if (/ [בכ]?אלפיים /.test(s)) return 2000;
    if ((m = /(\d+(?:\.\d+)?) אלף/.exec(s))) return +m[1] * 1000;
    if (/ [בכ]?אלף /.test(s)) return 1000;
    if ((m = /(\d+(?:\.\d+)?) ?(?:₪|שקל|שח)/.exec(s) || /₪ ?(\d+(?:\.\d+)?)/.exec(s))) return +m[1];
    const l = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(x => x >= 10);
    return l.length ? Math.max(...l) : 0;
  }
  const itemOf = (q, t) => {
    const m = /(?:לקנות|לרכוש|להזמין|להחליף|להרשות לעצמ[א-ת]+|כסף ל|נקנה|אקנה|(?=לטוס|לנסוע)) ?(.+)$/.exec(cut(q, t).trim());
    if (!m) return '';
    if (/^(?:לטוס|לנסוע)/.test(m[1])) return 'הנסיעה';
    return (' ' + m[1] + ' ').replace(PAYS, ' ').replace(/ ?ב? ?₪? ?\d[\d.]*.*$/, ' ').replace(/ ב?(?:אלפיים|אלף|[א-ת]+ת (?:אלפים|אלף)).*$/, ' ')
      .replace(/ (?:שעולה|שעולים|במחיר|בסך|עכשיו|בערך|או לא|בלי|כבר|של|ב|היום|לי|לנו|לעצמי) /g, ' ').replace(/^ (?:את|איזה|איזו) /, ' ').trim().slice(0, 40);
  };

  // ---------- "אפשר לקנות?" ----------
  function afford(h, c) {
    const o = outlook(h), g = num(h.settings.save_goal), avg = avgLeft(h), it = E(c.item || ''), keep = { ctx: { kind: 'afford', ...c } }, link = { href: '#/x/budget', t: 'לתקציב' };
    if (!o.f.hasHistory && !o.b) return { t: 'עוד אין מספיק נתונים כדי לענות. אחרי חודש של תנועות אוכל לחשב.' };
    if (!c.price) {
      const room = o.end - (o.end > g ? g : 0);
      return { t: `${room > 0 ? `עד סוף החודש אפשר להוציא על משהו מיוחד עד ${F(Math.floor(room / 10) * 10)}, בלי להיכנס למינוס${g && o.end > g ? ' ובלי לפגוע ביעד החיסכון' : ''}.` : `החודש צפוף: בסוף החודש צפוי ${o.b ? 'בבנק ' : ''}${F(o.end)}.`}<br><b>מה המחיר${it ? ` של ${it}` : ''}?</b> כתוב לי סכום ואבדוק בדיוק.`, rows: lookRows(o), ctx: { kind: 'afford', ...c }, chips: ['500 ₪', '1,500 ₪', '3,000 ₪'] };
    }
    const p = c.price;
    if (c.pays > 1) {
      const m = p / c.pays, fits = avg - g >= m;
      return { tone: fits ? 'ok' : 'warn', head: fits ? 'כן, בתשלומים זה אפשרי' : 'גם בתשלומים זה לא נכנס', t: `${cnt(c.pays, 'תשלום אחד', 'תשלומים')} של ${F(m)} לחודש. ${avg > 0 ? `בחודש טיפוסי נשארים לכם ${F(avg)}.` : `בחודש טיפוסי יוצאים לכם ${F(-avg)} יותר ממה שנכנס, אז כל תשלום נוסף מגדיל את המינוס.`}${fits && o.end < 0 ? ' החודש הזה עצמו צפוף, אז כדאי שהתשלום הראשון ירד בחודש הבא.' : ''}`, note: `לפי 6 החודשים הקודמים.${fits ? ' כדאי לוודא שהתשלומים בלי ריבית.' : ''}`, chips: fits ? [] : ['איך אפשר לחסוך?'], ...keep, link };
    }
    if (c.next) {
      const n = avg + Math.min(0, o.end) - g, fits = n >= p;
      return { tone: fits ? 'ok' : 'warn', head: fits ? 'כן, בחודש הבא זה נראה אפשרי' : 'גם בחודש הבא זה צפוף', t: `בחודש טיפוסי ${avg >= 0 ? `נשארים לכם ${F(avg)}` : `חסרים לכם ${F(-avg)}`}${o.end < 0 ? `, ומהחודש הזה צפוי מינוס של ${F(-o.end)}` : ''}. המחיר הוא ${F(p)}.`, note: 'לפי 6 החודשים הקודמים.', ...keep, chips: fits ? [] : ['ואם ב-10 תשלומים?', 'איך אפשר לחסוך?'], link };
    }
    const after = o.end - p, rows = [...lookRows(o), { l: c.item || 'הקנייה', v: '−' + abs(p) }, { l: 'יישאר בסוף החודש', v: F(after), c: after < 0 ? 'neg tot' : 'tot' }];
    if (after >= g) return { tone: 'ok', head: 'כן, אפשר', t: `גם אחרי קנייה ב-${F(p)}, בסוף החודש עוד צפוי להישאר ${F(after)}.${o.b && o.b.amount < p ? ' אבל כרגע אין מספיק בבנק, אז כדאי לחכות שייכנס כסף.' : ''}`, rows, note: why(o), ...keep, link };
    if (after >= 0) return { tone: 'warn', head: 'אפשר, אבל זה פוגע ביעד החיסכון', t: `בסוף החודש יישארו ${F(after)}, והיעד שלכם הוא ${F(g)}.`, rows, note: why(o), ...keep, link };
    const pool = o.end + o.varr - g;
    if (p <= 300 && p <= pool * 0.1) return { tone: 'warn', head: 'אפשר, על חשבון משהו אחר', t: `החודש צפוף, אבל ${F(p)} זה סכום קטן. עד סוף החודש יש בערך ${F(pool / o.left)} ליום לקניות, אז אם מוותרים על קנייה אחרת זה מסתדר.`, rows, note: why(o), ...keep, link };
    const mo = avg > 0 ? Math.ceil((p - o.end) / avg) : 0;
    return { tone: 'bad', head: o.end < 0 ? 'עדיף לא החודש' : 'לא החודש', t: (o.end < 0 ? `גם בלי הקנייה, בסוף החודש צפוי ${F(o.end)}. עם קנייה של ${F(p)} זה יגיע ל-${F(after)}.` : `יחסרו ${F(p - o.end)}: צפוי להישאר ${F(o.end)}, והמחיר ${F(p)}.`) + (mo && mo <= 24 ? ` בחודש טיפוסי נשארים לכם ${F(avg)}, אז אפשר לקנות בעוד בערך ${cnt(mo, 'חודש', 'חודשים')}.` : avg <= 0 ? ' גם בחודש טיפוסי יוצא יותר ממה שנכנס, אז כדאי קודם לפנות לזה מקום בתקציב.' : ''), rows, note: why(o), chips: ['ואם ב-10 תשלומים?', 'ובחודש הבא?', 'איך אפשר לחסוך?'], ...keep, link };
  }

  function sum(h, t, w, side) {
    const l = byDate(pick(h, t, w, side)), c = l.filter(LazyApp.counted), inc = side === 'inc', name = w ? ` ${inc ? 'מ' : 'על '}${E(w.name)}` : '';
    const ctx = { q: 1, base: `כמה ${inc ? 'נכנס' : 'יצא'}${w ? ` ${inc ? 'מ ' : 'על '}${w.name}` : ''}`, side, t };
    if (!c.length) {
      const last = w ? byDate((h.rows.tx || []).filter(r => isFor(r, w) && dOf(r) <= iso(day0())))[0] : null;
      return { t: `${cap(t)} לא ${inc ? 'נכנס' : 'יצא'} כלום${name}.`, rows: last ? [{ l: 'הפעם האחרונה', s: dm(dOf(last)), v: F(num(last.amount)) }] : [], note: t.point && t.from === iso(day0()) && h.settings.bank_last_sync ? 'תנועות מהבנק ומהכרטיסים נכנסות כל כמה שעות, אז ייתכן שקנייה מהיום עוד לא הגיעה.' : '', ctx };
    }
    const prev = t.key ? total(pick(h, { keys: [P.shift(t.key, -1)] }, w, side)) : 0;
    return { t: `${cap(t)} ${inc ? 'נכנסו' : 'יצאו'} ${F(total(l))}${name}, ב${cnt(c.length, 'תנועה אחת', 'תנועות').replace(/^(\d)/, '-$1')}.`, rows: prev ? [{ l: 'בחודש שלפניו', s: P.label(P.shift(t.key, -1)), v: F(prev) }] : [], more: rowsOf(c, 40), link: w && w.cats && w.cats.length === 1 ? { href: '#/t/categories/' + w.cats[0].id, t: 'לקטגוריה' } : { href: '#/t/tx', t: 'לתנועות' }, ctx };
  }

  // ---------- סוגי השאלות ----------
  const EX = ['אפשר לקנות החודש מייבש?', 'כמה היה בבנק לפני שבוע?', 'כמה תנועות היו מתחילת השבוע?', 'כמה יצא על סופר החודש?', 'על מה יצא הכי הרבה?', 'כמה מותר להוציא היום?'];
  const miss = () => ({ miss: true, t: 'לא הצלחתי להבין את השאלה. אפשר לנסח אותה קצת אחרת, או לבחור אחת מאלה:', chips: EX });
  function answer(raw, h, ctx) {
    const q = norm(raw), has = re => re.test(q), t = when(q), today = iso(day0());
    const month = when(' החודש '), base = { q: 1 };
    const SPEND = / ו?ש?(?:יצא|יוצא|הוצאנו|הוצאתי|הוצאת|שילמ|עלה|עלו|עלתה|ירד|קנינו|קניתי|בזבז|נתנו|נתתי)/, IN = /נכנס(?! למינוס)|הכנסות|הכנסה|הרוו?ח|קיבלנו|קיבלתי|משכור|קצב[הת]/;
    const buy = has(/ ו?(?:לקנות|לרכוש|להזמין|להרשות|נקנה|אקנה|להחליף|לטוס|לנסוע) |מספיק כסף ל|יש לי כסף ל|יש לנו כסף ל/) || (has(/אפשר|יכול|מותר|כדאי/) && has(/להוציא|לשלם/) && priceOf(q, t) > 0);

    if (!q.trim()) return miss();
    if (has(/^ (?:היי|הי|שלום|אהלן|בוקר טוב|ערב טוב|מה נשמע|מה שלומך)[א-ת ]{0,12} $/)) return { t: 'שלום! אפשר לשאול אותי על הכסף שלכם. לדוגמה:', chips: EX };
    if (has(/^ (?:תודה|מעולה|יופי|אחלה|סבבה|פצצה)[א-ת ]{0,10} $/)) return { t: 'בשמחה. יש עוד שאלה?' };
    if (has(/מה אתה (?:יודע|יכול)|מה אפשר לשאול|^ עזרה $|דוגמאות| מי אתה /)) return { t: 'אני יודע לענות על קניות, יתרה בבנק, תנועות, קטגוריות, חנויות, תקציב, מעשר, חובות וחגים. לדוגמה:', chips: [...EX, 'כמה נשאר לסופר?', 'מתי נכנסה המשכורת?', 'כמה מעשר נשאר?', 'מי חייב לנו?'] };

    // המשך של שאלה קודמת
    const qf = q.replace(/^ (?:ומה עם|מה עם|ומה|וכמה|ואם) /, ' ').replace(/^ ו(?=[א-ת])/, ' '), tf = when(qf);
    if (ctx && ctx.kind === 'afford' && !buy && wordsN(q) <= 6 && !has(/כמה| מתי |יתרה/)) {
      const p = priceOf(q, t), n = payN(q);
      if (n && (p || ctx.price)) return afford(h, { ...ctx, pays: n, next: false, price: p || ctx.price });
      if (tf && tf.next && ctx.price) return afford(h, { ...ctx, next: true, pays: 0 });
      if (p) return afford(h, { ...ctx, price: p, pays: 0, next: false });
    }
    if (ctx && ctx.q && has(/^ (?:ו|מה עם )/) && wordsN(q) <= 6 && !has(SPEND) && !has(/יתרה|תקציב|מעשר|בנק/)) {
      const t2 = tf, w2 = who(qf, t2, h, ctx.side);
      if (t2 && !w2) return answer(ctx.base + ' ' + t2.text.trim(), h, null);
      if (w2 && !w2.none) return sum(h, t2 || ctx.t || month, w2, ctx.side || 'exp');
    }
    if (buy) return afford(h, { item: itemOf(q, t), price: priceOf(q, t), pays: payN(q), next: !!(t && t.next) });

    // כמה מותר להוציא
    if (has(/(?:אפשר|מותר|יכול|יכולים|יכולה|נשאר)(?: [א-ת]+){0,2} (?:להוציא|לבזבז)/) && !has(/ על /)) {
      const o = outlook(h), g = num(h.settings.save_goal), room = o.end + o.varr - g;
      if (room <= 0) return { tone: 'bad', head: 'רק מה שהכרחי', t: `אחרי התשלומים הקבועים לא נשאר כסף פנוי עד סוף החודש${g ? ', אם רוצים לעמוד ביעד החיסכון' : ''}.`, rows: lookRows(o).filter(x => x.l !== 'קניות ושוטף'), chips: ['איך אפשר לחסוך?'] };
      const td = total(pick(h, when(' היום '), null, 'exp'));
      return { t: `בערך ${F(room / o.left)} ליום. עד סוף החודש זה יוצא ${F(room)} לקניות ולשוטף.${td ? ` היום כבר יצאו ${F(td)}.` : ''}`, rows: lookRows(o).filter(x => x.l !== 'קניות ושוטף'), note: `בדרך כלל יוצאים בימים האלה ${F(o.varr / o.left)} ליום.${o.b ? ' חישבתי לפי הכסף שבאמת בבנק, ולכן זה יכול להיות שונה מהעצה שבמסך הבית.' : ''}` };
    }

    // מעשר, חובות, עצות, מיון
    if (has(/מעשר|חומש/) && LazyApp.maaser && !has(SPEND) && !has(/הפרשנו|הפרשתי/)) {
      const m = LazyApp.maaser.calc(h);
      return { t: m.toGive > 0.5 ? `נשאר להפריש ${F(m.toGive)}.` : m.toGive < -0.5 ? `הכול מופרש, ויש לכם יתרת זכות של ${F(-m.toGive)}.` : 'הכול מופרש. לא נשאר כלום להפריש.', rows: m.expTotal ? [{ l: 'לפני מה שעוד צפוי לרדת', v: F(m.balance) }, ...m.expected.map(x => ({ l: x.name, s: x.day ? `צפוי ב-${x.day} לחודש` : 'צפוי לרדת', v: '−' + abs(x.amount) }))] : [], link: { href: '#/x/maaser', t: 'למסך המעשר' } };
    }
    if (has(/חייב/)) {
      const o = {};
      for (const r of h.rows.tx || []) { const s = r.count === 'חייבים לנו' ? 1 : r.count === 'החזר שקיבלנו' ? -1 : 0; if (s) { const n = r.owed_by || 'בלי שם'; o[n] = (o[n] || 0) + s * num(r.amount); } }
      const l = Object.entries(o).filter(x => x[1] > 0.5).sort((a, b) => b[1] - a[1]);
      return { t: l.length ? `חייבים לכם ${F(l.reduce((a, x) => a + x[1], 0))}.` : 'כרגע אף אחד לא חייב לכם.', rows: l.map(([n, v]) => ({ l: n, v: F(v) })), link: { href: '#/x/owed', t: 'למסך "חייבים לנו"' } };
    }
    if (has(/לחסוך|חיסכון|עצה|עצות|ייעוץ|יעוץ|להתייעל|לצמצם|לקצץ|מה כדאי/)) {
      const a = LazyApp.advice(h).filter(x => x.k !== 'sort');
      return a.length ? { t: 'זה מה שאני רואה בנתונים החודש:', rows: a.map(x => ({ l: x.title, s: x.text, href: x.id ? '#/t/categories/' + x.id : '' })), link: { href: '#/x/subs', t: 'לבדוק תשלומים קבועים' } } : { tone: 'ok', head: 'המצב טוב', t: 'לא מצאתי החודש חריגה שכדאי לטפל בה.', link: { href: '#/x/subs', t: 'לבדוק תשלומים קבועים' } };
    }
    if (has(/מחכ(?:ה|ות)|לא ממוינ|בלי קטגוריה|למיין/)) {
      const l = byDate((h.rows.tx || []).filter(r => !r.category && LazyApp.counted(r) && inTime(r, t || month)));
      return { t: l.length ? `${(t || month).label} ${cnt(l.length, 'תנועה אחת מחכה', 'תנועות מחכות')} לקטגוריה.` : 'הכול ממוין.', rows: rowsOf(l), link: l.length ? { href: '#/x/sort', t: 'למיון מהיר' } : null };
    }

    // כרטיסי אשראי
    if (has(/אשראי|כרטיס|ישראכרט| ב?כאל | ב?מקס /)) {
      if (has(/צפוי|יירד|הבא|קרוב| ו?מתי /)) { const u = upcoming(h); return { t: u.length ? `החיוב הבא: ${F(u.reduce((a, x) => a + x.sum, 0))}.` : 'אין כרגע חיוב אשראי עתידי שהחברה מראה.', rows: u.map(x => ({ l: LazyApp.cardName(x.n, x.account), s: `ב-${dm(iso(new Date(x.date)))}`, v: '−' + abs(x.sum) })), note: 'כרטיסי דיירקט יורדים מהבנק מיד, ולכן הם לא מופיעים כאן.' }; }
      const tt = t || month, g = {}, only = has(/ישראכרט/) ? /ישראכרט/ : has(/ ב?כאל /) ? /כאל/ : has(/ ב?מקס /) ? /מקס/ : null;
      for (const r of pick(h, tt, null, 'exp')) { const n = LazyApp.cardOf(r); if (n && LazyApp.counted(r) && (!only || only.test(r.account || ''))) { const x = g[n] || (g[n] = { s: 0, n: 0, a: r.account }); x.s += num(r.amount); x.n++; } }
      const l = Object.entries(g).sort((a, b) => b[1].s - a[1].s);
      return { t: l.length ? `${cap(tt)} יצאו בכרטיסים ${F(l.reduce((a, x) => a + x[1].s, 0))}.` : `לא מצאתי הוצאות בכרטיס ${tt.label}.`, rows: l.map(([n, x]) => ({ l: LazyApp.cardName(n, x.a), s: cnt(x.n, 'קנייה אחת', 'קניות'), v: F(x.s) })), link: { href: '#/t/tx', t: 'לתנועות' } };
    }

    // יתרה בבנק
    const B = bankOf(h), endQ = has(/סוף ה?חודש|צפי|צפוי|נסיים|נגמור/), bankCtx = { q: 1, base: 'כמה היה בבנק' };
    if (has(/(?:י|א|נ)י?כנס למינוס|נהיה במינוס/) || (endQ && !has(SPEND))) {
      const o = outlook(h);
      return { tone: o.end < 0 ? 'bad' : 'ok', head: o.end < 0 ? 'צפוי מינוס' : 'צפוי להישאר בפלוס', t: `${o.b ? 'בסוף החודש צפוי בבנק' : 'הצפי לסוף החודש'}: ${F(o.end)}.`, rows: lookRows(o), note: why(o), chips: ['איך אפשר לחסוך?', 'כמה מותר להוציא היום?'] };
    }
    if (has(/יתרה|יתרת|עו ?ש |מצב ה?ב?(?:בנק|חשבון)| ב?ה?מינוס |כמה כסף (?:יש|היה|נשאר)|(?:היה|היו|יש|היתה|הייתה|נשאר|נשארו)(?: [א-ת]+)? [בה]?(?:בנק|חשבון)|^ (?:כמה )?ב?ה?(?:בנק|חשבון) /) && !has(IN) && !has(SPEND)) {
      if (!B) return { t: 'הבנק עוד לא מחובר, אז אני לא רואה יתרה.', link: { href: '#/settings', t: 'להגדרות' } };
      const days = B.days || {}, first = Object.keys(days).sort()[0], neg = v => v < 0 ? 'neg' : '';
      if (has(/הכי נמוכ|הכי גבוה|מינימום|מקסימום|שיא/) || (has(/מינוס/) && has(/היינו|היה|היתה|הייתה|היו|ימים/) && !(t && t.point))) {
        const tt = t || month, l = Object.entries(days).filter(([d]) => d >= tt.from && d <= tt.to).sort((a, b) => a[1] - b[1]);
        if (!l.length) return { t: `אין לי יתרות שמורות ${tt.label}.` };
        const lo = l[0], hi = l[l.length - 1], n = l.filter(x => x[1] < 0).length;
        return { t: has(/במינוס/) ? (n ? `${cap(tt)} החשבון היה במינוס ${cnt(n, 'יום אחד', 'ימים')}.` : `${cap(tt)} החשבון לא היה במינוס.`) : `${cap(tt)}: הכי נמוך ${F(lo[1])}, הכי גבוה ${F(hi[1])}.`, rows: [{ l: 'הכי נמוך', s: `${dayName(lo[0])}, ${dm(lo[0])}`, v: F(lo[1]), c: neg(lo[1]) }, { l: 'הכי גבוה', s: `${dayName(hi[0])}, ${dm(hi[0])}`, v: F(hi[1]) }, { l: 'עכשיו', v: F(B.amount) }], note: 'לפי היתרה בסוף כל יום.' };
      }
      if (t && !t.next && t.from < today && (t.point || t.key !== P.now() || has(/תחילת/))) {
        const a = balAt(B, t.from), z = balAt(B, t.to);
        if (!a) return { t: `היתרות שמורות אצלי רק מ-${first ? dm(first) : 'היום'}, אז אני לא יודע מה היה ${E(t.label)}.`, ctx: bankCtx };
        const ch = B.amount - a.v, done = t.to < today;
        return t.point ? { t: `${cap(t)} היו בבנק ${F(a.v)}.`, rows: [{ l: 'עכשיו', v: F(B.amount), c: neg(B.amount) }, { l: 'ההפרש', v: (ch >= 0 ? '+' : '−') + abs(ch), c: ch >= 0 ? 'pos' : 'neg' }], note: 'לפי היתרה בסוף היום.', ctx: bankCtx }
          : { t: `${cap(t)}: בהתחלה היו בבנק ${F(a.v)}, ${done ? 'ובסוף' : 'ועכשיו'} ${F(z.v)}.`, rows: [{ l: 'בהתחלה', s: dm(a.d), v: F(a.v), c: neg(a.v) }, { l: done ? 'בסוף' : 'עכשיו', s: dm(z.d), v: F(z.v), c: neg(z.v) }], note: 'לפי היתרה בסוף כל יום.', ctx: bankCtx };
      }
      const u = upcoming(h).reduce((a, x) => a + x.sum, 0), at = new Date(B.at);
      return { t: `בבנק יש עכשיו ${F(B.amount)}.${u ? ` אחרי חיוב האשראי הקרוב יישארו ${F(B.amount - u)}.` : ''}`, note: `עודכן ב-${dm(iso(at))} בשעה ${at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}.`, chips: ['כמה היה בבנק לפני שבוע?', 'כמה יהיה בסוף החודש?'], ctx: bankCtx };
    }

    // חגים והוצאות שנתיות
    if (has(/פסח|סוכות|פורים|חנוכה|תשרי|ראש השנה|חגים| ה?חג |שנתיות/) && !has(SPEND)) {
      const l = (h.rows.yearly || []).filter(y => y.when && y.when >= today).sort((a, b) => a.when.localeCompare(b.when)), f = l.filter(y => q.trim().split(' ').some(w => !isStop(w) && variants(w).some(v => v.length > 2 && `${y.name} ${y.season}`.includes(v)))), s = f.length ? f : l.slice(0, 4);
      if (s.length) return { t: f.length ? 'זה מה שרשום אצלכם:' : 'ההוצאות השנתיות הקרובות:', rows: s.map(y => ({ l: y.name, s: `${y.season ? y.season + ' · ' : ''}${dm(y.when)} · בעוד ${Math.round((new Date(y.when) - new Date()) / 864e5)} ימים`, v: num(y.target) || num(y.expected) ? F(num(y.target) || num(y.expected)) : 'חסר סכום' })), link: { href: '#/t/yearly', t: 'למעגל השנה' } };
    }
    // תשלומים קבועים
    if (has(/תשלומים ה?קבועים|הורא(?:ות|ת) קבע|התייקר/) || (has(/מנויים/) && !has(SPEND))) {
      const l = LazyApp.subs(h).filter(x => (h.settings.sub_marks || {})[x.key] !== 'hide'), up = l.filter(x => x.up);
      if (has(/התייקר/)) return { t: up.length ? `${cnt(up.length, 'תשלום אחד התייקר', 'תשלומים התייקרו')} לאחרונה:` : 'לא מצאתי תשלום קבוע שהתייקר.', rows: up.map(x => ({ l: x.name, s: `היה ${abs(x.up.was)}`, v: F(x.up.now) })), link: { href: '#/x/subs', t: 'לתשלומים קבועים' } };
      return { t: `התשלומים הקבועים שלכם הם בערך ${F(l.reduce((a, x) => a + x.month, 0))} לחודש.`, rows: [...l].sort((a, b) => b.month - a.month).slice(0, 7).map(x => ({ l: /^העברה/.test(x.name) ? x.c.name : x.name, s: x.c.name, v: F(x.month) })), link: { href: '#/x/subs', t: `לכל ${l.length} התשלומים` } };
    }

    // תקציב
    const cats = (h.rows.categories || []).filter(c => EXP.includes(c.group)), bud = c => num(c.target) || num(c.now), tk = t && t.key ? t : month;
    if (has(/חרג|חריג|מעל התקציב/)) {
      const l = cats.map(c => ({ c, u: total(pick(h, tk, { cats: [c] }, 'exp')), b: bud(c) })).filter(x => x.b && x.u > x.b + 0.5).sort((a, b) => (b.u - b.b) - (a.u - a.b));
      return { t: l.length ? `${cap(tk)} ${cnt(l.length, 'קטגוריה אחת מעל התקציב', 'קטגוריות מעל התקציב')}:` : `${cap(tk)} אין חריגות מהתקציב.`, rows: l.map(x => ({ l: x.c.name, s: `${abs(x.u)} מתוך ${abs(x.b)}`, v: '+' + abs(x.u - x.b), c: 'neg', href: '#/t/categories/' + x.c.id })), link: { href: '#/x/budget', t: 'לתקציב' } };
    }
    if (has(/נשאר|תקציב/)) {
      const w = who(q, t, h, 'exp'), W = w && w.cats ? w : null, b = (W ? W.cats : cats).reduce((a, c) => a + bud(c), 0), u = total(pick(h, tk, W, 'exp'));
      const rows = [{ l: 'התקציב', v: F(b) }, { l: 'יצא עד עכשיו', v: F(u) }];
      if (W) {
        const link = { href: '#/t/categories/' + W.cats[0].id, t: 'לקטגוריה' }, c2 = { ...base, base: `כמה יצא על ${W.name}`, side: 'exp' };
        return !b ? { t: `ל${E(W.name)} אין תקציב מוגדר. ${cap(tk)} יצאו ${F(u)}.`, link, ctx: c2 } : u > b ? { tone: 'bad', head: 'התקציב נגמר', t: `ב${E(W.name)} יש חריגה של ${F(u - b)}.`, rows, link, ctx: c2 } : { t: `ל${E(W.name)} נשארו ${F(b - u)}.`, rows, link, ctx: c2 };
      }
      if (!w || !w.none) return b ? { t: u > b ? `התקציב נגמר, ויש חריגה של ${F(u - b)}.` : `נשארו ${F(b - u)} מהתקציב.`, rows, note: 'זה מול התקציב שהגדרתם, לא מול הכסף בבנק.', link: { href: '#/x/budget', t: 'לתקציב' }, chips: ['כמה יש בבנק?', 'איפה חרגנו?'] } : { t: 'עוד לא הוגדר תקציב.', link: { href: '#/x/budget-plan', t: 'להגדיר בלחיצה אחת' } };
    }

    // מכאן: שאלות על תנועות
    const side = has(IN) && !has(SPEND) ? 'inc' : has(SPEND) || has(/הוצאות|הוצאה|קניות|קניה|קנייה|הפרשנו|הפרשתי/) ? 'exp' : '', S = side || 'exp';
    let w = who(q, t, h, side);
    if (side && (!w || w.none || w.shop)) { const x = who(q, t, h, ''); if (x && x.cats) w = x; }
    if (w && w.none) return side || has(/תנוע| ו?מתי |פעמים/) ? { t: `לא מצאתי תנועות של "${E(w.name)}". אפשר לכתוב את השם כמו שהוא מופיע בחשבון, או שם של קטגוריה.`, chips: ['על מה יצא הכי הרבה?', 'מה אתה יודע?'] } : miss();
    if (!side && w && w.cats && w.cats.some(c => c.group !== 'הכנסות') && w.cats.some(c => c.group === 'הכנסות')) { const l = w.cats.filter(c => c.group !== 'הכנסות'); w = { cats: l, name: l.map(c => c.name).join(', ') }; }
    const of = w ? ` של ${E(w.name)}` : '', pre = w ? E(w.name) + ': ' : '', tt = t || month;

    if (has(/ ו?מתי |הפעם האחרונה|תנועה האחרונה|קנ?י?יה האחרונה/)) {
      const l = byDate((h.rows.tx || []).filter(r => dOf(r) <= today && isFor(r, w) && (!side || (r.kind === 'הכנסה') === (side === 'inc')) && (!t || inTime(r, t))));
      return l.length ? { t: `${pre}הפעם האחרונה הייתה ב${dayName(dOf(l[0]))}, ${dm(dOf(l[0]))}, על סך ${F(num(l[0].amount))}.`, rows: rowsOf(l, 4) } : { t: 'לא מצאתי תנועה כזו.' };
    }
    if (has(/הכי (?:גדול|יקר)|גדול(?:ה|ות) ביותר/)) {
      const l = pick(h, tt, w, S).filter(LazyApp.counted).sort((a, b) => num(b.amount) - num(a.amount));
      return { t: l.length ? `${cap(tt)} הכי גדולה: ${E(title(l[0]))}, ${F(num(l[0].amount))}.` : `לא מצאתי תנועות ${tt.label}.`, rows: rowsOf(l, 5) };
    }
    if (!w && has(/על מה|לאן|עשינו עם ה?כסף|הכי הרבה|פירוט|לפי קטגוריה|מאיפה|איפה/)) {
      const inc = side === 'inc', g = {}, l0 = pick(h, tt, null, S).filter(LazyApp.counted), nm = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c.name]));
      for (const r of l0) g[r.category || ''] = (g[r.category || ''] || 0) + num(r.amount);
      const s = total(l0), l = Object.entries(g).sort((a, b) => b[1] - a[1]);
      return l.length ? { t: `${cap(tt)} ${inc ? 'נכנס הכי הרבה מ' : 'יצא הכי הרבה על '}${E(nm[l[0][0]] || 'תנועות בלי קטגוריה')}: ${F(l[0][1])}, מתוך ${F(s)}.`, rows: l.slice(0, 6).map(([c, v]) => ({ l: nm[c] || 'בלי קטגוריה', s: Math.round(v / s * 100) + '% מהסך', v: F(v), href: nm[c] ? '#/t/categories/' + c : '#/x/sort' })), link: { href: '#/x/reports', t: 'לדוחות' }, ctx: { ...base, base: inc ? 'מאיפה נכנס הכי הרבה' : 'על מה יצא הכי הרבה', side: S } } : { t: `לא מצאתי תנועות ${tt.label}.` };
    }
    if (has(/ממוצע|בדרך כלל|חודש רגיל/)) {
      const ks = (t && t.keys && t.keys.length > 1 ? t.keys : [-3, -2, -1].map(n => P.shift(P.now(), n))).filter(k => k !== P.now()), v = ks.map(k => total(pick(h, { keys: [k] }, w, S)));
      return { t: `${pre}בממוצע ${side === 'inc' ? 'נכנסים' : 'יוצאים'} ${F(v.reduce((a, x) => a + x, 0) / v.length)} בחודש.`, rows: ks.map((k, i) => ({ l: P.label(k), v: F(v[i]) })).reverse(), note: `לפי ${ks.length} חודשים שהסתיימו.` };
    }
    if (has(/לעומת|השוואה|יותר מ|פחות מ|יותר או פחות| מול /)) {
      const k = P.now(), pk = P.shift(k, -1), n = Math.floor((day0() - P.range(k).from) / 864e5), lim = new Date(P.range(pk).from);
      lim.setHours(12); lim.setDate(lim.getDate() + n);
      const a = total(pick(h, { keys: [k] }, w, S).filter(r => dOf(r) <= today)), pl = pick(h, { keys: [pk] }, w, S), same = total(pl.filter(r => dOf(r) <= iso(lim))), d = a - same;
      return { t: `${pre}החודש ${S === 'inc' ? 'נכנסו' : 'יצאו'} עד עכשיו ${F(a)}. זה ${Math.abs(d) < 1 ? 'אותו דבר כמו' : `${F(Math.abs(d))} ${d > 0 ? 'יותר' : 'פחות'} מאשר`} עד אותו יום בחודש שעבר.`, rows: [{ l: 'החודש עד עכשיו', v: F(a) }, { l: 'חודש שעבר, עד אותו יום', s: `עד ${dm(iso(lim))}`, v: F(same) }, { l: 'חודש שעבר, כולו', v: F(total(pl)) }] };
    }
    if (has(/תנוע|כמה פעמים|כמה (?:קניות|הוצאות|פעולות|חיובים|עסקאות|הכנסות) |תראה|הצג|רשימ/)) {
      const l = byDate(pick(h, tt, w, side)), ex = l.filter(r => r.kind !== 'הכנסה'), inc = l.filter(r => r.kind === 'הכנסה'), ct = { ...base, base: `כמה תנועות היו${w ? ' של ' + w.name : ''}`, side };
      if (!l.length) return { t: `${cap(tt)} לא היו תנועות${of}.`, ctx: ct };
      return { t: `${cap(tt)} ${l.length === 1 ? 'הייתה <b>תנועה אחת</b>' : `היו <b>${l.length} תנועות</b>`}${of}.`, rows: ex.length && inc.length ? [{ l: 'יצא', s: cnt(ex.length, 'תנועה אחת', 'תנועות'), v: '−' + abs(total(ex)) }, { l: 'נכנס', s: cnt(inc.length, 'תנועה אחת', 'תנועות'), v: '+' + abs(total(inc)), c: 'pos' }] : l.length > 1 ? [{ l: 'סך הכול', v: F(total(l)) }] : [], more: rowsOf(l, 40), link: { href: '#/t/tx', t: 'לתנועות' }, note: l.some(r => !LazyApp.counted(r)) ? 'תנועות שסימנתם "לא נספר" או "חייבים לנו" נספרות כאן במספר, אבל לא בסכומים.' : '', ctx: ct };
    }
    if (side || w) return sum(h, tt, w, side || (w.cats ? w.cats.every(c => c.group === 'הכנסות') : !(h.rows.tx || []).some(r => w.ids.has(r.id) && r.kind !== 'הכנסה')) ? (side || 'inc') : 'exp');
    if (t && ctx && ctx.base) return answer(ctx.base + ' ' + t.text.trim(), h, null);
    return miss();
  }
  LazyApp.ask = answer;
  LazyApp.askExamples = EX;

  // השיחה נשארת בזיכרון עד שסוגרים את האפליקציה, ולא נשמרת בשום מקום
  const chat = { list: [], ctx: null, draft: '' };
  const icon = n => LazyApp.helpers.icon(n);
  const li = r => { const tag = r.href ? 'a' : 'div'; return `<li><${tag}${r.href ? ` href="${E(r.href)}"` : ''} class="${r.c || ''}"><span><b>${E(r.l)}</b>${r.s ? `<small>${E(r.s)}</small>` : ''}</span>${r.v ? `<em class="ltr">${r.v}</em>` : ''}</${tag}></li>`; };
  const chips = l => `<div class="ask__chips">${l.map(c => `<button type="button" class="chip-btn" data-askq="${E(c)}">${E(c)}</button>`).join('')}</div>`;
  const bubble = (m, last) => m.q ? `<div class="ask__q">${E(m.q)}</div>` : `<div class="ask__a ${m.a.tone ? 'ask__a--' + m.a.tone : ''}">
      ${m.a.head ? `<h3>${E(m.a.head)}</h3>` : ''}<p>${m.a.t}</p>
      ${m.a.rows && m.a.rows.length ? `<ul class="ask__rows">${m.a.rows.map(li).join('')}</ul>` : ''}
      ${m.a.more && m.a.more.length ? `<details><summary>${m.a.more.length === 1 ? 'להראות את התנועה' : 'להראות את התנועות'}</summary><ul class="ask__rows">${m.a.more.map(li).join('')}</ul></details>` : ''}
      ${m.a.note ? `<small class="ask__note">${m.a.note}</small>` : ''}
      ${m.a.link ? `<a class="ask__link" href="${E(m.a.link.href)}">${E(m.a.link.t)}</a>` : ''}</div>${last && m.a.chips && m.a.chips.length ? chips(m.a.chips) : ''}`;
  const listHtml = () => chat.list.length ? chat.list.map((m, i) => bubble(m, i === chat.list.length - 1)).join('')
    : `<div class="ask__a"><p>שלום! אפשר לשאול אותי על הכסף שלכם במילים שלכם, למשל:</p></div>${chips(EX)}`;
  LazyApp.view('ask', (params, h) => {
    const q = params && params.get && params.get('q');
    if (q) { history.replaceState(null, '', '#/x/ask'); push(q); }
    setTimeout(scroll, 60);
    return `${h.top('שאלו אותי', 'תשובות מתוך הנתונים שלכם', '#/')}
      <section class="ask" data-ask-list aria-live="polite">${listHtml()}</section>
      <form class="ask__bar" data-ask-form><div><input type="text" data-ask-in value="${E(chat.draft)}" placeholder="מה תרצו לדעת?" aria-label="השאלה שלכם" autocomplete="off" enterkeyhint="send" maxlength="200"><button type="submit" aria-label="לשלוח">${h.icon('back')}</button></div></form>`;
  });
  function push(q) {
    q = String(q || '').trim();
    if (!q) return;
    let a;
    try { a = answer(q, LazyApp.helpers, chat.ctx); } catch (e) { console.error(e); a = { t: 'משהו השתבש בחישוב. אפשר לנסות לשאול אחרת.' }; }
    if (!a.miss) chat.ctx = a.ctx || null;
    chat.list.push({ q }, { a });
    if (chat.list.length > 60) chat.list.splice(0, chat.list.length - 60);
    chat.draft = '';
  }
  // מראים את השאלה האחרונה בראש המסך, והתשובה מתחתיה
  function scroll() { const l = document.querySelectorAll('.ask__q'), el = l[l.length - 1]; if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' }); }
  function send(q) {
    push(q);
    const box = document.querySelector('[data-ask-list]'), inp = document.querySelector('[data-ask-in]');
    if (!box) return;
    box.innerHTML = listHtml();
    if (inp) inp.value = '';
    scroll();
  }
  document.addEventListener('submit', e => { if (!e.target.closest('[data-ask-form]')) return; e.preventDefault(); send(document.querySelector('[data-ask-in]').value); });
  document.addEventListener('input', e => { if (e.target.matches('[data-ask-in]')) chat.draft = e.target.value; });
  document.addEventListener('click', e => { const b = e.target.closest('[data-askq]'); if (b) send(b.dataset.askq); });
})();
