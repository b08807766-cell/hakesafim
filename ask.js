// "שאלו אותי": בוט שעונה על שאלות בעברית מתוך הנתונים של המשפחה.
// יש שני מוחות: בינה מלאכותית (brain, דרך פונקציית השרת ask-ai) שמבינה את השיחה ומבקשת נתונים מהכלים כאן (TOOLS),
// ומנגנון כללים (answer) שעובד בלי אינטרנט ובלי לשלוח כלום. הכללים עונים כשהבינה לא מופעלת, או כשנגמרה המכסה החינמית.
// לבינה נשלחים: השאלה, השיחה, תמונת מצב קצרה, ומה שהכלים מחזירים. מספרים ארוכים (חשבון, אסמכתה) מוסתרים.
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
    if ((m = / (?:מאז |מ)ה?שבוע (?:שעבר|הקודם|קודם) /.exec(q))) return R(iso(day0(-7)), T, `מאז ${dm(iso(day0(-7)))}`, m[0]);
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
    const cat = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c]));
    const wins = [1, 2, 3].map(n => { const r = P.range(P.shift(cur, -n)), a = new Date(r.from); a.setHours(12); a.setDate(a.getDate() + f.dE); return { from: iso(a), to: iso(r.to), inc: {}, n: 0 }; });
    for (const r of h.rows.tx || []) {
      const w = LazyApp.counted(r) && wins.find(x => dOf(r) >= x.from && dOf(r) <= x.to);
      if (!w) continue;
      w.n++;
      if (r.kind === 'הכנסה' && cat[r.category]) w.inc[r.category] = (w.inc[r.category] || 0) + num(r.amount);
    }
    const W = wins.filter(x => x.n), fix = f.fixMiss, varr = f.remVar;
    // הכנסה: רק אם הגיעה באותם ימים גם בחודש שעבר וגם בעוד חודש, ולפי הסכום הנמוך
    const inn = b && W.length >= 2 ? [...new Set(W.flatMap(x => Object.keys(x.inc)))].map(id => ({ name: cat[id].name, v: W.map(x => x.inc[id] || 0) })).filter(x => x.v[0] > 0 && x.v.filter(v => v > 0).length >= 2).map(x => ({ name: x.name, amount: Math.min(...x.v.filter(v => v > 0)) })) : f.incMiss;
    const up = b ? upcoming(h, P.range(cur).to).reduce((a, x) => a + x.sum, 0) : 0, fixed = s(fix) + up;
    return { f, b, inn: s(inn), inL: inn, fixL: fix, fixed, varr, end: (b ? b.amount : f.income - f.spent) + s(inn) - fixed - varr, left };
  }
  const lookRows = o => [
    o.b ? { l: 'בבנק עכשיו', v: F(o.b.amount) } : { l: 'נשאר מההכנסות עד עכשיו', v: F(o.f.income - o.f.spent) },
    o.inn > 0.5 && { l: 'עוד צפוי להיכנס', s: o.inL.map(x => x.name).join(', '), v: '+' + abs(o.inn), c: 'pos' },
    o.fixed > 0.5 && { l: 'עוד צפוי לרדת', s: o.fixL.map(x => x.name).join(', ') || 'אשראי', v: '−' + abs(o.fixed) },
    o.varr > 0.5 && { l: 'קניות ושוטף', s: `עוד ${cnt(o.left, 'יום אחד', 'ימים')} עד סוף החודש, לפי 3 החודשים הקודמים`, v: '−' + abs(o.varr) }
  ].filter(Boolean);
  const why = o => `זו הערכה, לפי מה שבאמת נכנס ויצא בסוף כל אחד מ-3 החודשים הקודמים.${o.b && Math.abs(o.end - o.f.end) > 200 ? ` במסך הבית מופיע צפי אחר, ${F(o.f.end)}, כי שם סופרים רק הכנסות והוצאות של החודש, וכאן את הכסף שבאמת בבנק.` : ''}`;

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

  // למה היתרה בבנק השתנתה: כל תנועות הבנק אחרי סוף היום from ועד to. גם "לא נספר" משנה את היתרה
  function bankMove(h, from, to) {
    const b = bankOf(h), a = b && balAt(b, from), z = b && balAt(b, to);
    if (!a || !z) return null;
    const l = (h.rows.tx || []).filter(r => /בנק/.test(r.account || '') && dOf(r) > a.d && dOf(r) <= z.d).sort((x, y) => num(y.amount) - num(x.amount));
    const net = l.reduce((s, r) => s + (r.kind === 'הכנסה' ? 1 : -1) * num(r.amount), 0);
    const cards = (h.rows.tx || []).filter(r => r.kind !== 'הכנסה' && LazyApp.cardOf(r) && dOf(r) >= iso(new Date(+new Date(a.d + 'T12:00:00') - 3 * 864e5)) && dOf(r) <= z.d);
    return { a, z, l, ch: z.v - a.v, rest: z.v - a.v - net, cards };
  }
  function whyBank(h, from, to) {
    const m = bankMove(h, from, to), ctx = { q: 1, kind: 'bank', base: 'כמה היה בבנק', from, to };
    if (!m) return { t: 'אין לי יתרות שמורות מהימים האלה.', ctx };
    if (Math.abs(m.ch) < 1) return { t: `היתרה לא השתנתה בין ${dm(m.a.d)} ל-${dm(m.z.d)}.`, ctx };
    const down = m.ch < 0, main = m.l.filter(r => (r.kind !== 'הכנסה') === down), top = main[0];
    return { t: `היתרה ${down ? 'ירדה' : 'עלתה'} ב-${F(Math.abs(m.ch))}, מ-${F(m.a.v)} ל-${F(m.z.v)}.${top ? ` הסיבה העיקרית: ${E(title(top))}, ${F(num(top.amount))}.` : ''}`, rows: [...rowsOf(main, 8), ...rowsOf(m.l.filter(r => !main.includes(r)), 4), ...(Math.abs(m.rest) >= 1 ? [{ l: 'הפרש שלא מופיע כתנועת בנק', s: 'בדרך כלל קניות בכרטיס דיירקט, שיורדות מיד', v: (m.rest < 0 ? '−' : '+') + abs(m.rest) }] : [])], note: 'לפי תנועות הבנק בין שני הימים.', link: { href: '#/t/tx', t: 'לתנועות' }, ctx };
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
    const add = addLocal(q, h, t);
    if (add) return add;
    const fx = fixLocal(q, h, t);
    if (fx) return fx;
    if (has(/^ (?:היי|הי|שלום|אהלן|בוקר טוב|ערב טוב|מה נשמע|מה שלומך)[א-ת ]{0,12} $/)) return { t: 'שלום! אפשר לשאול אותי על הכסף שלכם. לדוגמה:', chips: EX };
    if (has(/^ (?:תודה|מעולה|יופי|אחלה|סבבה|פצצה)[א-ת ]{0,10} $/)) return { t: 'בשמחה. יש עוד שאלה?' };
    if (has(/מה אתה (?:יודע|יכול)|מה אפשר לשאול|^ עזרה $|דוגמאות| מי אתה /)) return { t: 'אני יודע לענות על קניות, יתרה בבנק, תנועות, קטגוריות, חנויות, תקציב, מעשר, חובות וחגים. לדוגמה:', chips: [...EX, 'כמה נשאר לסופר?', 'מתי נכנסה המשכורת?', 'כמה מעשר נשאר?', 'מי חייב לנו?', 'הוצאתי 20 שקל על מאפייה', 'תעביר את אושר עד לסופר'] };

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
    if (has(/ ו?(?:למה|איפה|מה|ממה|לאן|על מה|איך) (?:[א-ת]+ ){0,3}(?:ירד|ירדה|הלך|נעלם|עלה|עלתה|קרה|השתנ[א-ת]+)/) && (has(/יתרה|בנק|חשבון|עוש/) || (ctx && ctx.kind === 'bank' && !who(q, t, h, 'exp')))) {
      const from = t && t.from < today ? t.from : (ctx && ctx.from) || iso(day0(-7));
      return whyBank(h, from, t && !t.point && t.to < today ? t.to : (!t && ctx && ctx.to) || today);
    }
    if (buy) return afford(h, { item: itemOf(q, t), price: priceOf(q, t), pays: payN(q), next: !!(t && t.next) });

    // כמה מותר להוציא
    if (has(/(?:אפשר|מותר|יכול|יכולים|יכולה|נשאר)(?: [א-ת]+){0,2} (?:להוציא|לבזבז)/) && !has(/ על /)) {
      const o = outlook(h), g = num(h.settings.save_goal), room = o.end + o.varr - g;
      if (room <= 0) return { tone: 'bad', head: 'רק מה שהכרחי', t: `אחרי התשלומים הקבועים לא נשאר כסף פנוי עד סוף החודש${g ? ', אם רוצים לעמוד ביעד החיסכון' : ''}.`, rows: lookRows(o).filter(x => x.l !== 'קניות ושוטף'), chips: ['איך אפשר לחסוך?'] };
      const td = total(pick(h, when(' היום '), null, 'exp'));
      return { t: `בערך ${F(room / o.left)} ליום. עד סוף החודש זה יוצא ${F(room)} לקניות ולשוטף.${td ? ` היום כבר יצאו ${F(td)}.` : ''}`, rows: lookRows(o).filter(x => x.l !== 'קניות ושוטף'), note: `בדרך כלל יוצאים בימים האלה ${F(o.varr / o.left)} ליום.${o.b ? ' חישבתי לפי הכסף שבאמת בבנק, ולכן זה יכול להיות שונה מהעצה שבמסך הבית.' : ''}` };
    }

    // המסכים החדשים: יעדים, ביטוחים, תזכורות, נכסים וחובות
    const pl = plan(q, h, t);
    if (pl) return pl;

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
        const tt = t || { from: first, to: iso(day0()), label: `מאז ${dm(first)}` }, l = Object.entries(days).filter(([d]) => d >= tt.from && d <= tt.to).sort((a, b) => a[1] - b[1]);
        if (!l.length) return { t: `אין לי יתרות שמורות ${tt.label}.` };
        const lo = l[0], hi = l[l.length - 1], n = l.filter(x => x[1] < 0).length;
        return { t: has(/במינוס/) ? (n ? `${cap(tt)} החשבון היה במינוס ${cnt(n, 'יום אחד', 'ימים')}.` : `${cap(tt)} החשבון לא היה במינוס.`) : has(/הכי גבוה|מקסימום|שיא/) && !has(/הכי נמוכ|מינימום/) ? `${cap(tt)}, היתרה הכי גבוהה הייתה ${F(hi[1])}, ב${dayName(hi[0])}, ${dm(hi[0])}.` : has(/הכי נמוכ|מינימום/) && !has(/הכי גבוה|מקסימום|שיא/) ? `${cap(tt)}, היתרה הכי נמוכה הייתה ${F(lo[1])}, ב${dayName(lo[0])}, ${dm(lo[0])}.` : `${cap(tt)}: הכי נמוך ${F(lo[1])}, הכי גבוה ${F(hi[1])}.`, rows: [{ l: 'הכי נמוך', s: `${dayName(lo[0])}, ${dm(lo[0])}`, v: F(lo[1]), c: neg(lo[1]) }, { l: 'הכי גבוה', s: `${dayName(hi[0])}, ${dm(hi[0])}`, v: F(hi[1]) }, { l: 'עכשיו', v: F(B.amount) }], note: `לפי היתרה בסוף כל יום.${t ? '' : ` היתרות שמורות אצלי מ-${dm(first)}.`}` };
      }
      if (t && !t.next && t.from < today && (t.point || t.key !== P.now() || has(/תחילת/))) {
        const a = balAt(B, t.from), z = balAt(B, t.to);
        if (!a) return { t: `היתרות שמורות אצלי רק מ-${first ? dm(first) : 'היום'}, אז אני לא יודע מה היה ${E(t.label)}.`, ctx: bankCtx };
        const ch = B.amount - a.v, done = t.to < today;
        return t.point ? { t: `${cap(t)} היו בבנק ${F(a.v)}.`, chips: Math.abs(ch) >= 1 ? [`למה זה ${ch < 0 ? 'ירד' : 'עלה'}?`] : [], rows: [{ l: 'עכשיו', v: F(B.amount), c: neg(B.amount) }, { l: 'ההפרש', v: (ch >= 0 ? '+' : '−') + abs(ch), c: ch >= 0 ? 'pos' : 'neg' }], note: 'לפי היתרה בסוף היום.', ctx: { ...bankCtx, kind: 'bank', from: t.from } }
          : { t: `${cap(t)}: בהתחלה היו בבנק ${F(a.v)}, ${done ? 'ובסוף' : 'ועכשיו'} ${F(z.v)}.`, rows: [{ l: 'בהתחלה', s: dm(a.d), v: F(a.v), c: neg(a.v) }, { l: done ? 'בסוף' : 'עכשיו', s: dm(z.d), v: F(z.v), c: neg(z.v) }], note: 'לפי היתרה בסוף כל יום.', ctx: { ...bankCtx, kind: 'bank', from: t.from, to: done ? t.to : '' } };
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

  // ---------- הבינה המלאכותית ----------
  const plain = x => String(x == null ? '' : x).replace(/<br>/g, '. ').replace(/<[^>]+>/g, '').replace(/[\u2066\u2069\u2060]/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const hide = x => String(x).replace(/\d{5,}/g, '#').replace(/\s+/g, ' ').trim().slice(0, 60);
  const R0 = n => Math.round(num(n));
  // החגים הבאים לפי הלוח העברי, כדי ש"עד פסח" יהיה תאריך אמיתי ולא ניחוש
  let hol = null;
  function holidays() {
    const today = iso(day0());
    if (hol && hol.d === today) return hol.t;
    const W = { 'Nisan 15': 'פסח', 'Tishri 1': 'ראש השנה', 'Tishri 15': 'סוכות', 'Kislev 25': 'חנוכה', 'Adar 14': 'פורים', 'Adar II 14': 'פורים', 'Sivan 6': 'שבועות' }, out = {};
    try { const f = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long' }); for (let i = 0; i < 390; i++) { const d = day0(i), x = {}; for (const y of f.formatToParts(d)) x[y.type] = y.value; const n = W[`${x.month} ${x.day}`]; if (n && !out[n]) out[n] = iso(d); } } catch { return ''; }
    return (hol = { d: today, t: Object.entries(out).map(([n, d]) => `${n} ${d}`).join(', ') }).t;
  }
  // שאלה על אחד המסכים החדשים: התשובה מחושבת כאן, בלי ניסוח של הבינה
  function plan(q, h, t) {
    const has = re => re.test(q), spend = has(/ (?:יצא|יצאו|הוצאתי|הוצאנו|שילמתי|שילמנו|עלה|עלו|ירד|ירדו|קנינו|קניתי) /), now = !t || t.key === P.now();
    if (!LazyApp.goalOf) return null;
    if (has(/ ה?תזכורת | ה?תזכורות /)) return PLAN.reminders(h);
    if (has(/ביטוח/) && !has(/לאומי|תקציב|חרג/) && now) return PLAN.insurance(h, has(/מתחדש|חידוש|מתחדשים/));
    if (has(/שווי ה?נקי| ה?נכסים |כמה אנחנו שווים/) || has(/(?:אנחנו|אני) חייב| ה?הלוואות /)) return PLAN.assets(h);
    if (has(/להפריש|קופה|קופת|לשים בצד/) && has(/ ל?ב?ה?(?:חג|חגים|אירועים) /)) return PLAN.events(h);
    if (spend || has(/תקציב/)) return null;
    const g = goalsIn(h, q);
    return has(/ ה?יעדים | יעדי |קרן חירום/) || (has(/חסר|נשאר|יעד|חסכנו|חסכתי/) && g.length) ? PLAN.goals(h, g) : null;
  }
  // תשובות על המסכים החדשים. אותו חישוב כמו במסכים עצמם (tools.js)
  const goalsIn = (h, q) => (h.rows.goals || []).filter(g => norm(g.name).trim().split(' ').some(w => w.length > 2 && new RegExp(` (?:ו|ל|ב|ה|של|לה)?${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?= )`).test(q)));
  const PLAN = {
    goals(h, only) {
      const l = (only && only.length ? only : h.rows.goals || []).map(x => ({ x, ...LazyApp.goalOf(x) })), per = l.reduce((a, g) => a + g.per, 0), one = l.length === 1 && l[0], link = { href: '#/t/goals', t: 'ליעדי החיסכון' };
      if (!l.length) return { t: 'עוד לא רשום אצלכם יעד חיסכון.', link };
      return { t: one ? (one.left ? `ליעד "${E(one.x.name)}" חסרים ${F(one.left)}.${one.per ? ` כדי להגיע בזמן: ${F(one.per)} בחודש.` : ''}` : `הגעתם ליעד "${E(one.x.name)}".`) : per ? `לכל היעדים ביחד צריך לשים בצד ${F(per)} בחודש.` : 'אלה היעדים שלכם:', rows: l.map(g => ({ l: g.x.name, s: `יש ${plain(F(num(g.x.saved)))} מתוך ${plain(F(num(g.x.target)))}${g.x.by ? `, עד ${dmy(String(g.x.by).slice(0, 10))}` : ', בלי תאריך יעד'}${g.per ? `, ${plain(F(g.per))} בחודש` : ''}`, v: g.left ? 'חסרים ' + F(g.left) : 'הושלם', href: '#/t/goals/' + g.x.id })), link };
    },
    insurance(h, renew) {
      const p = LazyApp.insurePaid(h), l = LazyApp.insure(h), mon = l.reduce((a, x) => a + x.month, 0), today = iso(day0());
      const nr = l.filter(x => x.r && x.r.renew).map(x => ({ n: x.name, d: LazyApp.yearNext(String(x.r.renew).slice(0, 10), today) })).sort((a, b) => a.d.localeCompare(b.d));
      return { t: renew ? (nr.length ? `החידוש הקרוב: ${E(nr[0].n)}, ב-${dmy(nr[0].d)}.` : 'עוד לא רשום תאריך חידוש לאף ביטוח. אפשר לכתוב לי, למשל: "הביטוח של הפניקס מתחדש ב-1 במאי".') : `החודש שילמתם על ביטוחים ${F(p.sum)}.${p.waitSum > 0.5 ? ` עוד צפוי לרדת ${F(p.waitSum)}.` : ''} בחודש הקודם: ${F(p.prev)}. בחודש רגיל: ${F(mon)}.`, rows: l.map(x => ({ l: x.name, s: x.r && x.r.renew ? `מתחדש ב-${dmy(LazyApp.yearNext(String(x.r.renew).slice(0, 10), today))}` : 'חסר תאריך חידוש', v: x.month ? F(x.month) : '' })), link: { href: '#/t/insurance', t: 'לביטוחים' } };
    },
    reminders(h) {
      const now = LazyApp.reminders.open(h), tm = iso(day0(1)), nx = (h.rows.reminders || []).map(r => ({ r, at: LazyApp.reminders.occ(r, tm) })).filter(x => x.at).sort((a, b) => a.at.localeCompare(b.at)), row = (x, s) => ({ l: x.r.name, s: s + (x.r.repeat || 'פעם אחת'), v: dmy(x.at), href: '#/t/reminders/' + x.r.id });
      return { t: now.length ? `${cnt(now.length, 'תזכורת אחת מחכה', 'תזכורות מחכות')} עכשיו.` : nx.length ? `התזכורת הבאה: ${E(nx[0].r.name)}, ב-${dmy(nx[0].at)}.` : 'אין תזכורות קרובות.', rows: [...now.map(x => row(x, 'מחכה עכשיו, ')), ...nx.slice(0, 8).map(x => row(x, ''))], link: { href: '#/t/reminders', t: 'לתזכורות' } };
    },
    assets(h) {
      const b = bankOf(h), a = h.rows.assets || [], d = (h.rows.debts || []).filter(x => x.urgency !== 'נסגר'), bank = b ? b.amount : 0, has = a.reduce((s, x) => s + num(x.value), 0) + Math.max(0, bank), owe = d.reduce((s, x) => s + LazyApp.debtLeft(x), 0) + Math.max(0, -bank);
      return { t: `השווי הנקי: ${F(has - owe)}. יש ${F(has)}, וחייבים ${F(owe)}.`, rows: [...(b ? [{ l: 'בבנק', v: F(bank) }] : []), ...a.map(x => ({ l: x.name, s: x.type || '', v: num(x.value) ? F(num(x.value)) : 'חסר סכום' })), ...d.map(x => ({ l: x.lender, s: num(x.left) ? `חוב, נשארו ${num(x.left)} תשלומים` : 'חוב', v: LazyApp.debtLeft(x) ? '−' + abs(LazyApp.debtLeft(x)) : 'חסר סכום', c: 'neg' }))], note: a.length || d.length ? '' : 'עוד לא רשומים נכסים או חובות, אז זה רק מה שבבנק.', link: { href: '#/t/assets', t: 'לנכסים ושווי נקי' } };
    },
    events(h) {
      const today = iso(day0()), l = (h.rows.yearly || []).filter(y => y.kind !== 'הכנסה' && y.when && String(y.when) >= today).sort((a, b) => a.when.localeCompare(b.when)), am = y => num(y.target) || num(y.expected);
      const miss = l.filter(y => !am(y)).length;
      return { t: miss && miss === l.length ? 'עוד אי אפשר לחשב כמה להפריש, כי לאף אירוע לא רשום סכום.' : `להפריש לקופת החגים והאירועים: ${F(l.reduce((s, y) => s + LazyApp.eventPer(y), 0))} בחודש.${miss ? ` ל${miss === 1 ? 'אירוע אחד' : `-${miss} אירועים`} עוד חסר סכום.` : ''}`, rows: l.map(y => ({ l: y.name, s: `${dmy(y.when)}${num(y.saved) ? `, כבר בצד ${plain(F(num(y.saved)))}` : ''}${am(y) ? `, ${plain(F(LazyApp.eventPer(y)))} בחודש` : ''}`, v: am(y) ? F(am(y)) : 'חסר סכום' })), link: { href: '#/t/yearly', t: 'לקופה לחגים' } };
    }
  };
  const D8 = /^\d{4}-\d{2}-\d{2}$/, M6 = /^\d{4}-\d{2}$/;
  const budOf = c => num(c.target) || num(c.now);
  const line = (r, nm) => `${dOf(r)} ${dayName(dOf(r))} | ${r.kind === 'הכנסה' ? '+' : '-'}${Math.round(num(r.amount) * 100) / 100} | ${hide(title(r))} | ${nm[r.category] || 'בלי קטגוריה'} | ${r.account || 'ידני'}${LazyApp.counted(r) ? '' : ' | ' + r.count}`;
  const names = h => Object.fromEntries((h.rows.categories || []).map(c => [c.id, c.name]));
  const flat = a => [a.head, plain(a.t), ...(a.rows || []).map(r => `- ${r.l}${r.s ? ` (${plain(r.s)})` : ''}: ${plain(r.v)}`), a.note ? plain(a.note) : ''].filter(Boolean).join('\n');

  // תמונת מצב קצרה שנשלחת עם כל שאלה, כדי שרוב השאלות ייענו מיד
  function snapshot(h) {
    const k = P.now(), t = { keys: [k] }, r = P.range(k), b = bankOf(h), o = outlook(h), g = num(h.settings.save_goal), now = new Date();
    const cats = (h.rows.categories || []).filter(c => EXP.includes(c.group)), inc = (h.rows.categories || []).filter(c => c.group === 'הכנסות');
    const days = b ? Array.from({ length: 10 }, (_, i) => { const d = iso(day0(i - 9)), v = balAt(b, d); return v && `${dm(d)}: ${R0(v.v)}`; }).filter(Boolean) : [];
    const ds = (h.rows.tx || []).map(dOf).filter(d => D8.test(d)).sort();
    return [
      ds.length ? `תנועות שמורות מ-${ds[0]}. הנתונים כאן למטה הם על החודש הנוכחי בלבד. לכל תקופה אחרת צריך כלי.` : 'אין תנועות.',
      `היום: ${iso(day0())}, ${dayName(iso(day0()))}, שעה ${now.toTimeString().slice(0, 5)}. שבוע מתחיל ביום ראשון.`,
      `חודש התקציב הנוכחי: ${k}, מ-${iso(r.from)} עד ${iso(r.to)}. כל חודש תקציב מתחיל ב-${P.start()} לחודש ונקרא על שם החודש שבו התחיל.`,
      b ? `בבנק עכשיו: ${R0(b.amount)}. יתרה בסוף יום, רק 10 הימים האחרונים: ${days.join(', ')}. לכל שאלה על תקופה אחרת, על שיא, שפל או ממוצע: balance_stats.` : 'הבנק לא מחובר, אין יתרה.',
      `החודש עד עכשיו: נכנס ${R0(total(pick(h, t, null, 'inc')))}, יצא ${R0(total(pick(h, t, null, 'exp')))}.`,
      `צפי לסוף החודש: ${R0(o.end)}${b ? ' בבנק' : ''}. מורכב מ: ${lookRows(o).map(x => `${x.l}${x.s ? ` (${x.s})` : ''} ${plain(x.v)}`).join('; ')}. מותר לקניות ולשוטף עד סוף החודש: ${R0(o.end + o.varr - g)}, כלומר ${R0((o.end + o.varr - g) / o.left)} ליום ל-${o.left} ימים.`,
      `בחודש טיפוסי (6 חודשים אחרונים) נשאר: ${R0(avgLeft(h))}. יעד חיסכון חודשי: ${g || 'לא הוגדר'}.`,
      `קטגוריות הוצאה, יצא החודש/תקציב: ${cats.filter(c => budOf(c) || total(pick(h, t, { cats: [c] }, 'exp'))).map(c => `${c.name} ${R0(total(pick(h, t, { cats: [c] }, 'exp')))}/${R0(budOf(c)) || '-'}`).join('; ')}.`,
      `קטגוריות הכנסה: ${inc.map(c => `${c.name} ${R0(total(pick(h, t, { cats: [c] }, 'inc')))}`).join('; ')}.`,
      `החגים הבאים: ${holidays()}. "עד החג" הוא היום שלפניו.`,
      `רשום גם: יעדי חיסכון: ${(h.rows.goals || []).slice(0, 6).map(x => x.name).join(', ') || 'אין'}. תזכורות: ${(h.rows.reminders || []).slice(0, 8).map(x => x.name).join(', ') || 'אין'}. ביטוחים: ${LazyApp.insure ? LazyApp.insure(h).slice(0, 6).map(x => x.name).join(', ') || 'אין' : ''}. נכסים: ${(h.rows.assets || []).slice(0, 6).map(x => x.name).join(', ') || 'אין'}. חובות: ${(h.rows.debts || []).slice(0, 6).map(x => x.lender).join(', ') || 'אין'}. לפרטים ולסכומים: info.`
    ].join('\n');
  }

  const alt = x => String(x || '').split('|').map(v => norm(v).trim().toLowerCase()).filter(Boolean);
  // שם עסק שלא כתוב בדיוק כמו בתנועות ("מאפיה מן הארץ"): מחפשים לפי הרצף הארוך ביותר מתוכו שכן קיים ("מן הארץ")
  function altT(h, text) {
    const nm = names(h), hay = [...new Set((h.rows.tx || []).map(r => norm(`${r.desc || ''} ${r.note || ''} ${r.notes || ''} ${nm[r.category] || ''}`).toLowerCase()))];
    return alt(text).map(x => {
      const w = x.split(' ');
      if (w.length < 2 || hay.some(t => t.includes(x))) return x;
      for (let n = w.length - 1; n > 0; n--) for (let i = 0; i + n <= w.length; i++) { const p = w.slice(i, i + n).join(' '); if (p.length > 3 && hay.some(t => t.includes(' ' + p))) return p; }
      return x;
    });
  }
  // הוספת תנועה: הבוט רק מכין טיוטה. שום דבר לא נשמר עד שלוחצים "לשמור"
  const drafts = {};
  function draft(h, a) {
    const amount = Math.round(num(a.amount) * 100) / 100, kind = a.kind === 'הכנסה' ? 'הכנסה' : 'הוצאה', desc = String(a.desc || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!(amount > 0) || !desc) return null;
    const pool = (h.rows.categories || []).filter(c => (c.group === 'הכנסות') === (kind === 'הכנסה')), n = x => norm(x).trim(), cn = n(a.category || '');
    const cat = (cn && pool.find(c => n(c.name) === cn)) || pool.map(c => [c, String(c.keywords || '').split(/[,،\n]/).map(w => n(w)).filter(w => w.length > 1 && (' ' + n(desc) + ' ').includes(' ' + w + ' ')).sort((x, y) => y.length - x.length)[0]]).filter(x => x[1]).sort((x, y) => y[1].length - x[1].length).map(x => x[0])[0] || (cn && pool.find(c => n(c.name).includes(cn) || cn.includes(n(c.name)))) || (() => { const w = who(norm(desc), null, h, kind === 'הכנסה' ? 'inc' : 'exp'); return w && w.cats && w.cats.length === 1 ? w.cats[0] : null; })();
    const today = iso(day0()), date = D8.test(a.date || '') && !isNaN(new Date(a.date)) ? a.date : today, near = x => Math.abs(new Date(x) - new Date(date)) <= 3 * 864e5;
    const dup = (h.rows.tx || []).find(r => (r.kind === 'הכנסה') === (kind === 'הכנסה') && Math.abs(num(r.amount) - amount) < 0.01 && near(dOf(r)));
    const id = 'd' + Date.now().toString(36) + Object.keys(drafts).length;
    return drafts[id] = { id, state: 'open', cat: cat ? cat.name : '', dup: dup ? { t: title(dup), d: dOf(dup) } : null, row: { kind, amount, desc, date, source: 'ידני', count: 'רגיל', ...(cat ? { category: cat.id } : {}), ...(a.who === 'אשתי' || a.who === 'אני' ? { who: a.who } : {}), ...(a.note ? { notes: String(a.note).slice(0, 200) } : {}) } };
  }
  const first = d => norm(d.row.desc).trim().split(' ')[0];
  const draftsAnswer = l => l[0].item ? { t: l[0].before ? 'זה השינוי שהכנתי. לשמור?' : `הכנתי ${l.length > 1 ? 'את הרישומים' : `${KIND[l[0].item].one}`}. לשמור?`, drafts: l, noFb: true } : l[0].fix ? { t: l.some(d => d.state === 'pick') ? 'מצאתי כמה תנועות. לאיזו התכוונתם?' : 'זה השינוי שהכנתי. לשמור?', drafts: l, noFb: true } : ({ t: l.length > 1 ? 'הכנתי את התנועות. לשמור אותן?' : `הכנתי את ה${l[0].row.kind}. לשמור?`, drafts: l, noFb: true });
  const draftText = d => d.item ? itemText(d) : d.fix ? fixText(d) : `${d.row.kind}: ${d.row.desc}, ${R0(d.row.amount)} ₪, ${d.cat || 'בלי קטגוריה'}, ${d.row.date}, ${{ open: 'מחכה לאישור', saved: 'נשמר', off: 'בוטל', edit: 'נפתח לעריכה' }[d.state]}`;
  function draftHtml(d, i) {
    if (d.item) return itemHtml(d);
    if (d.fix) return fixHtml(d);
    const r = d.row, inc = r.kind === 'הכנסה', p = new URLSearchParams({ kind: r.kind, amount: r.amount, desc: r.desc, date: r.date, ...(r.category ? { category: r.category } : {}), ...(r.who ? { who: r.who } : {}), ...(r.notes ? { notes: r.notes } : {}) });
    return `<div class="ask__draft ask__draft--${d.state}"><div class="ask__dtop"><span><b>${E(r.desc)}</b><small>${E(d.cat || 'בלי קטגוריה, יחכה במיון המהיר')} · ${dayName(r.date)}, ${dm(r.date)}${r.who ? ' · ' + E(r.who) : ''}</small></span><em class="${inc ? 'pos' : ''} ltr">${inc ? '+' : '−'}${abs(r.amount).replace(/[\d,]+(?=\u2069)/, r.amount.toLocaleString('en-US'))}</em></div>
      ${d.state === 'open' ? `${d.dup ? `<p class="ask__warn">שימו לב: כבר רשומה תנועה באותו סכום, "${E(d.dup.t)}" מ-${dm(d.dup.d)}. אולי זו אותה תנועה.</p>` : inc || i ? '' : '<p class="ask__tip">שילמתם בכרטיס או מהבנק? אין צורך לשמור, זה מגיע לבד. שומרים כאן בעיקר מזומן.</p>'}
      <div class="ask__dbtn"><button type="button" class="btn btn--primary" data-askd="save" data-id="${d.id}">לשמור</button><a class="btn btn--ghost" href="#/t/tx/new?${E(p.toString())}" data-askd="edit" data-id="${d.id}">לערוך</a><button type="button" class="btn btn--ghost" data-askd="off" data-id="${d.id}">לבטל</button></div>`
      : d.state === 'saved' ? `<div class="ask__dend"><b>נשמר</b><button type="button" data-askd="undo" data-id="${d.id}">לבטל את השמירה</button></div>` : `<div class="ask__dend">${d.state === 'edit' ? 'נפתח בטופס לעריכה' : 'בוטל, לא נשמר'}</div>`}</div>`;
  }
  async function draftDo(el) {
    const d = drafts[el.dataset.id], h = LazyApp.helpers, act = el.dataset.askd;
    if (!d || d.busy) return;
    if (act === 'edit') { d.state = 'edit'; draw(); return; }
    if (act === 'off') { d.state = 'off'; draw(); return; }
    if (act === 'pick') { const r = d.rows.find(x => x.id === el.dataset.row); if (r) { d.rows = [r]; d.state = 'open'; draw(); } return; }
    d.busy = true; el.disabled = true;
    try {
      if (d.item) await itemDo(d, act, h);
      else if (d.fix) await fixDo(d, act, h);
      else if (act === 'save' && d.state === 'open') { const s = await h.save('tx', { ...d.row }); d.saved = s.id; d.state = 'saved'; }
      else if (act === 'undo' && d.state === 'saved') { await h.remove('tx', d.saved); d.state = 'off'; }
      if (!document.querySelector('.ask-pop.is-on') && !/^#\/x\/ask/.test(location.hash)) return;
      const y = window.scrollY; h.render(); window.scrollTo(0, y);
      h.toast(d.state === 'saved' ? 'נשמר' : 'השמירה בוטלה');
    } catch (e) { console.error(e); h.toast('לא הצלחתי לשמור. בדקו את החיבור לאינטרנט ונסו שוב'); }
    finally { d.busy = false; draw(); }
  }
  // רישום של יעד, תזכורת, ביטוח, נכס או חוב. גם כאן רק טיוטה, ושום דבר לא נשמר בלי לחיצה
  const KIND = {
    goal: { table: 'goals', one: 'יעד חיסכון', name: 'name', f: { target: 'כמה צריך', saved: 'כבר יש', by: 'עד מתי', notes: 'הערות' } },
    reminder: { table: 'reminders', one: 'תזכורת', name: 'name', f: { date: 'מתי', repeat: 'כל כמה זמן', done: 'טופלה עד', notes: 'הערות' } },
    insurance: { table: 'insurance', one: 'ביטוח', name: 'name', f: { kind: 'סוג', monthly: 'לחודש', renew: 'מתי מתחדש', notes: 'הערות' } },
    asset: { table: 'assets', one: 'נכס', name: 'name', f: { type: 'סוג', value: 'שווי', notes: 'הערות' } },
    debt: { table: 'debts', one: 'חוב', name: 'lender', f: { original: 'סכום', payment: 'החזר חודשי', left: 'תשלומים שנשארו', due: 'עד מתי', notes: 'הערות' } }
  };
  const REP = ['פעם אחת', 'כל שבוע', 'כל חודש', 'כל חודשיים', 'כל שנה'], INS = ['בריאות', 'חיים', 'רכב', 'דירה', 'משכנתא', 'תאונות אישיות', 'אחר'], AST = ['דירה', 'קרן השתלמות', 'גמל / פנסיה', 'חיסכון בגמ"ח', 'עו"ש בזכות', 'רכב', 'מישהו חייב לנו', 'אחר'];
  const opt = (l, v) => { const n = norm(v || '').trim(); return n && (l.find(x => norm(x).trim() === n) || l.find(x => norm(x).includes(n) || n.includes(norm(x).trim()))) || ''; };
  function item(h, a) {
    const K = Object.prototype.hasOwnProperty.call(KIND, a.type) && KIND[a.type];
    if (!K) return { err: 'סוג לא מוכר' };
    const name = String(a.name || '').replace(/\s+/g, ' ').trim().slice(0, 80), today = iso(day0()), okD = d => D8.test(d || '') && !isNaN(new Date(d)), v = {}, pos = x => num(x) > 0 ? Math.round(num(x) * 100) / 100 : 0;
    if (!name) return { err: 'חסר שם. שאל את המשתמש.' };
    if (a.date && !okD(a.date)) return { err: 'התאריך לא תקין. צריך YYYY-MM-DD.' };
    const n = x => norm(x || '').trim(), all = h.rows[K.table] || [], near = x => n(x) === n(name) || (n(x).length > 2 && n(name).length > 2 && (n(x).includes(n(name)) || n(name).includes(n(x))));
    const ex = all.filter(x => n(x[K.name]) === n(name)), like = ex.length ? ex : all.filter(x => near(x[K.name]));
    let up = a.action === 'update' || (ex.length === 1 && (pos(a.add_saved) > 0 || a.done === true)), auto = null;
    if (a.type === 'insurance' && !like.length && LazyApp.insure) { auto = LazyApp.insure(h).find(x => !x.r && near(x.name)); if (auto) up = false; }
    if (up && !like.length) return { err: `לא נמצא ${K.one} בשם "${name}". רשומים: ${all.map(x => x[K.name]).join(', ') || 'אין'}. שאל את המשתמש אם לרשום חדש.` };
    if (up && like.length > 1) return { err: `יש כמה מתאימים: ${like.map(x => x[K.name]).join(', ')}. שאל את המשתמש למי התכוון.` };
    if (!up && ex.length) return { err: `${K.one} בשם "${name}" כבר רשום. אם צריך לשנות אותו, קרא שוב עם action=update.` };
    const old = up ? like[0] : null, amt = pos(a.amount);
    if (a.note) v.notes = String(a.note).trim().slice(0, 200);
    if (a.type === 'goal') {
      if (amt) v.target = amt;
      if (a.saved != null && num(a.saved) >= 0 && (num(a.saved) > 0 || up)) v.saved = pos(a.saved);
      if (pos(a.add_saved)) v.saved = Math.round((num(old && old.saved) + pos(a.add_saved)) * 100) / 100;
      if (okD(a.date)) v.by = a.date;
      if (!up && !v.target) return { err: 'חסר הסכום שצריך לחסוך. שאל את המשתמש.' };
    } else if (a.type === 'reminder') {
      const rep = opt(REP, a.repeat);
      if (okD(a.date)) v.date = a.date;
      if (rep) v.repeat = rep;
      if (!up) { if (!v.date) return { err: 'חסר תאריך. שאל את המשתמש מתי להזכיר.' }; v.repeat = rep || 'פעם אחת'; }
      const R = v.repeat || (old && old.repeat) || 'פעם אחת';
      if (v.date && v.date < today && R === 'פעם אחת') return { err: 'התאריך כבר עבר. שאל את המשתמש, או בחר את המועד הבא.' };
      if (up && a.done === true) { const at = LazyApp.reminders.due(old, today); if (!at) return { err: 'התזכורת הזו לא מחכה עכשיו לטיפול.' }; v.done = at; }
    } else if (a.type === 'insurance') {
      if (amt) v.monthly = amt;
      if (okD(a.date)) v.renew = a.date;
      if (a.kind) v.kind = opt(INS, a.kind) || 'אחר';
      if (auto) { v.bank = auto.name; if (!v.monthly) v.monthly = Math.round(auto.month); }
    } else if (a.type === 'asset') {
      if (amt) v.value = amt;
      if (a.kind || !up) v.type = opt(AST, a.kind) || opt(AST, name) || 'אחר';
      if (!up && !amt) return { err: 'חסר השווי. שאל את המשתמש כמה זה שווה בערך.' };
      if (amt) v.updated = today;
    } else {
      if (amt) v.original = amt;
      if (pos(a.payment)) v.payment = pos(a.payment);
      if (pos(a.payments_left)) v.left = Math.round(pos(a.payments_left));
      if (okD(a.date)) v.due = a.date;
      if (!up) { if (!amt && !(v.payment && v.left)) return { err: 'חסר סכום החוב. שאל את המשתמש.' }; v.currency = 'שקל'; v.urgency = 'רגיל'; }
    }
    const ch = old ? Object.fromEntries(Object.entries(v).filter(([k, x]) => String(old[k] == null ? '' : old[k]) !== String(x))) : v;
    if (old && !Object.keys(ch).some(k => k !== 'updated')) return { err: 'זה כבר רשום ככה, או שלא צוין מה לשנות.' };
    const id = 'i' + Date.now().toString(36) + Object.keys(drafts).length, title0 = old ? old[K.name] : auto ? auto.name : name;
    return drafts[id] = { id, item: a.type, fix: true, state: 'open', before: old ? { ...old } : null, ch, row: { desc: title0 }, data: old ? null : { [K.name]: title0, ...v } };
  }
  const showI = (k, v) => v === '' || v == null ? 'ריק' : /^(target|saved|monthly|value|original|payment)$/.test(k) ? abs(v) : D8.test(String(v).slice(0, 10)) ? dmy(String(v).slice(0, 10)) : E(v);
  const itemText = d => `${d.before ? 'שינוי ב' : ''}${KIND[d.item].one} "${d.row.desc}": ${Object.entries(d.ch).filter(([k]) => KIND[d.item].f[k]).map(([k, v]) => `${KIND[d.item].f[k]} ${plain(showI(k, v))}`).join(', ')}. ${{ open: 'מחכה לאישור', saved: 'נשמר', off: 'בוטל' }[d.state]}`;
  function itemHtml(d) {
    const K = KIND[d.item];
    return `<div class="ask__draft ask__draft--${d.state}"><div class="ask__dtop"><span><b>${E(d.row.desc)}</b><small>${K.one}</small></span></div>
      <ul class="ask__chg">${Object.entries(d.ch).filter(([k]) => K.f[k]).map(([k, v]) => `<li><small>${K.f[k]}</small><span>${d.before && d.before[k] ? `<s>${showI(k, d.before[k])}</s> <i>במקומו</i> ` : ''}<b>${showI(k, v)}</b></span></li>`).join('')}</ul>
      ${d.state === 'open' ? `<div class="ask__dbtn"><button type="button" class="btn btn--primary" data-askd="save" data-id="${d.id}">לשמור</button><button type="button" class="btn btn--ghost" data-askd="off" data-id="${d.id}">לבטל</button></div>` : d.state === 'saved' ? `<div class="ask__dend"><b>נשמר</b><button type="button" data-askd="undo" data-id="${d.id}">לבטל את השמירה</button></div>` : '<div class="ask__dend">בוטל, לא השתנה כלום</div>'}</div>`;
  }
  async function itemDo(d, act, h) {
    const T = KIND[d.item].table, cur = () => (h.rows[T] || []).find(x => x.id === (d.before ? d.before.id : d.saved));
    if (act === 'save' && d.state === 'open') {
      if (d.before) { if (!cur()) throw Error('נמחק'); await h.save(T, { ...cur(), ...d.ch }); } else d.saved = (await h.save(T, { ...d.data })).id;
      d.state = 'saved';
    } else if (act === 'undo' && d.state === 'saved') {
      if (d.before) { const back = {}; for (const k of Object.keys(d.ch)) back[k] = d.before[k] == null ? '' : d.before[k]; await h.save(T, { ...(cur() || d.before), ...back }); } else await h.remove(T, d.saved);
      d.state = 'off';
    }
  }
  // תיקון תנועה קיימת: מוצאים, מציגים לפני ואחרי, ושומרים רק באישור
  const COUNT = ['רגיל', 'לא נספר', 'חייבים לנו', 'החזר שקיבלנו'];
  function fix(h, f, c) {
    f = f || {}; c = c || {};
    const T = altT(h, f.text), nm = names(h), one = D8.test(f.date || ''), a0 = num(f.amount);
    if (!T.length && !one && !a0 && !D8.test(f.from || '')) return { err: 'צריך לזהות את התנועה: שם, תאריך או סכום. שאל את המשתמש.' };
    let l = byDate((h.rows.tx || []).filter(r => (!T.length || T.some(x => norm(`${r.desc || ''} ${r.note || ''} ${r.notes || ''} ${nm[r.category] || ''}`).toLowerCase().includes(x)))
      && (!one || dOf(r) === f.date) && (one || !D8.test(f.from || '') || dOf(r) >= f.from) && (one || !D8.test(f.to || '') || dOf(r) <= f.to) && (!a0 || Math.abs(num(r.amount) - a0) < 1) && (!f.kind || !/^(הוצאה|הכנסה)$/.test(f.kind) || (r.kind === 'הכנסה') === (f.kind === 'הכנסה'))));
    if (!l.length) return { err: 'לא נמצאה תנועה כזו. נסה חיפוש רחב יותר ב-transactions, או שאל את המשתמש.' };
    const ch = {}, inc = l[0].kind === 'הכנסה';
    if (c.category) {
      const pool = (h.rows.categories || []).filter(x => (x.group === 'הכנסות') === inc), n = x => norm(x).trim(), cn = n(c.category), w = who(norm(c.category), null, h, inc ? 'inc' : 'exp');
      const cat = pool.find(x => n(x.name) === cn) || (w && w.cats && w.cats.length === 1 && w.cats[0]) || pool.find(x => n(x.name).includes(cn));
      if (!cat) return { err: `אין קטגוריה "${c.category}". הקטגוריות: ${pool.map(x => x.name).join(', ')}` };
      ch.category = cat.id;
      l = l.filter(r => (r.kind === 'הכנסה') === inc);
    }
    if (num(c.amount) > 0) ch.amount = Math.round(num(c.amount) * 100) / 100;
    if (D8.test(c.date || '') && !isNaN(new Date(c.date))) ch.date = c.date;
    if (c.desc) ch.desc = String(c.desc).trim().slice(0, 80);
    if (c.note) ch.note = String(c.note).trim().slice(0, 200);
    if (COUNT.includes(c.count)) ch.count = c.count;
    if (c.owed_by) ch.owed_by = String(c.owed_by).trim().slice(0, 60);
    const ks = Object.keys(ch);
    if (!ks.length) return { err: 'לא צוין מה לשנות. שאל את המשתמש.' };
    const same = r => ks.every(k => String(r[k] || (k === 'count' ? 'רגיל' : '')) === String(ch[k]));
    const need = l.filter(r => !same(r));
    if (!need.length) return { err: 'התנועה כבר רשומה ככה, אין מה לשנות.' };
    // סכום, תאריך ושם משנים רק לתנועה אחת
    const all = f.all === true && !ch.amount && !ch.date && !ch.desc, rows = all ? need.slice(0, 100) : need.slice(0, 5), id = 'f' + Date.now().toString(36) + Object.keys(drafts).length;
    return drafts[id] = { id, fix: true, state: all || need.length === 1 ? 'open' : 'pick', rows, ch, row: { desc: title(rows[0]) }, more: need.length - rows.length };
  }
  const LBL = { category: 'קטגוריה', amount: 'סכום', date: 'תאריך', desc: 'שם', note: 'הערה', count: 'איך לספור', owed_by: 'מי חייב' };
  const show1 = (k, v, nm) => !v ? (k === 'count' ? 'רגיל' : 'ריק') : k === 'category' ? E(nm[v] || 'בלי קטגוריה') : k === 'amount' ? abs(v) : k === 'date' ? dm(v) : E(v);
  const fixText = d => { const nm = names(LazyApp.helpers); return `שינוי של ${d.rows.length === 1 ? `${title(d.rows[0])}, ${R0(d.rows[0].amount)} ₪, ${dOf(d.rows[0])}` : `${d.rows.length} תנועות`}: ${Object.entries(d.ch).map(([k, v]) => `${LBL[k]} ל-${plain(show1(k, v, nm))}`).join(', ')}. ${{ open: 'מחכה לאישור', pick: 'מחכה שהמשתמש יבחר תנועה', saved: 'נשמר', off: 'בוטל' }[d.state]}`; };
  function fixHtml(d) {
    const nm = names(LazyApp.helpers), src = r => (d.before && d.before.find(x => x.id === r.id)) || r, r0 = src(d.rows[0]), many = d.rows.length > 1, ks = Object.entries(d.ch);
    const row = r => `<span><b>${E(title(r))}</b><small>${dayName(dOf(r))}, ${dm(dOf(r))} · ${E(nm[r.category] || 'בלי קטגוריה')}</small></span><em class="ltr">${r.kind === 'הכנסה' ? '+' : '−'}${abs(num(r.amount))}</em>`;
    if (d.state === 'pick') return `<div class="ask__picks">${d.rows.map(r => `<button type="button" class="ask__pick" data-askd="pick" data-id="${d.id}" data-row="${E(r.id)}">${row(r)}</button>`).join('')}</div>${d.more > 0 ? `<small class="ask__note">יש עוד ${d.more}. אפשר לכתוב תאריך או סכום כדי לדייק.</small>` : ''}<div class="ask__dbtn"><button type="button" class="btn btn--ghost" data-askd="off" data-id="${d.id}">לבטל</button></div>`;
    const learn = d.ch.category && d.state === 'open' ? '<p class="ask__tip">מעכשיו האפליקציה תשייך לקטגוריה הזו גם קניות חדשות עם אותו שם.</p>' : '';
    return `<div class="ask__draft ask__draft--${d.state}">${many ? `<div class="ask__dtop"><span><b>${d.rows.length} תנועות</b><small>${E([...new Set(d.rows.map(title))].slice(0, 3).join(', '))}</small></span><em class="ltr">${abs(d.rows.reduce((a, r) => a + num(r.amount), 0))}</em></div><details><summary>להראות את התנועות</summary><ul class="ask__rows">${d.rows.map(r => `<li><div>${row(src(r))}</div></li>`).join('')}</ul></details>` : `<div class="ask__dtop">${row(r0)}</div>`}
      <ul class="ask__chg">${ks.map(([k, v]) => { const was = many ? [...new Set(d.rows.map(r => show1(k, src(r)[k], nm)))] : [show1(k, src(d.rows[0])[k], nm)]; return `<li><small>${LBL[k]}</small><span><s>${was.length > 2 ? 'כמה שונות' : was.join(', ')}</s> <i>במקומו</i> <b>${show1(k, v, nm)}</b></span></li>`; }).join('')}</ul>${d.more > 0 ? `<p class="ask__warn">יש עוד ${d.more} תנועות. אחרי השמירה אפשר לבקש שוב.</p>` : ''}${learn}
      ${d.state === 'open' ? `<div class="ask__dbtn"><button type="button" class="btn btn--primary" data-askd="save" data-id="${d.id}">לשמור</button><button type="button" class="btn btn--ghost" data-askd="off" data-id="${d.id}">לבטל</button></div>` : d.state === 'saved' ? `<div class="ask__dend"><b>השינוי נשמר</b><button type="button" data-askd="undo" data-id="${d.id}">להחזיר לקדמותו</button></div>` : '<div class="ask__dend">בוטל, לא השתנה כלום</div>'}</div>`;
  }
  async function fixDo(d, act, h) {
    const each = async (l, fn) => { for (let i = 0; i < l.length;) { const n = i ? 10 : 1; await Promise.all(l.slice(i, i + n).map(fn)); i += n; } };
    const cat = () => (h.rows.categories || []).find(c => c.id === d.ch.category);
    if (act === 'save' && d.state === 'open') {
      if (!d.before) { d.before = d.rows.map(r => ({ ...r })); d.words = cat() ? String(cat().keywords || '') : ''; }
      await each(d.rows, r => h.save('tx', { ...((h.rows.tx || []).find(x => x.id === r.id) || r), ...d.ch }));
      d.state = 'saved';
    } else if (act === 'undo' && d.state === 'saved') {
      // קודם מחזירים את המילים שהקטגוריה למדה, ואז את התנועות עצמן
      if (cat() && String(cat().keywords || '') !== d.words) await h.save('categories', { ...cat(), keywords: d.words });
      await each(d.before, r => { const now = (h.rows.tx || []).find(x => x.id === r.id) || r, back = {}; for (const k of Object.keys(d.ch)) back[k] = r[k] == null ? '' : r[k]; return h.save('tx', { ...now, ...back }); });
      if (cat() && String(cat().keywords || '') !== d.words) await h.save('categories', { ...cat(), keywords: d.words });
      d.state = 'off';
    }
  }
  // "תעביר את אושר עד לסופר" בלי בינה מלאכותית
  function fixLocal(q, h, t) {
    const m = /^ (?:תעביר|תעבירי|להעביר|העבר|תשנה|תשני|לשנות|שנה)(?: לי)?(?: את)? (.+?) (?:לקטגוריית |לקטגוריה (?:של )?|ל)([א-ת].*?) $/.exec(q);
    if (!m) return null;
    const w = who(' ' + m[2] + ' ', null, h, ''), all = / כל /.test(q), t1 = when(' ' + m[1] + ' '), x = cut(' ' + m[1] + ' ', t1).replace(/ (?:ה?קנ?י?יה|ה?קניות|ה?תנועה|ה?תנועות|ה?הוצאה|ה?הוצאות|כל|של|ב|מ|את)(?= )/g, ' ').trim(), p = priceOf(' ' + m[1] + ' ', t1);
    if (!w || !w.cats || w.cats.length !== 1) return null;
    const d = fix(h, { text: x.replace(/[\d₪.]+|שקלים|שקל/g, ' ').trim().replace(/^[במ](?=[א-ת]{3})/, ''), amount: p, ...(t1 ? { from: t1.from, to: t1.to } : {}), all }, { category: w.cats[0].name });
    return d.err ? { t: E(d.err.split('. ')[0].replace(/\.$/, '')) + '.' } : draftsAnswer([d]);
  }
  // "הוצאתי 50 שקל על מאפייה" בלי בינה מלאכותית
  const ADD = /^ (?:(?:תוסיף|תוסיפי|הוסף|להוסיף|תרשום|תרשמי|רשום|לרשום)(?: לי| לנו)?(?: את)?(?: ה?(הוצאה|הכנסה))?(?: של)?|(הוצאתי|הוצאנו|שילמתי|שילמנו|קניתי|קנינו)|(קיבלתי|קיבלנו|נכנס לי|נכנסו לי)) /;
  function addLocal(q, h, t) {
    const m = ADD.exec(q), price = m && priceOf(q, t);
    if (!m || !price || / (?:כמה|מתי|למה|האם) /.test(q)) return null;
    const inc = m[1] === 'הכנסה' || !!m[3];
    let d = ' ' + cut(q.slice(m[0].length - 1), t).trim() + ' ';
    d = d.replace(/ (?:₪ ?)?ב?\d+(?:\.\d+)? ?(?:אלף )?(?:₪|שקלים|שקל|שח)?(?= )/g, ' ').replace(/ (?:₪|שקלים|שקל|שח|היום|במזומן|מזומן)(?= )/g, ' ').replace(/\s+/g, ' ').replace(/^ (?:על|עבור|בשביל|של|מאת) /, ' ').trim();
    if (!m[2] || / על /.test(q)) d = d.replace(/^(?:על|עבור) /, '');
    if (/שילמ/.test(m[2] || '')) d = d.replace(/^ל(?=[א-ת]{3})/, '');
    if (inc) d = d.replace(/^מ(?=[א-ת]{3})/, '');
    d = d.replace(/ [בלמ]$/, '').trim();
    const x = draft(h, { amount: price, kind: inc ? 'הכנסה' : 'הוצאה', desc: d || (inc ? 'הכנסה' : 'הוצאה'), date: t && t.point ? t.from : '' });
    return x && draftsAnswer([x]);
  }
  const TOPIC = { maaser: 'כמה מעשר נשאר', owed_to_us: 'מי חייב לנו', fixed_payments: 'תשלומים קבועים', price_rises: 'מה התייקר', yearly_events: 'חגים', cards_this_month: 'כמה יצא בכרטיסים החודש', upcoming_card_charge: 'מתי חיוב אשראי הבא', saving_tips: 'איך אפשר לחסוך' };
  // שמות ימים וחודשים לתשובות של כלי החישוב
  const dmy = s => dm(s) + (s.slice(0, 4) === iso(day0()).slice(0, 4) ? '' : '/' + s.slice(0, 4));
  // שאלה קצרה של "הכי" או "ממוצע": החישוב מוצג כמו שהוא, בלי ניסוח של הבינה. כך המספר תמיד מדויק
  const LOW = / ה?(?:הכי|מינימום|מינימלי[א-ת]*)(?: [א-ת]+)? ?(?:נמוכ|נמוך|קטנ|קטן|מעט|פחות|זול|חלש)|מינימ/, HIGH = /הכי (?:[א-ת]+ )?(?:גבוה|גדול|הרבה|יקר|חזק|טוב|עמוס)|מקסימ| ב?ה?שיא/;
  const simple = n => wordsN(n) <= 12 && !/ (?:למה|מדוע|איך|לעומת|ביחס|אחוז|אחוזים|השווה|תשווה|השוואה|חוץ|בלי) /.test(n) && !(LOW.test(n) && HIGH.test(n));
  const mName = k => `${MON[+k.slice(5) - 1]} ${k.slice(0, 4)}`;
  const TOOLS = {
    // שיא, שפל, ממוצע וספירת ימים על היתרות, תמיד על כל הטווח
    balance_stats(a, h, seen) {
      const b = bankOf(h);
      if (!b) return 'הבנק לא מחובר, אין יתרות.';
      const today = iso(day0()), D = { ...(b.days || {}), [today]: b.amount }, first = Object.keys(D).sort()[0], from = D8.test(a.from) ? a.from : first, to = D8.test(a.to) ? a.to : today;
      const l = Object.entries(D).filter(([d]) => d >= from && d <= to).sort((x, y) => x[0].localeCompare(y[0]));
      if (!l.length) return `אין יתרות שמורות בין ${from} ל-${to}. היתרות שמורות רק מ-${first}.`;
      const by = [...l].sort((x, y) => x[1] - y[1]), lo = by[0], hi = by[by.length - 1], f = x => `${R0(x[1])} ב${dayName(x[0])} ${x[0]}`, g = {};
      const out = [`היתרה הכי גבוהה: ${f(hi)}`, `היתרה הכי נמוכה: ${f(lo)}`, `ממוצע: ${R0(l.reduce((s, x) => s + x[1], 0) / l.length)}`, `ימים במינוס: ${l.filter(x => x[1] < 0).length} מתוך ${l.length}`,
        `הטווח שנבדק: ${l[0][0]} עד ${l[l.length - 1][0]}, לפי היתרה בסוף כל יום.${from < first || !D8.test(a.from) ? ` היתרות שמורות רק מ-${first}, ולכן חובה לומר בתשובה "מאז ${dm(first)}" ולא "אי פעם".` : ''}`];
      for (const [k, w, ok] of [['below', 'מתחת ל', (v, n) => v < n], ['above', 'מעל ', (v, n) => v > n]]) if (a[k] != null && isFinite(+a[k])) { const x = l.filter(y => ok(y[1], +a[k])); out.push(`ימים ${w}-${+a[k]}: ${x.length} מתוך ${l.length}${x.length ? `. האחרונים: ${x.slice(-12).map(y => `${dm(y[0])} (${R0(y[1])})`).join(', ')}` : ''}`); }
      for (const x of l) { const k = P.key(new Date(x[0] + 'T12:00:00')); (g[k] = g[k] || []).push(x); }
      if (Object.keys(g).length > 1) out.push('לפי חודש תקציב:', ...Object.entries(g).map(([k, v]) => { const s = [...v].sort((x, y) => x[1] - y[1]); return `${mName(k)}: גבוהה ${f(s[s.length - 1])}, נמוכה ${f(s[0])}`; }));
      seen.exact = true;
      seen.card = n => {
        const one = from === to, at = x => `ב${dayName(x[0])}, ${dmy(x[0])}`, since = D8.test(a.from) && from >= first ? (one ? '' : `בין ${dmy(from)} ל-${dmy(l[l.length - 1][0])}`) : `מאז ${dmy(first)}`, p = since ? since + ', ' : '';
        const note = `לפי היתרה בסוף כל יום.${from <= first ? ` היתרות שמורות אצלי מ-${dmy(first)}, ואת מה שהיה לפני כן אני לא רואה.` : ''}`, chips = ['למה היתרה ירדה?', 'כמה ימים היינו במינוס?'];
        const days = / ימים | יום .*(?:מתחת|מעל|מינוס)/.test(n);
        for (const [k, w, ok] of [['below', 'מתחת ל', (v, m) => v < m], ['above', 'מעל ', (v, m) => v > m]]) if (days && a[k] != null && isFinite(+a[k]) && !(k === 'below' && +a[k] === 0)) { const x = l.filter(y => ok(y[1], +a[k])); return { t: `${p}${x.length === 1 ? 'יום אחד' : `<b>${x.length} ימים</b>`} עם יתרה ${w}${k === 'below' ? '-' : ''}${F(+a[k])}, מתוך ${l.length} ימים.`, rows: x.slice(-6).reverse().map(y => ({ l: `${dayName(y[0])}, ${dmy(y[0])}`, v: F(y[1]), c: y[1] < 0 ? 'neg' : '' })), note, chips }; }
        if (days && /מינוס/.test(n)) { const x = l.filter(y => y[1] < 0); return { t: x.length ? `${p}החשבון היה במינוס ${cnt(x.length, 'יום אחד', 'ימים')}, מתוך ${l.length}.` : `${p}החשבון לא היה במינוס.`, rows: x.slice(-6).reverse().map(y => ({ l: `${dayName(y[0])}, ${dmy(y[0])}`, v: F(y[1]), c: 'neg' })), note, chips }; }
        if (/ממוצע/.test(n)) return { t: `${p}היתרה הממוצעת הייתה ${F(l.reduce((s, x) => s + x[1], 0) / l.length)}.`, note, chips };
        const x = LOW.test(n) ? lo : HIGH.test(n) ? hi : null;
        return x ? { t: `${p}היתרה הכי ${x === lo ? 'נמוכה' : 'גבוהה'} הייתה ${F(x[1])}, ${at(x)}.`, rows: [{ l: x === lo ? 'הכי גבוהה' : 'הכי נמוכה', s: `${dayName((x === lo ? hi : lo)[0])}, ${dmy((x === lo ? hi : lo)[0])}`, v: F((x === lo ? hi : lo)[1]), c: (x === lo ? hi : lo)[1] < 0 ? 'neg' : '' }, { l: 'עכשיו', v: F(b.amount), c: b.amount < 0 ? 'neg' : '' }], note, chips } : null;
      };
      return out.join('\n');
    },
    // שיא, שפל, ממוצע וסך של הוצאות, הכנסות או "מה שנשאר", לפי תנועה, יום, שבוע, חודש, יום בשבוע, קטגוריה או בית עסק
    stats(a, h, seen) {
      const nm = names(h), today = iso(day0()), T = altT(h, a.text), C = alt(a.category), per = ['transaction', 'day', 'week', 'month', 'weekday', 'category', 'merchant'].includes(a.per) ? a.per : 'month', of = ['income', 'net'].includes(a.of) ? a.of : 'expenses';
      const cl = C.length ? (h.rows.categories || []).filter(c => C.some(x => { const n = norm(c.name).trim().toLowerCase(); return n === x || n.includes(x) || x.includes(n); })) : null;
      if (cl && !cl.length) return `אין קטגוריה בשם "${a.category}". הקטגוריות: ${Object.values(nm).join(', ')}`;
      const inR = r => { const d = dOf(r); return M6.test(a.month) ? P.txKey(r) === a.month : (!D8.test(a.from) || d >= a.from) && d <= (D8.test(a.to) ? a.to : today); };
      const l = (h.rows.tx || []).filter(r => LazyApp.counted(r) && inR(r) && (of === 'net' || (r.kind === 'הכנסה') === (of === 'income')) && (!cl || cl.some(c => c.id === r.category)) && (!T.length || T.some(x => norm(`${r.desc || ''} ${r.notes || ''} ${nm[r.category] || ''}`).toLowerCase().includes(x))));
      if (!l.length) return 'לא נמצאו תנועות כאלה בתקופה הזו.';
      const sg = r => of === 'net' && r.kind !== 'הכנסה' ? -num(r.amount) : num(r.amount), all = l.reduce((s, r) => s + sg(r), 0), W = { expenses: 'הוצאות', income: 'הכנסות', net: 'הכנסות פחות הוצאות' }[of], ds = l.map(dOf).sort(), out = [`${W}: סך הכול ${R0(all)}, ${l.length} תנועות, מ-${ds[0]} עד ${ds[ds.length - 1]}.`];
      seen.exact = true;
      const what = [a.category && cl.length === 1 ? cl[0].name : a.category, a.text].filter(Boolean).join(', ').replace(/\|/g, ' או '), span = M6.test(a.month) ? `בחודש ${mName(a.month)}` : `לפי התנועות מ-${dmy(D8.test(a.from) ? a.from : (h.rows.tx || []).map(dOf).filter(d => D8.test(d)).sort()[0])}${D8.test(a.to) && a.to < today ? ` עד ${dmy(a.to)}` : ''}`;
      const up = a.order === 'lowest', n = +a.top >= 1 ? Math.min(20, Math.round(+a.top)) : 8;
      if (per === 'transaction') {
        const s = [...l].sort((x, y) => (num(y.amount) - num(x.amount)) * (up ? -1 : 1));
        seen.list = s.slice(0, 25);
        seen.card = q1 => { const x = s[0], w = of === 'income' ? 'ההכנסה' : 'ההוצאה'; if (of === 'net') return null; if (/ממוצע/.test(q1)) return { t: `${w} הממוצעת${what ? ` (${E(what)})` : ''}: ${F(all / l.length)}, מתוך ${l.length} תנועות.`, note: span + '.' }; return (up ? LOW : HIGH).test(q1) && !/פעמים/.test(q1) ? { t: `${w} הכי ${up ? 'קטנה' : 'גדולה'}${what ? ` (${E(what)})` : ''}: ${F(num(x.amount))}, ${E(title(x))}, ב-${dmy(dOf(x))}.`, rows: [{ l: 'אחריה', s: '' }].slice(1).concat(s.slice(1, 5).map(r => ({ l: title(r), s: `${dayName(dOf(r))}, ${dmy(dOf(r))}`, v: abs(num(r.amount)), href: '#/t/tx/' + r.id }))), note: `${span}. ברשימה: ${up ? 'הקטנות' : 'הגדולות'} הבאות.` } : null; };
        out.push(`ממוצע לתנועה: ${R0(all / l.length)}`, up ? 'מהקטנה לגדולה:' : 'מהגדולה לקטנה:', ...s.slice(0, n).map((r, i) => `${i + 1}. ${line(r, nm)}`));
        return out.join('\n');
      }
      const sun = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - x.getDay()); return iso(x); }, g = {}, cur = { month: P.now(), week: sun(today), day: today }[per];
      const key = { day: dOf, week: r => sun(dOf(r)), month: r => P.txKey(r), weekday: r => dayName(dOf(r)), category: r => nm[r.category] || 'בלי קטגוריה', merchant: r => hide(title(r)) }[per];
      // אותו בית עסק בכמה צורות כתיבה (עם ובלי בע"מ) נספר יחד
      const same = x => x.replace(/\s*בע["'״׳]*מ?["'״׳]*(?=\s|$)/g, ' ').replace(/["'״׳.,\-]/g, '').replace(/\s+/g, ' ').trim(), nick = {};
      for (const r of l) { let k = key(r); if (per === 'merchant') { const z = same(k); k = nick[z] || (nick[z] = k.replace(/\s*בע["'״׳]*מ?["'״׳]*$/, '').trim() || k); } const x = g[k] || (g[k] = { k, s: 0, n: 0, l: [] }); x.s += sg(r); x.n++; x.l.push(r); }
      const lab = x => per === 'month' ? `${mName(x.k)}${x.k === cur ? ' (החודש, עוד לא נגמר)' : ''}` : per === 'week' ? `שבוע שהתחיל ב-${x.k}${x.k === cur ? ' (עוד לא נגמר)' : ''}` : per === 'day' ? `${dayName(x.k)} ${x.k}` : x.k;
      const un = per === 'category' && g['בלי קטגוריה'];
      if (un && Object.keys(g).length > 1) { delete g['בלי קטגוריה']; out.push(`מחוץ לדירוג, כי עוד לא מוינו לקטגוריה: ${R0(un.s)} ב-${un.n} תנועות. חובה לציין את זה בתשובה.`); }
      // העברות, משיכות ושיקים הם לא בית עסק
      const mv = per === 'merchant' && !T.length ? Object.values(g).filter(x => /^(?:העברה|משיכ|הפקד|הזמנת שיק)|סניפומט|כספומט|משיכת שיק|פיננסים/.test(title(x.l[0]))) : [], mvS = mv.reduce((q, x) => q + x.s, 0);
      if (mv.length && mv.length < Object.keys(g).length) { mv.forEach(x => delete g[x.k]); out.push(`לא נכללו בדירוג, כי הן לא בית עסק: העברות ומשיכות בסך ${R0(mvS)}.`); } else mv.length = 0;
      const e = Object.values(g), byN = a.by === 'count', v = x => byN ? x.n : x.s;
      // החודש הראשון שבו מתחילים הנתונים והחודש הנוכחי חלקיים: לא נכנסים לממוצע, ולא נחשבים "הכי נמוך"
      const t0 = (h.rows.tx || []).map(dOf).filter(d => D8.test(d)).sort()[0], part = x => x.k === cur || (per === 'month' && x.k <= P.key(new Date(t0 + 'T12:00:00')));
      const full = /^(month|week)$/.test(per) && e.some(x => !part(x)) ? e.filter(x => !part(x)) : e, rank = (up ? full : e).sort((x, y) => (v(y) - v(x)) * (up ? -1 : 1));
      let avg = null;
      if (/^(month|week)$/.test(per)) {
        // חודשים בלי תנועות נספרים כאפס
        let cnt0 = full.length;
        if (per === 'month' && !M6.test(a.month) && full.length > 1) { const ks = full.map(x => x.k).sort(); let k = ks[0]; cnt0 = 1; while (k < ks[ks.length - 1] && cnt0 < 60) { k = P.shift(k, 1); cnt0++; } }
        avg = { v: full.reduce((s, x) => s + x.s, 0) / cnt0, t: `לפי ${cnt0} ${per === 'month' ? 'חודשים מלאים, בלי החודש הנוכחי' : 'שבועות, בלי השבוע הנוכחי'}` };
        out.push(`ממוצע ל${per === 'month' ? 'חודש' : 'שבוע'}: ${R0(full.reduce((s, x) => s + x.s, 0) / cnt0)}, לפי ${cnt0} ${per === 'month' ? 'חודשים מלאים' : 'שבועות'}, בלי ${per === 'month' ? 'החודש הנוכחי' : 'השבוע הנוכחי'}`);
      }
      if (per === 'day') { const n0 = Math.round((new Date((D8.test(a.to) && a.to < today ? a.to : today) + 'T12:00:00') - new Date((D8.test(a.from) ? a.from : ds[0]) + 'T12:00:00')) / 864e5) + 1; avg = { v: all / Math.max(1, n0), t: 'כולל ימים בלי תנועות' }; out.push(`ממוצע ליום, כולל ימים בלי תנועות: ${R0(all / Math.max(1, n0))}`); }
      seen.card = q1 => {
        const unN = un ? ` עוד ${cnt(un.n, 'תנועה אחת', 'תנועות')} בסך ${F(un.s)} לא מוינו לקטגוריה, ולכן לא נכנסו לדירוג.` : '', extra = un ? { link: { href: '#/x/sort', t: 'למיון מהיר' } } : {}, sum = x => of === 'net' ? (x.s < 0 ? `יצאו ${F(-x.s)} יותר ממה שנכנס` : `נשארו ${F(x.s)}`) : `${of === 'income' ? 'נכנסו' : 'יצאו'} ${F(x.s)}`;
        if (/ממוצע/.test(q1)) return avg && !LOW.test(q1) && !HIGH.test(q1) ? { t: of === 'net' ? `בממוצע ל${{ month: 'חודש', week: 'שבוע', day: 'יום' }[per]} ${sum({ s: avg.v })}.` : `בממוצע ${of === 'income' ? 'נכנסים' : 'יוצאים'} ${F(avg.v)} ל${{ month: 'חודש', week: 'שבוע', day: 'יום' }[per]}${what ? ` על ${E(what)}` : ''}.`, rows: per === 'month' ? [...e].sort((x, y) => y.k.localeCompare(x.k)).slice(0, 6).map(x => ({ l: mName(x.k), s: x.k === cur ? 'עוד לא נגמר' : '', v: F(x.s) })) : [], note: `${span}, ${avg.t}.` } : null;
        const x = rank[0], lst = /^(category|merchant)$/.test(per);
        if (!x || !(up ? LOW : HIGH).test(q1) || (/פעמים|תנועות/.test(q1) && !byN)) return null;
        const nice = y => per === 'day' ? `${dayName(y.k)}, ${dmy(y.k)}` : per === 'week' ? `השבוע שהתחיל ב-${dmy(y.k)}` : per === 'month' ? mName(y.k) : y.k, val = y => byN ? `${y.n} פעמים` : (of === 'net' && y.s > 0 ? '+' : '') + F(y.s);
        return { t: `<b>${E(nice(x))}</b>${what ? ` (${E(what)})` : ''}: ${byN ? `${cnt(x.n, 'פעם אחת', 'פעמים')}, ובסך הכול ${sum(x)}` : sum(x)}.${x.k === cur ? ' זה עוד לא נגמר.' : ''}`, rows: rank.slice(1, 5).map(y => ({ l: nice(y), s: y.k === cur ? 'עוד לא נגמר' : byN ? '' : lst ? cnt(y.n, 'תנועה אחת', 'תנועות') : '', v: val(y) })), note: `${span}.${unN}${mv.length ? ` העברות ומשיכות מזומן, בסך ${F(mvS)}, לא נספרו כאן.` : ''}`, ...extra };
      };
      out.push(`${up ? 'מהנמוך לגבוה' : 'מהגבוה לנמוך'}${byN ? ', לפי מספר תנועות' : ''}. ${/category|merchant/.test(per) ? `יש ${e.length}, אלה הראשונים` : 'המקום הראשון הוא התשובה ל"הכי"'}:`, ...rank.slice(0, per === 'month' ? 14 : n).map((x, i) => `${i + 1}. ${lab(x)}: ${R0(x.s)} (${x.n} תנועות)`));
      if (/^(day|week|month)$/.test(per) && rank[0] && of !== 'net') { const s = [...rank[0].l].sort((x, y) => num(y.amount) - num(x.amount)).slice(0, 4); out.push(`הגדולות ב${lab(rank[0])}: ${s.map(r => `${hide(title(r))} ${R0(r.amount)} (${dm(dOf(r))})`).join('; ')}`); seen.list = [...rank[0].l].sort((x, y) => num(y.amount) - num(x.amount)); } else seen.list = byDate((rank[0] || { l: [] }).l);
      return out.join('\n');
    },
    bank_change(a, h, seen) {
      if (!D8.test(a.from) || !D8.test(a.to)) return 'צריך from ו-to בצורה YYYY-MM-DD';
      const lo = a.from < a.to ? a.from : a.to, hi = a.from < a.to ? a.to : a.from, m = bankMove(h, lo, hi), nm = names(h);
      if (!m) return 'אין יתרות שמורות מהתאריכים האלה.';
      seen.list = m.l;
      return [`יתרה בסוף ${lo}: ${R0(m.a.v)}`, `יתרה בסוף ${hi}: ${R0(m.z.v)}`, `שינוי: ${R0(m.ch)}`, `תנועות הבנק אחרי ${lo} ועד ${hi}, מהגדולה לקטנה (${m.l.length}):`, ...m.l.slice(0, 25).map(r => line(r, nm)),
        Math.abs(m.rest) >= 1 ? `הפרש שלא מופיע כתנועת בנק: ${R0(m.rest)}. ככל הנראה קניות בכרטיס דיירקט, שיורדות מהבנק מיד או באיחור קצר. קניות בכרטיסים, מ-3 ימים לפני כן: ${m.cards.slice(0, 12).map(r => `${dm(dOf(r))} ${hide(title(r))} ${R0(r.amount)}`).join('; ') || 'אין'}` : ''].filter(Boolean).join('\n');
    },
    transactions(a, h, seen) {
      const nm = names(h), T = altT(h, a.text), C = alt(a.category), kind = a.kind && a.kind !== 'הכל' ? a.kind : '';
      const cl = C.length ? (h.rows.categories || []).filter(c => C.some(x => { const n = norm(c.name).trim().toLowerCase(); return n === x || n.includes(x) || x.includes(n); })) : null;
      if (cl && !cl.length) return `אין קטגוריה בשם "${a.category}". הקטגוריות: ${Object.values(nm).join(', ')}`;
      let l = (h.rows.tx || []).filter(r => {
        const d = dOf(r), v = num(r.amount);
        return (M6.test(a.month) ? P.txKey(r) === a.month : (!D8.test(a.from) || d >= a.from) && (!D8.test(a.to) || d <= a.to)) && (!kind || (r.kind === 'הכנסה') === (kind === 'הכנסה')) && (!cl || cl.some(c => c.id === r.category))
          && (!T.length || T.some(x => norm(`${r.desc || ''} ${r.notes || ''} ${nm[r.category] || ''}`).toLowerCase().includes(x))) && (a.min == null || v >= +a.min) && (a.max == null || v <= +a.max);
      });
      l = a.sort === 'amount' ? [...l].sort((x, y) => num(y.amount) - num(x.amount)) : byDate(l);
      seen.list = l;
      const ex = l.filter(r => r.kind !== 'הכנסה'), inn = l.filter(r => r.kind === 'הכנסה'), un = l.filter(r => !LazyApp.counted(r));
      const out = [`נמצאו ${l.length} תנועות. סך הוצאות: ${R0(total(ex))} (${ex.length}). סך הכנסות: ${R0(total(inn))} (${inn.length}).${un.length ? ` מתוכן ${un.length} שלא נכללות בסכומים: ${R0(un.reduce((s, r) => s + num(r.amount), 0))}.` : ''}`];
      if (a.group_by && a.group_by !== 'none') {
        const g = {}, by = { category: r => nm[r.category] || 'בלי קטגוריה', merchant: r => hide(title(r)), month: r => P.txKey(r), day: dOf }[a.group_by] || dOf;
        for (const r of l.filter(LazyApp.counted)) { const k = by(r) + (r.kind === 'הכנסה' ? ' (הכנסה)' : ''), x = g[k] || (g[k] = [0, 0]); x[0] += num(r.amount); x[1]++; }
        const e = Object.entries(g).sort((x, y) => /month|day/.test(a.group_by) ? y[0].localeCompare(x[0]) : y[1][0] - x[1][0]);
        out.push(...e.slice(0, 30).map(([k, v]) => `${k}: ${R0(v[0])} (${v[1]})`));
      } else out.push(...l.slice(0, +a.limit >= 1 && +a.limit <= 25 ? Math.round(+a.limit) : 15).map(r => line(r, nm)));
      return out.join('\n');
    },
    month_summary(a, h) {
      if (!M6.test(a.month)) return 'צריך month בצורה YYYY-MM';
      const t = { keys: [a.month] }, p = { keys: [P.shift(a.month, -1)] }, i = total(pick(h, t, null, 'inc')), e = total(pick(h, t, null, 'exp'));
      return [`חודש ${a.month} (${P.label(a.month)}): נכנס ${R0(i)}, יצא ${R0(e)}, הפרש ${R0(i - e)}`, 'קטגוריה: יצא / תקציב / חודש קודם',
        ...(h.rows.categories || []).map(c => { const s = c.group === 'הכנסות' ? 'inc' : 'exp', w = { cats: [c] }, u = total(pick(h, t, w, s)), q = total(pick(h, p, w, s)); return u || q ? `${c.name}${s === 'inc' ? ' (הכנסה)' : ''}: ${R0(u)} / ${s === 'inc' ? '-' : R0(budOf(c)) || '-'} / ${R0(q)}` : ''; }).filter(Boolean)].join('\n');
    },
    add_transaction(a, h, seen) {
      const l = (Array.isArray(a.items) ? a.items : [a]).slice(0, 8).map(x => draft(h, x || {})).filter(Boolean)
        // תנועה זהה שכבר נשמרה מהשיחה הזו לא מוצעת שוב כשמתקנים תנועה אחרת
        .filter((d, i, all) => all.length < 2 || !Object.values(drafts).some(o => !o.fix && o.state === 'saved' && o.row.desc === d.row.desc && o.row.amount === d.row.amount && o.row.date === d.row.date));
      if (!l.length) return 'חסר סכום או תיאור. שאל את המשתמש מה חסר.';
      // תיקון של טיוטה: הקודמת, עם אותו תיאור, מתבטלת
      for (const o of Object.values(drafts)) if (!o.fix && o.state === 'open' && !l.includes(o) && !seen.drafts.includes(o) && l.some(d => first(d) === first(o))) o.state = 'off';
      seen.drafts.push(...l);
      return 'הוכנו טיוטות, מחכות לאישור המשתמש: ' + l.map(draftText).join('; ');
    },
    edit_transaction(a, h, seen) {
      const d = fix(h, a.find, a.change);
      if (d.err) return d.err;
      for (const o of Object.values(drafts)) if (o.fix && !o.item && o !== d && !seen.drafts.includes(o) && /open|pick/.test(o.state)) o.state = 'off';
      seen.drafts.push(d);
      return fixText(d);
    },
    prepare_item(a, h, seen) {
      const d = item(h, a);
      if (d.err) return d.err;
      for (const o of Object.values(drafts)) if (o.item === d.item && o !== d && !seen.drafts.includes(o) && o.state === 'open' && o.row.desc === d.row.desc) o.state = 'off';
      seen.drafts.push(d);
      return itemText(d);
    },
    can_buy(a, h) {
      const p = Math.max(0, num(a.price)), n = Math.min(60, Math.max(0, Math.round(num(a.payments))));
      return `ההחלטה והחשבון:\n${flat(afford(h, { item: String(a.item || '').slice(0, 40), price: p, pays: n > 1 ? n : 0, next: a.next_month === true }))}`;
    },
    recurring(a, h, seen) {
      const T = altT(h, a.text), nm = names(h), ks = [6, 5, 4, 3, 2, 1, 0].map(n => P.shift(P.now(), -n)), g = {};
      if (!T.length) return 'צריך text';
      for (const r of h.rows.tx || []) {
        const m = P.txKey(r), k = hide(title(r));
        if (!ks.includes(m) || !T.some(x => norm(`${r.desc || ''} ${nm[r.category] || ''}`).toLowerCase().includes(x))) continue;
        const x = g[k] || (g[k] = { by: {}, c: nm[r.category] || 'בלי קטגוריה', l: [] }); x.by[m] = (x.by[m] || 0) + num(r.amount); x.l.push(r);
      }
      const e = Object.entries(g).sort((x, y) => Object.keys(y[1].by).length - Object.keys(x[1].by).length).slice(0, 10);
      seen.list = byDate(e.flatMap(x => x[1].l));
      return e.length ? ['7 חודשי התקציב האחרונים, כולל הנוכחי:', ...e.map(([k, x]) => { const n = Object.keys(x.by).length; return `${k} (${x.c}): ${n >= 5 ? 'קבוע, כמעט כל חודש' : n >= 3 ? 'חוזר, אבל לא כל חודש' : n === 2 ? 'היה בחודשיים בלבד' : 'היה בחודש אחד בלבד, לא נראה קבוע'}. ${Object.entries(x.by).map(([m, v]) => `${m}: ${R0(v)}`).join(', ')}`; })].join('\n') : 'לא נמצאו תנועות כאלה ב-7 החודשים האחרונים.';
    },
    info: (a, h) => { const p = { savings_goals: 'goals', insurance: 'insurance', reminders: 'reminders', assets_and_debts: 'assets', yearly_events: 'events' }[a.topic]; return p && LazyApp.goalOf ? hideAll(flat(PLAN[p](h))) : TOPIC[a.topic] ? hideAll(flat(answer(TOPIC[a.topic], h, null))) : 'נושא לא מוכר'; }
  };
  const hideAll = x => x.replace(/\d{7,}/g, '#');

  // בדיקה: כל סכום בתשובה צריך להופיע בנתונים, או להיות סכום או הפרש של שני מספרים מהם
  const MONEY = /((?<![א-ת])[−\-–]\s?)?(?:₪\s?([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s?(?:₪|ש"ח|שח(?![א-ת])|שקל(?:ים)?))/g;
  const val = (a, b) => +String(a || b || '').replace(/,/g, '');
  function unsure(text, src) {
    const all = [...new Set((src.replace(/\d{4}-\d{2}(-\d{2})?/g, ' ').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => +x.replace(/,/g, '')))].filter(x => x >= 1), near = (x, y) => Math.abs(x - y) <= 1.5, bad = [];
    for (const m of text.matchAll(MONEY)) { const v = val(m[2], m[3]); if (v >= 1 && !all.some(x => near(x, v)) && !all.some((x, i) => all.some((y, j) => j >= i && (near(x + y, v) || near(Math.abs(x - y), v)))) && !bad.includes(v)) bad.push(v); }
    return bad;
  }
  // הטקסט של הבינה הופך לתצוגה: מנוקה, הדגשות, רשימות, וסימן השקל תמיד משמאל
  const fmtAi = x => E(x).replace(/&quot;/g, '"').replace(MONEY, (m, neg, a, b) => { const v = val(a, b); return isFinite(v) ? `<span class="ltr">${neg ? '−' : ''}${abs(v)}</span>` : m; }).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '');
  function show(text) {
    let chips = [];
    text = String(text || '').replace(/[\u2010\u2011]/g, '-').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/([א-ת])-\s?[-–−]+\s?(?=\*{0,2}[\d₪])/g, '$1-−').replace(/\n?\s*\**המשך\**:\**\s*(.+)\s*$/, (m, l) => { chips = l.split('|').map(x => x.replace(/[*"]/g, '').trim()).filter(x => x && x.length < 60).slice(0, 3); return ''; }).trim();
    let html = '', open = false;
    for (const raw of text.split('\n')) {
      const l = raw.trim(), item = /^(?:[-•*]|\d+[.)])\s+(.+)$/.exec(l);
      if (item && !open) { html += '<ul class="ask__ul">'; open = true; }
      if (!item && open) { html += '</ul>'; open = false; }
      if (item) html += `<li>${fmtAi(item[1].replace(/\s*\|\s*/g, ', '))}</li>`; else if (l) html += `<p>${fmtAi(l.replace(/^#+\s*/, ''))}</p>`;
    }
    return { html: html + (open ? '</ul>' : ''), chips, text };
  }
  const net = { state: '', job: null }; // state: '' עוד לא נבדק, on מחובר, off לא מופעל למשפחה הזו
  LazyApp.askSend = async body => { const { data, error } = await LazyApp.helpers.cloud.functions.invoke('ask-ai', { body }); return error || !data ? { error: 'net' } : data; };
  const smart = () => { const h = LazyApp.helpers; return !!(h.live && net.state === 'on'); };
  const probe = () => net.job || (net.job = LazyApp.askSend({ ping: true }).then(d => { net.state = d.ok ? 'on' : d.error === 'net' ? '' : 'off'; if (!net.state) net.job = null; }, () => { net.job = null; }));
  // שאלה על שינוי ביתרה: מכינים את הבדיקה מראש, כדי שהבינה תסתמך על תנועות הבנק ולא על רשימת ההוצאות
  const CHG = / ו?(?:ש|ה)?(?:ירד|ירדה|ירידה|עלה|עלתה|עלייה|השתנ[א-ת]+|נעלם|נעלמו|הלך|הלכו|קרה)(?= )/;
  const SUPER = /הכי |מקסימ|מינימ| ב?ה?שיא|ממוצע|אי פעם|מאז ומתמיד|כמה ימים/;
  function ready(q, h, past, seen) {
    const n = norm(q), today = iso(day0()), us = past.filter(m => m.role === 'user').map(m => norm(m.content)), lastA = (past[past.length - 1] || {}).content || '';
    const BANK = /יתרה|יתרת|בבנק|בחשבון|מהחשבון|מהבנק/, about = BANK.test(n) || (wordsN(n) <= 5 && BANK.test((us[us.length - 1] || '') + ' ' + lastA.slice(0, 200)) && !who(n, when(n), h, 'exp'));
    if (bankOf(h) && about && SUPER.test(n) && !/ (?:הוצאה|הוצאות|הוצאתי|הוצאנו|קנייה|קניה|קניות|קנינו|הכנסה|הכנסות|נכנס|יצא|תנועה|תנועות|חנות)(?= )/.test(n)) { const t = when(n); seen.exact = true; return '\n\nחישוב היתרות לשאלה הזו כבר נעשה, ענה לפיו:\n' + TOOLS.balance_stats(t ? { from: t.from, to: t.to } : {}, h, seen); }
    if (!bankOf(h) || !about || !/ ו?(?:ש|ה)?(?:ירד|ירדה|ירידה|עלה|עלתה|עלייה|השתנ[א-ת]+|נעלם|נעלמו|הלך|הלכו|קרה)(?= )/.test(n)) return '';
    const t = when(n) || us.map(x => when(x)).filter(Boolean).pop(), from = t && t.from < today ? t.from : iso(day0(-7)), to = t && !t.point && t.to < today ? t.to : today;
    if (wordsN(n) <= 9 && from < today && to === today && !/ (?:כדאי|אפשר|לעשות|איך|לעומת) /.test(n)) seen.card = () => { const c = answer(`למה היתרה ירדה מאז ${dm(from)}`, h, null); return c.miss ? null : c; };
    return '\n\nבדיקת היתרה לשאלה הזו כבר נעשתה, ענה לפיה ובלי כלי נוסף:\n' + TOOLS.bank_change({ from, to }, h, seen);
  }
  // שיחה עם הבינה: היא מבקשת נתונים, הכלים כאן מחזירים, עד שיש תשובה
  const ACT = / (?:אל תספור|אל תספרי|לא לספור|תעביר|תעבירי|תשנה|תשני|שנה|תסמן|תסמני|סמן|תתקן|תתקני|תקן|תעדכן|תעדכני|עדכן|תוסיף|תוסיפי|הוסף|תרשום|תרשמי|רשום|הוצאתי|הוצאנו|שילמתי|שילמנו|קניתי|קנינו|קיבלתי|קיבלנו|כן|תמחק|תמחקי|תזכיר|תזכירי|תזכירו|להזכיר|שמתי|שמנו|חסכתי|חסכנו|תפתח|תפתחי|לפתוח|טיפלתי|טיפלנו|סיימתי) /;
  const DID = /(?:^|[\s,.])(?:ו?(?:סימנתי|סימנו|נסמן|אסמן|העברתי|העברנו|נעביר|אעביר|שיניתי|שינינו|נשנה|אשנה|עדכנתי|עדכנו|נעדכן|תיקנתי|נתקן|רשמתי|רשמנו|נרשום|הוספתי|הוספנו|נוסיף|מחקתי|מחקנו|נמחק|קבעתי|קבענו|אזכיר|נזכיר|הזכרתי|פתחתי|פתחנו|נשמר|נשמרה|שמרתי|סומן|סומנה|הועבר|הועברה|עודכן|עודכנה|לא תיספר|לא נספור))(?=[\s,.:!]|$)/;
  async function brain(q, h, past, hint) {
    const seen = { list: [], drafts: [], used: [] }, context = snapshot(h) + ready(q, h, past, seen), messages = [...past, { role: 'user', content: q + (hint || '') }];
    const nq = norm(q);
    if (!hint && seen.card && CHG.test(nq)) { const c = seen.card(nq); if (c) return { ai: true, used: ['למה היתרה השתנתה'], ...c }; }
    if (simple(nq) && !hint) {
      const pl = (/ כמה /.test(nq) || (/ (?:מה|מתי|אילו|איזה|יש) /.test(nq) && !ACT.test(nq))) && plan(nq, h, when(nq));
      if (pl) return { ai: true, used: ['המסכים החדשים'], ...pl };
      const c = seen.card && seen.card(nq);
      if (c) return { ai: true, used: ['חישוב יתרות'], ...c };
      const t = when(nq);
      if (bankOf(h) && t && t.point && t.from < iso(day0()) && / ה?(?:יתרה|יתרת) /.test(nq) && !SUPER.test(nq) && !CHG.test(nq)) { const c1 = answer(q, h, null); if (!c1.miss) return { ai: true, used: ['יתרה בתאריך'], ...c1 }; }
    }
    let waited = 0;
    let src = context + ' ' + messages.map(m => m.content).join(' ');
    for (let i = 0; i < 5; i++) {
      let d = await LazyApp.askSend({ context, messages, final: i === 4 });
      while (d.error === 'limit' && waited + d.wait <= 40) { waited += d.wait + 1; await new Promise(r => setTimeout(r, d.wait * 1000 + 800)); d = await LazyApp.askSend({ context, messages, final: i === 4 }); }
      if (d.error) return { error: d.error, wait: d.wait };
      const calls = d.message.tool_calls || [];
      if (!calls.length) {
        const s = show(d.message.content), bad = unsure(s.text, src);
        if (!s.html) return { error: 'ai' };
        // "הכי", "ממוצע" וכדומה בלי חישוב: התשובה מבוססת רק על מה שנראה בתמונת המצב. שולחים אותה לחשב
        if (SUPER.test(norm(q)) && !seen.exact && !seen.calc && !seen.used.some(u => /^(can_buy|recurring|info)|"sort":"amount"/.test(u)) && i < 3 && !/\?\s*$/.test(s.text)) {
          seen.calc = true;
          messages.push({ role: 'assistant', content: d.message.content }, { role: 'user', content: 'התשובה הזו לא חושבה על כל התקופה. חשב עכשיו עם balance_stats או stats, וענה שוב על השאלה שלי.' });
          continue;
        }
        // הבינה טוענת שרשמה או שינתה, אבל לא הכינה כלום: מחזירים אותה לכלי פעם אחת, ואם שוב לא, אומרים את האמת
        if (ACT.test(norm(q)) && DID.test(s.text) && !/\?/.test(s.text)) {
          if (seen.nudged || i >= 3) return { ai: true, used: seen.used, t: 'לא הצלחתי להכין את השינוי, ושום דבר לא השתנה. אפשר לכתוב שוב עם שם העסק, הסכום או התאריך.' };
          seen.nudged = true;
          messages.push({ role: 'assistant', content: d.message.content }, { role: 'user', content: 'עוד לא הוכן שום שינוי. קרא עכשיו לכלי המתאים (add_transaction, edit_transaction או prepare_item) כדי להכין אותו לאישור שלי.' });
          continue;
        }
        return { ai: true, used: seen.used, html: s.html, text: s.text, chips: s.chips, more: rowsOf(seen.list, 25), note: bad.length ? `${bad.length === 1 ? 'הסכום' : 'הסכומים'} ${bad.map(abs).join(', ')} ${bad.length === 1 ? 'חושב' : 'חושבו'} על ידי הבוט ולא ${bad.length === 1 ? 'מופיע' : 'מופיעים'} בנתונים כמו שהם. כדאי לוודא.` : '' };
      }
      messages.push(d.message);
      for (const c of calls) {
        let out;
        try { const f = Object.prototype.hasOwnProperty.call(TOOLS, c.function.name) && TOOLS[c.function.name]; out = f ? f(JSON.parse(c.function.arguments || '{}') || {}, h, seen) : 'אין כלי כזה'; } catch (e) { console.error(e); out = 'שגיאה בכלי. אפשר לנסות עם פרטים אחרים.'; }
        out = String(out).slice(0, 6000); src += ' ' + out; seen.used.push(`${c.function.name} ${c.function.arguments}`.slice(0, 300));
        messages.push({ role: 'tool', tool_call_id: c.id, content: out });
      }
      if (calls.length === 1 && seen.card && !seen.drafts.length && simple(nq)) { const c = seen.card(nq); if (c) return { ai: true, used: seen.used, ...c }; }
      seen.card = null;
      // הטיוטות מוכנות: מציגים מיד לאישור, בלי עוד פנייה לבינה
      if (seen.drafts.length && calls.every(c => /^(?:(?:add|edit)_transaction|prepare_item)$/.test(c.function.name))) return { ai: true, used: seen.used, ...draftsAnswer(seen.drafts) };
    }
    return { error: 'ai' };
  }
  LazyApp.askBrain = brain; LazyApp.askTools = TOOLS; LazyApp.askSnapshot = snapshot;
  const FAIL = { limit: 'הבוט החכם עמוס כרגע או שנגמרה המכסה החינמית להיום, אז עניתי בדרך הפשוטה.', net: 'אין חיבור לבוט החכם כרגע, אז עניתי בדרך הפשוטה.', ai: 'הבוט החכם לא הצליח לענות הפעם, אז עניתי בדרך הפשוטה.', 'bad-key': 'המפתח של הבוט החכם לא תקין, אז עניתי בדרך הפשוטה.', 'no-key': 'הבוט החכם עוד לא חובר, אז עניתי בדרך הפשוטה.' };

  // השיחה נשארת בזיכרון עד שסוגרים את האפליקציה, ולא נשמרת בשום מקום
  const chat = { list: [], ctx: null, draft: '', busy: false };
  const past = () => chat.list.filter(m => m.q || (m.a && !m.a.wait)).slice(-8).map(m => m.q ? { role: 'user', content: m.q } : { role: 'assistant', content: (m.a.drafts ? m.a.drafts.map(draftText).join('; ') : m.a.text || flat(m.a)).slice(0, 900) });
  const icon = n => LazyApp.helpers.icon(n);
  const li = r => { const tag = r.href ? 'a' : 'div'; return `<li><${tag}${r.href ? ` href="${E(r.href)}"` : ''} class="${r.c || ''}"><span><b>${E(r.l)}</b>${r.s ? `<small>${E(r.s)}</small>` : ''}</span>${r.v ? `<em class="ltr">${r.v}</em>` : ''}</${tag}></li>`; };
  const chips = l => `<div class="ask__chips">${l.map(c => `<button type="button" class="chip-btn" data-askq="${E(c)}">${E(c)}</button>`).join('')}</div>`;
  // "התשובה לא נכונה": נשמר אצל המשפחה בטבלה ask_notes, כדי שאפשר יהיה לתקן את הבוט לפי טעויות אמיתיות
  const WHY = ['המספר לא נכון', 'לא הבין את השאלה', 'חסר מידע'];
  const fbHtml = m => m.a.noFb || m.a.miss ? '' : m.fb === 'done' ? `<div class="ask__fbdone"><span>תודה, רשמתי את הטעות.</span>${smart() ? `<button type="button" data-askfb="retry" data-i="${chat.list.indexOf(m)}">לנסות שוב</button>` : ''}</div>`
    : m.fb === 'open' ? `<form class="ask__fb" data-askfb-form data-i="${chat.list.indexOf(m)}"><b>מה לא נכון?</b><div>${WHY.map((w, i) => `<label class="ask__why"><input type="radio" name="why" value="${w}"${i ? '' : ' checked'}><span>${w}</span></label>`).join('')}</div><input type="text" name="said" maxlength="300" autocomplete="off" placeholder="מה התשובה הנכונה? (לא חובה)" aria-label="מה התשובה הנכונה"><div class="ask__dbtn"><button type="submit" class="btn btn--primary">לשלוח</button><button type="button" class="btn btn--ghost" data-askfb="close" data-i="${chat.list.indexOf(m)}">לסגור</button></div></form>`
    : `<button type="button" class="ask__fbopen" data-askfb="open" data-i="${chat.list.indexOf(m)}">התשובה לא נכונה?</button>`;
  async function fbSend(form) {
    const i = +form.dataset.i, m = chat.list[i], h = LazyApp.helpers, fd = new FormData(form), q = (chat.list[i - 1] || {}).q || '';
    if (!m || m.fb !== 'open') return;
    form.querySelector('[type=submit]').disabled = true;
    m.why = String(fd.get('why') || ''); m.said = String(fd.get('said') || '').trim();
    try { await h.save('ask_notes', { q, before: i > 1 ? (chat.list[i - 3] || {}).q || '' : '', a: (m.a.text || flat(m.a)).slice(0, 1500), why: m.why, said: m.said, ai: !!m.a.ai, used: (m.a.used || []).join(' ; '), date: new Date().toISOString() }); m.fb = 'done'; draw(); }
    catch (e) { console.error(e); form.querySelector('[type=submit]').disabled = false; h.toast('לא הצלחתי לשמור. נסו שוב'); }
  }
  const bubble = (m, last) => m.q ? `<div class="ask__q">${E(m.q)}</div>` : m.a.wait ? `<div class="ask__a ask__wait"><i></i><i></i><i></i><span>בודק בנתונים שלכם</span></div>` : `<div class="ask__a ${m.a.tone ? 'ask__a--' + m.a.tone : ''}">
      ${m.a.head ? `<h3>${E(m.a.head)}</h3>` : ''}${m.a.html || `<p>${m.a.t}</p>`}
      ${m.a.drafts ? m.a.drafts.map(draftHtml).join('') : ''}
      ${m.a.rows && m.a.rows.length ? `<ul class="ask__rows">${m.a.rows.map(li).join('')}</ul>` : ''}
      ${m.a.more && m.a.more.length ? `<details><summary>${m.a.more.length === 1 ? 'להראות את התנועה' : 'להראות את התנועות'}</summary><ul class="ask__rows">${m.a.more.map(li).join('')}</ul></details>` : ''}
      ${m.a.note ? `<small class="ask__note">${m.a.note}</small>` : ''}
      ${m.a.link ? `<a class="ask__link" href="${E(m.a.link.href)}">${E(m.a.link.t)}</a>` : ''}${fbHtml(m)}${m.a.alert ? `<button type="button" class="ask__fbopen" data-asktip="toggle">${mem.get().off ? 'להקפיץ שוב הודעות חשובות' : 'לא להקפיץ לי הודעות'}</button>` : ''}</div>${last && m.a.chips && m.a.chips.length ? chips(m.a.chips) : ''}`;
  const listHtml = () => chat.list.length ? chat.list.map((m, i) => bubble(m, i === chat.list.length - 1)).join('')
    : `<div class="ask__a"><p>שלום! אפשר לשאול אותי על הכסף שלכם, או לכתוב "הוצאתי 20 שקל על מאפייה" ואכין רישום לאישור. למשל:</p>${smart() ? '<small class="ask__note">הבוט נעזר בבינה מלאכותית של Groq. השאלה והנתונים שקשורים אליה נשלחים אליה לצורך התשובה.</small>' : ''}${mem.get().off ? '<button type="button" class="ask__fbopen" data-asktip="toggle">להקפיץ שוב הודעות חשובות</button>' : ''}</div>${chips(smart() ? [...EX.slice(0, 5), 'תזכיר לי ארנונה ב-1 לחודש'] : EX)}`;
  LazyApp.view('ask', (params, h) => {
    const q = params && params.get && params.get('q');
    if (q) { history.replaceState(null, '', '#/x/ask'); push(q); }
    setTimeout(scroll, 60);
    if (h.live && !net.state) probe().then(() => { if (smart() && !chat.busy && !chat.draft && document.querySelector('[data-ask-form]')) h.render(); });
    return `${h.top('שאלו אותי', 'תשובות מתוך הנתונים שלכם', '#/')}
      <section class="ask" data-ask-list aria-live="polite">${listHtml()}</section>
      ${barHtml(h)}`;
  });
  const barHtml = h => `<form class="ask__bar" data-ask-form><div><input type="text" data-ask-in value="${E(chat.draft)}" placeholder="שאלה, או הוצאה לרישום" aria-label="השאלה שלכם" autocomplete="off" enterkeyhint="send" maxlength="300">${smart() && canRec() ? `<button type="button" class="ask__mic${rec.on ? ' is-on' : ''}" data-ask-mic aria-label="${rec.on ? 'לסיים ולשלוח' : 'לשאול בקול'}">${rec.on ? '' : MIC}</button>` : ''}<button type="submit" aria-label="לשלוח">${h.icon('back')}</button></div></form>`;
  function local(q) {
    let a;
    try { a = answer(q, LazyApp.helpers, chat.ctx); } catch (e) { console.error(e); a = { t: 'משהו השתבש בחישוב. אפשר לנסות לשאול אחרת.' }; }
    if (!a.miss) chat.ctx = a.ctx || null;
    return a;
  }
  function draw() { const box = document.querySelector('[data-ask-list]'); if (box) box.innerHTML = listHtml(); }
  function push(q, hint) {
    q = String(q || '').trim();
    if (!q || chat.busy) return;
    chat.draft = '';
    if (chat.list.length > 60) chat.list.splice(0, chat.list.length - 60);
    if (!LazyApp.helpers.live || net.state === 'off') { chat.list.push({ q }, { a: local(q) }); return; }
    const before = past(), m = { a: { wait: true } };
    chat.busy = true;
    chat.list.push({ q }, m);
    brain(q, LazyApp.helpers, before, hint).catch(e => { console.error(e); return { error: 'net' }; }).then(r => {
      if (r.error) {
        if (/^(off|no-key|bad-key)$/.test(r.error)) net.state = 'off';
        const a = local(q);
        m.a = { ...a, note: [a.note, FAIL[r.error]].filter(Boolean).join('<br>') };
      } else { m.a = r; chat.ctx = null; }
      chat.busy = false; draw(); scroll();
    });
  }

  // ---------- שאלה בקול ----------
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const rec = { on: false, r: null, t: 0 };
  const canRec = () => !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const micUi = on => { rec.on = on; const b = document.querySelector('[data-ask-mic]'), i = document.querySelector('[data-ask-in]'); if (b) { b.classList.toggle('is-on', on); b.innerHTML = on ? '' : MIC; b.setAttribute('aria-label', on ? 'לסיים ולשלוח' : 'לשאול בקול'); } if (i) i.placeholder = on ? 'מקשיב. לחצו לסיום' : 'שאלה, או הוצאה לרישום'; };
  async function mic() {
    const h = LazyApp.helpers;
    if (rec.on) { rec.r && rec.r.state === 'recording' && rec.r.stop(); return; }
    if (chat.busy || rec.t) return;
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { h.toast(/HakesafimApp\/1\.0/.test(navigator.userAgent) ? 'לשאלה בקול צריך להתקין את הגרסה החדשה של האפליקציה' : 'צריך לאשר שימוש במיקרופון'); return; }
    const parts = [], type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(x => MediaRecorder.isTypeSupported(x)), start = Date.now();
    const r = rec.r = new MediaRecorder(s, type ? { mimeType: type, audioBitsPerSecond: 32000 } : {});
    r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    r.onstop = async () => {
      clearTimeout(rec.t); rec.t = 0;
      s.getTracks().forEach(x => x.stop()); micUi(false);
      if (Date.now() - start < 700) { h.toast('לחצו, דברו, ולחצו שוב לסיום'); return; }
      const inp = document.querySelector('[data-ask-in]');
      if (!inp) return; // יצאו מהמסך באמצע
      inp.placeholder = 'ממיר לטקסט';
      const blob = new Blob(parts, { type: r.mimeType });
      const b64 = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.readAsDataURL(blob); });
      const d = await LazyApp.askSend({ audio: b64, mime: blob.type }).catch(() => ({ error: 'net' }));
      micUi(false);
      if (d.text) send(d.text); else h.toast(d.error === 'limit' ? 'נגמרה מכסת ההקלטות כרגע. אפשר להקליד' : 'לא הצלחתי לשמוע. אפשר לנסות שוב');
    };
    r.start(); micUi(true);
    rec.t = setTimeout(() => r.state === 'recording' && r.stop(), 30000);
  }
  // מראים את השאלה האחרונה בראש המסך, והתשובה מתחתיה
  function scroll() { const l = document.querySelectorAll('.ask__q'), el = l[l.length - 1], box = el && el.closest('.ask-pop__body'); if (box) box.scrollTo({ top: el.offsetTop - 12, behavior: 'smooth' }); else if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' }); }
  function send(q, hint) {
    if (chat.busy) return;
    push(q, hint);
    const box = document.querySelector('[data-ask-list]'), inp = document.querySelector('[data-ask-in]');
    if (!box) return;
    box.innerHTML = listHtml();
    if (inp) inp.value = '';
    scroll();
  }
  // ---------- הודעות חשובות: העוזר מקפיץ אותן לידו, פעם אחת לכל עניין. הכול מחושב במכשיר ----------
  const mem = { get: () => { try { return JSON.parse(localStorage.getItem('ask_alerts') || '{}') || {}; } catch { return {}; } }, set: x => { try { localStorage.setItem('ask_alerts', JSON.stringify(x)); } catch { /* */ } } };
  function alerts(h) {
    const out = [], b = bankOf(h), o = outlook(h), k = P.now(), today = iso(day0()), day = o.f.hasHistory ? o.varr / o.left : 0, up = b ? upcoming(h).reduce((a, x) => a + x.sum, 0) : 0;
    const week = iso(day0(-new Date().getDay()));
    if (b && b.amount < 0) out.push({ key: `minus:${week}`, s: 'החשבון במינוס', t: `החשבון בבנק במינוס: ${F(b.amount)}.`, chips: ['למה היתרה ירדה?', 'מה עוד צפוי להיכנס?'] });
    else if (b && up > b.amount) out.push({ key: `card:${week}`, s: 'אין מספיק בבנק לחיוב האשראי', t: `חיוב האשראי הקרוב הוא ${F(up)}, ובבנק יש ${F(b.amount)}.`, chips: ['מתי חיוב האשראי?', 'למה היתרה ירדה?'] });
    else if (b && day > 0 && b.amount < day * 3) out.push({ key: `low:${week}`, s: 'היתרה בבנק נמוכה', t: `בבנק נשארו ${F(b.amount)}. בימים האלה יוצאים לכם בדרך כלל ${F(day)} ליום.${o.inn > 0.5 ? ` עד סוף החודש עוד צפויים להיכנס ${F(o.inn)}.` : ''}`, chips: ['למה היתרה ירדה?', 'כמה מותר להוציא היום?'] });
    const cats = (h.rows.categories || []).filter(c => EXP.includes(c.group) && c.group !== 'מעשרות וצדקה' && budOf(c)), over = cats.map(c => ({ c, u: total(pick(h, { keys: [k] }, { cats: [c] }, 'exp')), b: budOf(c) })).filter(x => x.u - x.b >= 50 && x.u > x.b * 1.1).sort((x, y) => (y.u - y.b) - (x.u - x.b));
    for (const x of over) out.push({ key: `over:${k}:${x.c.id}`, over: x, s: `${x.c.name}: חריגה מהתקציב`, t: `ב${E(x.c.name)} יצאו ${F(x.u)} מתוך תקציב של ${F(x.b)}.`, chips: [`על מה יצא ב${x.c.name}?`, 'איך אפשר לחסוך?'] });
    for (const r of byDate(h.rows.tx || []).filter(r => r.kind !== 'הכנסה' && LazyApp.counted(r) && r.source !== 'ידני' && num(r.amount) >= 800 && dOf(r) <= today && dOf(r) >= iso(day0(-2)))) {
      const c = (h.rows.categories || []).find(x => x.id === r.category);
      if (!c || !['הוצאות קבועות', 'מעשרות וצדקה'].includes(c.group)) out.push({ key: 'big:' + r.id, s: 'ירדה הוצאה גדולה', t: `ירדה הוצאה גדולה: ${E(title(r))}, ${F(num(r.amount))}, ב-${dm(dOf(r))}.`, chips: ['זה תשלום קבוע?', 'כמה מותר להוציא היום?'] });
    }
    if (o.f.hasHistory && o.f.dE >= 8 && o.left >= 3 && o.end < -100) out.push({ key: `end:${k}`, s: 'צפוי מינוס בסוף החודש', t: `בסוף החודש צפוי ${b ? 'בבנק ' : ''}${F(o.end)}.${b ? ' זה לפי מה שיש עכשיו בחשבון. הצפי במסך הבית בודק רק הכנסות מול הוצאות של החודש.' : ''}`, chips: ['איך אפשר לחסוך?', 'כמה מותר להוציא היום?'] });
    return out;
  }
  LazyApp.askAlerts = alerts;
  const al = { list: [], n: -1, t: 0, tip: null };
  function alertCheck() {
    const h = LazyApp.helpers, n = (h.rows.tx || []).length + ':' + ((bankOf(h) || {}).at || '');
    if (!h.live || al.n === n || !(h.rows.tx || []).length) return;
    al.n = n;
    const seen = mem.get();
    if (seen.off) return;
    let l; try { l = alerts(h).filter(x => !(seen.k || {})[x.key]); } catch (e) { console.error(e); return; }
    al.list = l; badge();
    clearTimeout(al.t);
    if (l.length) al.t = setTimeout(tipShow, 1800);
  }
  const badge = () => { if (pop.btn) { pop.btn.dataset.n = al.list.length || ''; pop.btn.setAttribute('aria-label', al.list.length ? `לפתוח את העוזר החכם, ${cnt(al.list.length, 'הודעה חדשה אחת', 'הודעות חדשות')}` : 'לפתוח את העוזר החכם'); } };
  function tipHide() { if (al.tip) { al.tip.remove(); al.tip = null; } }
  function tipShow() {
    if (!al.list.length || pop.on || pop.btn.hidden || al.tip) return;
    const a = al.list[0], more = al.list.length - 1, el = al.tip = document.createElement('div');
    el.className = 'ask-tip'; el.setAttribute('role', 'status');
    el.innerHTML = `<button type="button" class="ask-tip__go" data-asktip="open"><b>${E(a.s)}</b><span>${plain(a.t).length > 90 ? a.t.split(/\.(?= )/)[0] + '.' : a.t}</span>${more ? `<small>ועוד ${cnt(more, 'הודעה אחת', 'הודעות')}</small>` : ''}</button><button type="button" class="ask-tip__x" data-asktip="close" aria-label="לסגור">${X}</button>`;
    document.body.append(el); pop.btn.classList.remove('is-side');
  }
  function alertsRead() {
    const now = Date.now(), seen = mem.get(), k = seen.k || {};
    for (const x of al.list) k[x.key] = now;
    for (const x of Object.keys(k)) if (now - k[x] > 70 * 864e5) delete k[x];
    mem.set({ ...seen, k }); al.list = []; badge(); tipHide();
  }
  // פותחים את העוזר: ההודעות נכנסות לשיחה, ואפשר לשאול עליהן
  function alertsToChat() {
    if (!al.list.length || chat.busy) return;
    const l = al.list, over = l.filter(x => x.over), rest = l.filter(x => !x.over), one = l.length === 1;
    const rows = one ? [] : [...rest.map(x => ({ l: x.s, s: plain(x.t) })), ...over.map(x => ({ l: x.over.c.name, s: `${abs(x.over.u)} מתוך ${abs(x.over.b)}`, v: '+' + abs(x.over.u - x.over.b), c: 'neg', href: '#/t/categories/' + x.over.c.id }))];
    chat.list.push({ a: { head: one ? l[0].s : 'מה חשוב לדעת עכשיו', t: one ? l[0].t : over.length && rest.length ? 'אלה הדברים ששמתי לב אליהם, כולל קטגוריות שעברו את התקציב:' : over.length ? 'הקטגוריות האלה עברו את התקציב:' : 'אלה הדברים ששמתי לב אליהם:', rows, chips: [...new Set(l.flatMap(x => x.chips))].slice(0, 3), noFb: true, alert: true } });
    if (l.some(x => /^(minus|low|card):/.test(x.key))) chat.ctx = { q: 1, kind: 'bank', base: 'כמה היה בבנק', from: iso(day0(-7)) };
    alertsRead();
  }

  // ---------- העוזר הצף: כפתור בצד בכל המסכים, שפותח חלון שיחה מעל המסך ----------
  const pop = { el: null, btn: null, on: false };
  const onAsk = () => /^#\/x\/ask/.test(location.hash);
  function popUi() {
    if (!pop.el) {
      pop.btn = document.createElement('button');
      pop.btn.type = 'button'; pop.btn.className = 'ask-fab'; pop.btn.hidden = true; pop.btn.setAttribute('aria-label', 'לפתוח את העוזר החכם'); pop.btn.setAttribute('aria-expanded', 'false');
      pop.btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.6-2.7A7.5 7.5 0 1 1 20 11.5z"/><path d="M12.5 7.6l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="currentColor" stroke="none"/></svg><span>עוזר AI</span>';
      pop.el = document.createElement('section');
      pop.el.className = 'ask-pop'; pop.el.setAttribute('role', 'dialog'); pop.el.setAttribute('aria-label', 'העוזר החכם');
      document.body.append(pop.btn, pop.el);
      pop.btn.addEventListener('click', () => popSet(true));
      let y = 0;
      window.addEventListener('scroll', () => { const n = window.scrollY; if (Math.abs(n - y) < 12) return; pop.btn.classList.toggle('is-side', n > y && n > 80); y = n; }, { passive: true });
    }
    const show = !!document.querySelector('#app .nav') && !onAsk();
    if (!show && pop.on) popSet(false);
    pop.btn.hidden = !show || pop.on;
    if (pop.on && !pop.el.querySelector('[data-ask-list]')) popDraw();
    if (!show) tipHide();
    if (show) alertCheck();
  }
  function popDraw() {
    const h = LazyApp.helpers;
    pop.el.innerHTML = `<header><div><b>העוזר שלכם</b><small>שואלים, רושמים או מתקנים</small></div><a href="#/x/ask" aria-label="למסך מלא">למסך מלא</a><button type="button" data-ask-close aria-label="לסגור">${X}</button></header><div class="ask-pop__body"><section class="ask" data-ask-list aria-live="polite">${listHtml()}</section></div>${barHtml(h)}`;
  }
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function popSet(on) {
    if (rec.on && rec.r && rec.r.state === 'recording' && !on) rec.r.stop();
    pop.on = on; pop.el.classList.toggle('is-on', on); pop.btn.setAttribute('aria-expanded', String(on)); document.documentElement.classList.toggle('ask-lock', on && innerWidth < 700);
    tipHide();
    if (on) {
      const fresh = al.list.length; alertsToChat();
      popDraw(); if (fresh) { const b = pop.el.querySelector('.ask-pop__body'), l = b.querySelectorAll('.ask__a'); b.scrollTop = l[l.length - 1].offsetTop - 12; } else scroll();
      const h = LazyApp.helpers;
      if (h.live && !net.state) probe().then(() => { if (pop.on && smart() && !chat.busy && !chat.draft) { popDraw(); scroll(); } });
      if (innerWidth >= 700) pop.el.querySelector('[data-ask-in]').focus();
    } else { pop.el.innerHTML = ''; pop.btn.hidden = onAsk() || !document.querySelector('#app .nav'); }
  }
  new MutationObserver(popUi).observe(document.getElementById('app') || document.body, { childList: true });
  window.addEventListener('hashchange', () => { if (pop.on) popSet(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop.on) { popSet(false); pop.btn.focus(); } });
  document.addEventListener('pointerdown', e => { if (pop.on && innerWidth >= 700 && !e.target.closest('.ask-pop, .toast')) popSet(false); });

  document.addEventListener('submit', e => { const f = e.target.closest('[data-askfb-form]'); if (f) { e.preventDefault(); fbSend(f); } });
  document.addEventListener('click', e => {
    const tp = e.target.closest('[data-asktip]');
    if (tp) {
      if (tp.dataset.asktip === 'open') popSet(true);
      else if (tp.dataset.asktip === 'close') alertsRead();
      else { const s = mem.get(); s.off = !s.off; mem.set(s); LazyApp.helpers.toast(s.off ? 'לא אקפיץ יותר הודעות במכשיר הזה' : 'אקפיץ הודעות כשיש משהו חשוב'); draw(); }
      return;
    }
    if (e.target.closest('[data-ask-close]')) { popSet(false); pop.btn.focus(); return; }
    const d = e.target.closest('[data-askd]'), f = e.target.closest('[data-askfb]');
    if (d) { draftDo(d); return; }
    if (!f) return;
    const i = +f.dataset.i, m = chat.list[i], q = (chat.list[i - 1] || {}).q;
    if (!m) return;
    if (f.dataset.askfb === 'retry') { m.fb = 'sent'; m.a.noFb = true; send(q, ` (התשובה הקודמת שלך הייתה לא נכונה. הבעיה: ${m.why}. ${m.said ? 'המשתמש כתב: ' + m.said + '. ' : ''}בדוק שוב בכלים מההתחלה.)`); return; }
    m.fb = f.dataset.askfb === 'open' ? 'open' : ''; draw();
  });
  document.addEventListener('submit', e => { if (!e.target.closest('[data-ask-form]')) return; e.preventDefault(); send(document.querySelector('[data-ask-in]').value); });
  document.addEventListener('input', e => { if (e.target.matches('[data-ask-in]')) chat.draft = e.target.value; });
  document.addEventListener('click', e => { if (e.target.closest('[data-ask-mic]')) { mic(); return; } const b = e.target.closest('[data-askq]'); if (b) send(b.dataset.askq); });
})();
