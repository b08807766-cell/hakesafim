LazyApp.catIc = (name, inc) => {
  const M = [[/סופר/, 'cart', 'teal'], [/בחוץ|פיצה/, 'food', 'orange'], [/מאפיה/, 'bread', 'yellow'], [/ביגוד/, 'shirt', 'purple'], [/צדקה|מעשר|ערבים|חברים|סטלין|ברידער/, 'heart', 'red'], [/חשמל/, 'bolt', 'yellow'], [/מים/, 'drop', 'blue'], [/^גז/, 'flame', 'orange'], [/לימוד|למידה|שיעור/, 'book', 'blue'], [/מטפלת|מעון|ילדים/, 'baby', 'purple'], [/ביטוח/, 'shield', 'blue'], [/קופת/, 'pill', 'red'], [/מחשבים/, 'wifi', 'blue'], [/נייד/, 'phone', 'teal'], [/מנוי/, 'repeat', 'purple'], [/שכר דירה|דירה/, 'home', 'teal'], [/מוצרי בית/, 'box', 'orange'], [/רכישות/, 'bag', 'gray'], [/פנאי/, 'star', 'yellow'], [/מזומן/, 'wallet', 'gray']];
  const x = M.find(m => m[0].test(name || '')), k = x || [0, inc ? 'coins' : 'q', inc ? 'green' : 'gray'];
  return `<i class="cic" style="--k:var(--c-${inc ? 'green' : k[2]})">${LazyApp.helpers.icon(k[1])}</i>`;
};
// מילה קצרה (עד 3 אותיות) נספרת רק כמילה שלמה, כדי ש"מי" לא יתפוס את "יתומים" או "לאומי"
window.kwHit = (t, w) => w.length > 3 ? t.includes(w) : new RegExp('(^|[^\\u0590-\\u05FFa-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\u0590-\\u05FFa-z0-9])', 'i').test(t);
// הכספים שלנו: מסך הבית, מסך התקציב החודשי, וסיווג אוטומטי של תנועות.
// ---------- "חודש" לפי יום ההתחלה שנבחר בהגדרות (למשל מה-10 עד ה-9) ----------
(function () {
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const pad = n => String(n).padStart(2, '0');
  const start = () => Math.min(28, Math.max(1, +(LazyApp.helpers.settings || {}).month_start || 1));
  const shift = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  // מפתח החודש של תאריך: אם היום בחודש לפני יום ההתחלה, הוא שייך לחודש הקודם
  const key = v => {
    const s = typeof v === 'string' ? v.slice(0, 10) : (v instanceof Date ? v.toLocaleDateString('sv-SE') : '');
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s) || /^(\d{4})-(\d{2})-(\d{2})/.exec(new Date(v || 0).toLocaleDateString('sv-SE'));
    if (!m) return '';
    const k = `${m[1]}-${m[2]}`;
    return +m[3] < start() ? shift(k, -1) : k;
  };
  const range = k => { const [y, m] = k.split('-').map(Number); const S = start(); return { from: new Date(y, m - 1, S), to: new Date(y, m, S - 1) }; };
  const label = k => {
    if (!k) return '';
    const [y, m] = k.split('-').map(Number);
    // בספרות, כדי שיהיה ברור מאיזה תאריך עד איזה תאריך
    if (start() === 1) return `${m}/${y}`;
    const r = range(k);
    return `${r.from.getDate()}/${r.from.getMonth() + 1} עד ${r.to.getDate()}/${r.to.getMonth() + 1}`;
  };
  const now = () => key(new Date());
  const daysLeft = () => { const r = range(now()); const t = new Date(new Date().toDateString()); return Math.round((r.to - t) / 864e5); };
  // לאיזה חודש שייכת תנועה: הכנסה שנכנסת כמה ימים לפני תחילת החודש נספרת בחודש הבא; ואפשר לקבוע ידנית
  const early = () => { const v = (LazyApp.helpers.settings || {}).early_income_days; return v == null || v === '' ? 3 : Math.max(0, Math.min(9, +v || 0)); };
  const txKey = r => {
    const d = String((r && (r.date || r.created_at)) || '').slice(0, 10);
    const k = key(d);
    if (!k) return '';
    if (r.month_shift === 'לחודש הבא') return shift(k, 1);
    if (r.month_shift === 'לחודש הקודם') return shift(k, -1);
    if (r.kind === 'הכנסה' && early() > 0 && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + early());
      if (key(x.toLocaleDateString('sv-SE')) !== k) return shift(k, 1);
    }
    return k;
  };
  LazyApp.period = { start, key, shift, label, now, range, daysLeft, txKey, early };
  // השדה "מי" בתנועה: השם מההגדרות (כל משפחה והשם שלה)
  try {
    const f = BLUEPRINT.tables.find(t => t.id === 'tx').fields.find(x => x.id === 'who');
    Object.defineProperty(f, 'options', { get: () => [(LazyApp.helpers.settings || {}).owner || 'אני', 'אשתי'], configurable: true });
  } catch (_) { /* */ }
  // תנועות שלא נספרות בתקציב, בהכנסות ובמעשר: "לא נספר", "חייבים לנו", "החזר שקיבלנו"
  LazyApp.counted = r => !['לא נספר', 'חייבים לנו', 'החזר שקיבלנו'].includes(r && r.count);
  // מאיזה כרטיס אשראי: 4 הספרות האחרונות, מתוך המזהה שהבנק נותן לתנועה (isracard:<מספר הכרטיס>:...)
  LazyApp.cardOf = r => {
    if (!r || r.source !== 'כרטיס אשראי' || !r.ext_id) return '';
    const n = String(r.ext_id).replace(/^pend:/, '').split(':')[1] || '';
    return /\d{4}$/.test(n) ? n.slice(-4) : '';
  };
  // שם שנתתם לכרטיס (settings.card_names), ואם אין: שם החברה ו-4 הספרות
  LazyApp.cardName = (n, account) => { const m = (LazyApp.helpers && LazyApp.helpers.settings && LazyApp.helpers.settings.card_names) || {}; return (m[n] && String(m[n]).trim()) || `${account || 'כרטיס'} ${n}`; };
  LazyApp.cardLabel = r => { const n = LazyApp.cardOf(r); return n ? LazyApp.cardName(n, r.account) : ''; };
  // כמה יצא בכל כרטיס בחודש מסוים, מול התקציב של הכרטיס (settings.card_budgets)
  LazyApp.cardTotals = (h, key) => {
    const budgets = (h.settings && h.settings.card_budgets) || {};
    const map = {};
    for (const r of h.rows.tx || []) { const n = LazyApp.cardOf(r); if (n && !map[n]) map[n] = { n, account: r.account, sum: 0, cnt: 0, budget: +budgets[n] || 0 }; }
    for (const r of h.rows.tx || []) { const n = LazyApp.cardOf(r); if (!n || r.kind === 'הכנסה' || !LazyApp.counted(r) || LazyApp.period.txKey(r) !== key) continue; map[n].sum += +r.amount || 0; map[n].cnt++; }
    return Object.values(map).sort((a, b) => b.sum - a.sum);
  };
  // כללי סכום: העברה כללית (בלי שם מקבל) מזוהה לפי הסכום. למשל "העברה מהחשבון" מעל ₪ 4,000 = שכר דירה
  LazyApp.amountRule = (r, settings) => {
    const rules = Array.isArray(settings && settings.amount_rules) ? settings.amount_rules : [];
    const d = String(r.desc || ''), a = +r.amount || 0;
    const x = rules.find(x => x && x.cat && (x.kind || 'הוצאה') === r.kind && d.includes(x.match) && a >= (+x.min || 0) && a <= (+x.max || Infinity));
    return x ? x.cat : '';
  };
})();

(function () {
  'use strict';
  const EXP = ['הוצאות קבועות', 'הוצאות משתנות', 'צריכה שוטפת', 'מעשרות וצדקה'];
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const num = v => +v || 0;
  const budgetOf = c => num(c.target) || num(c.now);
  const fmtM = n => '\u2066₪ ' + Math.round(n).toLocaleString('en-US') + '\u2069';
  const ym = d => { const x = new Date(d); return isNaN(x) ? '' : `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
  const P = LazyApp.period;
  const thisYm = () => P.now();
  const monthLabel = k => P.label(k);
  const shiftYm = (k, n) => P.shift(k, n);
  const daysTo = iso => Math.round((new Date(String(iso).slice(0, 10) + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5);
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

  function monthData(h, key) {
    const cats = h.rows.categories || [];
    const tx = (h.rows.tx || []).filter(r => LazyApp.counted(r) && P.txKey(r) === key);
    const spentBy = {};
    let spent = 0, earned = 0, unsorted = 0;
    for (const r of tx) {
      const a = num(r.amount);
      if (r.kind === 'הכנסה') earned += a; else { spent += a; if (r.category) spentBy[r.category] = (spentBy[r.category] || 0) + a; }
      if (!r.category) unsorted++;
    }
    const earnedBy = {};
    for (const r of tx) if (r.kind === 'הכנסה' && r.category) earnedBy[r.category] = (earnedBy[r.category] || 0) + num(r.amount);
    const expCats = cats.filter(c => EXP.includes(c.group));
    const incCats = cats.filter(c => c.group === 'הכנסות');
    const yearlyExp = (h.rows.yearly || []).filter(y => y.kind !== 'הכנסה').reduce((a, y) => a + (num(y.target) || num(y.expected)), 0);
    const yearlyInc = (h.rows.yearly || []).filter(y => y.kind === 'הכנסה').reduce((a, y) => a + (num(y.target) || num(y.expected)), 0);
    const debtsMonthly = (h.rows.debts || []).filter(d => d.urgency !== 'נסגר').reduce((a, d) => a + num(d.payment) * (d.currency === 'דולר' ? 3.6 : 1), 0);
    return {
      cats, tx, spentBy, earnedBy, spent, earned, unsorted, expCats, incCats, yearlyExp, yearlyInc, debtsMonthly,
      budget: expCats.reduce((a, c) => a + budgetOf(c), 0),
      plannedIncome: incCats.reduce((a, c) => a + budgetOf(c), 0)
    };
  }

  const bar = (used, total) => {
    const p = pct(used, total);
    return `<div class="bar"><i class="${total && used > total + 0.5 ? 'over' : ''}" style="width:${Math.min(100, p)}%"></i></div>`;
  };

  // ---------- מסך הבית ----------
  LazyApp.view('home', (params, h) => {
    const key = thisYm();
    const d = monthData(h, key);
    const now = new Date();
    const daysLeft = P.daysLeft();
    const left = d.budget - d.spent;
    const hour = now.getHours();
    const hello = hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב';
    const owner = h.settings.owner || BLUEPRINT.owner || '';

    // חגים והוצאות שנתיות שמגיעות
    const upc = (h.rows.yearly || [])
      .filter(y => y.when && daysTo(y.when) >= 0 && daysTo(y.when) <= 365)
      .sort((a, b) => daysTo(a.when) - daysTo(b.when))
      .slice(0, 4);

    // התראה: קטגוריות שהגיעו ל-80% מהתקציב החודש (קודם מה שחרג)
    const warn = d.expCats
      .map(c => ({ c, used: d.spentBy[c.id] || 0, b: budgetOf(c) }))
      .filter(x => x.b > 0 && x.used / x.b >= 0.8)
      .sort((a, b) => b.used / b.b - a.used / a.b);
    const range = P.range(key), total = Math.round((range.to - range.from) / 864e5) + 1;
    const day = Math.min(total, Math.round((new Date(now.toDateString()) - range.from) / 864e5) + 1);
    const m0 = v => (v < 0 ? '−' : '') + (h.money(Math.abs(v)) || h.money(0));
    const bank = h.settings.bank_balance && typeof h.settings.bank_balance.amount === 'number' ? h.settings.bank_balance : null;
    const f = LazyApp.forecast(h), hasF = f.hasHistory && f.dE >= 3 && f.dT - f.dE >= 2;
    const box = LazyApp.box, nd = bank ? LazyApp.nextDays(h) : null;
    const at = bank && bank.at ? new Date(bank.at) : null, two = n => String(n).padStart(2, '0');
    const bankAt = !at || isNaN(at) ? '' : at.toDateString() === now.toDateString() ? `עודכן היום ב-${two(at.getHours())}:${two(at.getMinutes())}` : `עודכן ב-${at.getDate()}/${at.getMonth() + 1}`;

    // "דורש טיפול": שורה אחת לכל נושא, במקום פס לכל דבר
    const todo = [];
    const row = (icon, href, title, sub, cls = '') => todo.push(`<li><a class="todo__r ${cls}" href="${href}"><i>${h.icon(icon)}</i><span><b>${title}</b><small>${sub}</small></span>${h.icon('back', 'todo__go')}</a></li>`);
    if (LazyApp.loginText) for (const x of h.settings.login_issues || []) { const t = LazyApp.loginText(x); row('alert', '#/x/login', h.esc(t.title), t.sub, x.kind === 'stale' ? '' : 'bad'); }
    if (bank) {
      const up = Object.values(h.settings.card_upcoming || {}).filter(x => x && x.sum > 0.5 && new Date(x.date) > now).reduce((a, x) => a + x.sum, 0);
      const upAt = Object.values(h.settings.card_upcoming || {}).filter(x => x && x.sum > 0.5 && new Date(x.date) > now).map(x => new Date(x.date)).sort((x, y) => x - y)[0];
      if (up && bank.amount - up < 0) todo.push(`<li><button type="button" class="todo__r bad" data-openbox="bank"><i>${h.icon('alert')}</i><span><b>חיוב אשראי של ${h.money(up)} ב-${upAt.getDate()}/${upAt.getMonth() + 1}</b><small>היום חסרים בבנק ${h.money(up - bank.amount)} כדי לכסות אותו</small></span>${h.icon('back', 'todo__go')}</button></li>`);
    }
    const over = warn.filter(x => x.used > x.b + 0.5).sort((a, b) => (b.used - b.b) - (a.used - a.b));
    if (over.length) row('alert', '#/x/budget', over.length === 1 ? `חריגה מהתקציב ב${h.esc(over[0].c.name)}` : `${over.length} קטגוריות מעל התקציב`,
      over.slice(0, 2).map(x => `${h.esc(x.c.name)} ${h.money(x.used - x.b)}`).join(' · ') + (over.length > 3 ? ` · ועוד ${over.length - 2}` : over.length === 3 ? ' · ועוד אחת' : ''), 'bad');
    if (d.unsorted) row('list', '#/x/sort', d.unsorted === 1 ? 'תנועה אחת מחכה לקטגוריה' : `${d.unsorted} תנועות מחכות לקטגוריה`, 'מיון מהיר');
    if (LazyApp.maaser) {
      const mz = LazyApp.maaser.calc(h);
      if (mz.toGive > 0.5) row('coins', '#/x/maaser', `מעשר: נשאר להפריש ${h.money(mz.toGive)}`, mz.expTotal ? `אחרי מה שעוד צפוי לרדת: ${mz.expected.map(x => h.esc(x.name)).join(', ')}` : 'לחשבון ולרישום הפרשה');
    }
    if (LazyApp.reminders) for (const x of LazyApp.reminders.open(h).slice(0, 3)) row('bell', '#/t/reminders', h.esc(x.r.name), x.at === new Date().toLocaleDateString('sv-SE') ? 'תזכורת להיום' : `תזכורת מ-${+x.at.slice(8)}/${+x.at.slice(5, 7)}`);
    const owed = LazyApp.owedOpen ? LazyApp.owedOpen(h) : 0;
    if (owed > 0.5) row('wallet', '#/x/owed', `חייבים לנו ${h.money(owed)}`, 'הוצאות שעוד לא הוחזרו');

    const yearlyHtml = upc.map(y => {
      const dd = daysTo(y.when), months = Math.max(1, Math.ceil(dd / 30)), amt = num(y.target) || num(y.expected);
      return `<a class="upc" href="#/t/yearly/${h.esc(y.id)}">
        <span class="when">${dd <= 45 ? `<b>${dd}</b><small>ימים</small>` : `<b>${months}</b><small>חודשים</small>`}</span>
        <span class="main"><b>${h.esc(y.name)}</b><small>${h.esc(y.season || '')}${y.season ? ' · ' : ''}${h.esc(h.relDay(y.when))}</small></span>
        <span class="amt">${amt ? `<b class="ltr">${h.money(amt)}</b><small>${h.money(Math.ceil(amt / months))} בחודש</small>` : '<small>חסר סכום</small>'}</span></a>`;
    }).join('');
    const goal = num(h.settings.save_goal);

    // כל חלק בבית, לפי המזהה שלו. הסדר ומה מוצג: LazyApp.homeLayout
    const PART = {
      todo: () => `${todo.length ? `<section class="card todo"><h3>דורש טיפול</h3><ul>${todo.join('')}</ul></section>` : `<p class="todo-ok">${h.icon('check')}אין שום דבר שדורש טיפול</p>`}
      ${LazyApp.passCard ? LazyApp.passCard(h) : ''}`,
      days: () => LazyApp.daysCard(h),
      advice: () => LazyApp.adviceBox ? LazyApp.adviceBox(h) : '',
      pie: () => LazyApp.homePie ? box('pie', 'chart', 'לאן הלך הכסף', m0(d.spent), LazyApp.homePie(h)) : '',
      forecast: () => hasF ? box('forecast', 'calendar', f.end < 0 ? 'החודש ייסגר במינוס' : 'החודש ייסגר בפלוס', m0(f.end), LazyApp.forecastBox(h), f.end < 0) : '',
      bank: () => bank ? box('bank', 'card', 'היתרה בבנק', m0(bank.amount), LazyApp.homeBank(h), bank.amount < 0) : '',
      goal: () => LazyApp.goalBox ? box('goal', 'star', 'יעד חיסכון', goal ? m0(goal) : 'להגדיר', LazyApp.goalBox(h)) : '',
      yearly: () => box('yearly', 'candle', 'חגים ואירועים', upc.length ? h.esc(upc[0].name) : '', upc.length ? yearlyHtml + '<a class="box__all" href="#/t/yearly">לכל השנה</a>' : '<p class="muted">עוד לא הוספתם הוצאות שנתיות.</p><a class="box__all" href="#/t/yearly/new">להוספה</a>'),
      hcards: () => LazyApp.homeCards ? LazyApp.homeCards(h) : '',
      half: () => LazyApp.v2homeBox ? LazyApp.v2homeBox(h) : ''
    };
    const parts = LazyApp.homeLayout.list().filter(x => x.on).map(x => [x.kind, PART[x.id]()]).filter(x => x[1].trim());
    // קופסאות סמוכות יושבות יחד ברשת של שתיים בשורה
    const partsHtml = parts.map(([k, html], i) => k === 'box'
      ? `${i && parts[i - 1][0] === 'box' ? '' : '<div class="ngrid">'}${html}${parts[i + 1] && parts[i + 1][0] === 'box' ? '' : '</div>'}`
      : `<div class="hp hp--${k}">${html}</div>`).join('');
    LazyApp.homeLayout.pull();

    return `${h.top(h.settings.name || BLUEPRINT.name)}
      <div class="greet"><h1>${h.esc(hello)}${owner ? ', ' + h.esc(owner) : ''}</h1><p>${h.esc(now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div>
      <div class="day-of" aria-label="איפה אנחנו בחודש"><div><b>היום יום ${day} מתוך ${total} בחודש</b><small>החודש: ${h.esc(P.label(key))}</small></div><div class="day-of__bar"><i style="width:${Math.round(day / total * 100)}%"></i></div></div>

      <section class="fin-hero nh" aria-label="מצב הכסף">
        ${bank ? `<div class="nh__top"><small>בבנק עכשיו</small><em>${h.icon('check')}${bankAt}</em></div>
        <b class="${bank.amount < 0 ? 'neg' : ''}"><span class="ltr">${m0(bank.amount)}</span></b>` : `<div class="nh__top"><small>${d.earned >= d.spent ? 'החודש בפלוס' : 'החודש במינוס'}</small></div><b class="${d.earned < d.spent ? 'neg' : ''}"><span class="ltr">${m0(d.earned - d.spent)}</span></b>`}
        ${nd ? `<p class="nh__f">${nd.nextInc ? `ההכנסה הבאה: ${+nd.nextInc.at.slice(8)}/${+nd.nextInc.at.slice(5, 7)}, בערך <strong class="ltr">${h.money(Math.round(nd.nextInc.sum))}</strong>` : ''}</p>` : !bank && hasF ? `<p class="nh__f">עד סוף החודש ${f.end < 0 ? 'צפוי מינוס של בערך' : 'צפוי להישאר בערך'} <strong class="ltr${f.end < 0 ? ' neg' : ''}">${h.money(Math.abs(f.end)) || h.money(0)}</strong></p>` : ''}
        ${!d.budget ? `<a class="btn btn--primary btn--sm fin-hero__cta" href="#/x/budget-plan">${h.icon('list')}להגדיר תקציב בלחיצה אחת</a>` : `<a class="nh__bud" href="#/x/budget"><span><strong>${left >= 0 ? 'נשאר בתקציב' : 'מעל התקציב'}</strong><strong class="ltr">${m0(Math.abs(left))}</strong></span>${bar(d.spent, d.budget)}<small>יצאו ${m0(d.spent)} מתוך ${m0(d.budget)} · ${daysLeft > 1 ? `עוד ${daysLeft} ימים` : daysLeft === 1 ? 'מחר אחרון בחודש' : 'היום אחרון בחודש'}</small></a>`}
      </section>

      ${day <= 8 ? LazyApp.month3(h, shiftYm(key, -1), true) : ''}
      ${partsHtml}
      <a class="home-edit" href="#/x/home-edit">${h.icon('edit')}לסדר את מסך הבית</a>`;
  });

  // ---------- סידור הבית: כל אחד בוחר מה מוצג ובאיזה סדר ----------
  // נשמר במכשיר וגם בחשבון האישי (user_metadata), ולכן לא משפיע על שאר בני המשפחה
  LazyApp.homeLayout = (() => {
    const ALL = [
      ['todo', 'alert', 'דורש טיפול', 'חריגות, מיון, מעשר, חייבים לנו'],
      ['days', 'chart', 'הימים הקרובים', 'גרף של היתרה הצפויה בבנק', 'big'],
      ['advice', 'bell', 'מה כדאי לעשות עכשיו', 'עצות לפי הנתונים'],
      ['pie', 'chart', 'לאן הלך הכסף', 'העוגה של החודש', 'box'],
      ['forecast', 'calendar', 'צפי לסוף החודש', 'לפי הקצב עד עכשיו', 'box'],
      ['bank', 'card', 'היתרה בבנק', 'תרשים וחיובים קרובים', 'box'],
      ['goal', 'star', 'יעד חיסכון', 'כמה צפוי להישאר', 'box'],
      ['yearly', 'candle', 'חגים והוצאות שנתיות', 'מה מגיע בקרוב', 'box'],
      ['hcards', 'card', 'כרטיסי אשראי', 'כמה יצא בכל כרטיס החודש', 'wide', 1],
      ['half', 'rows', 'נכנס מול יצא', 'גרף של חצי שנה', 'wide', 1]
    ].map(([id, icon, name, sub, kind, off]) => ({ id, icon, name, sub, kind: kind || 'card', off: !!off }));
    const read = () => { try { const v = JSON.parse(localStorage.homeLayout || 'null'); return v && Array.isArray(v.order) ? v : null; } catch (_) { return null; } };
    let cur = read(), pulled = false, timer = 0;
    const local = () => { try { if (cur) localStorage.homeLayout = JSON.stringify(cur); } catch (_) { /* בלי זיכרון במכשיר */ } };
    const list = () => {
      const order = cur ? cur.order : [], hide = cur ? cur.hide || [] : [];
      const known = order.map(id => ALL.find(x => x.id === id)).filter(Boolean);
      ALL.forEach((x, i) => { if (!known.includes(x)) { const p = known.indexOf(ALL[i - 1]); known.splice(i ? (p < 0 ? known.length : p + 1) : 0, 0, x); } });
      return known.map(x => ({ ...x, on: order.includes(x.id) ? !hide.includes(x.id) : !x.off }));
    };
    const save = l => {
      cur = { order: l.map(x => x.id), hide: l.filter(x => !x.on).map(x => x.id), at: Date.now() };
      local();
      const h = LazyApp.helpers;
      if (!h.live || !h.cloud) return;
      clearTimeout(timer); // כמה לחיצות ברצף נשמרות פעם אחת
      timer = setTimeout(async () => {
        const { error } = await h.cloud.auth.updateUser({ data: { home_layout: cur } }).catch(e => ({ error: e }));
        if (error) h.toast('נשמר רק במכשיר הזה');
      }, 900);
    };
    // פעם אחת בכל פתיחה: אם סידרת במכשיר אחר, מביאים את הסידור משם
    const pull = async () => {
      const h = LazyApp.helpers;
      if (pulled || !h.live || !h.cloud) return;
      pulled = true;
      try {
        const { data } = await h.cloud.auth.getUser();
        const r = data && data.user && data.user.user_metadata && data.user.user_metadata.home_layout;
        if (!r || !Array.isArray(r.order) || (cur && cur.at >= r.at)) return;
        cur = r; local();
        if (/^#?\/?$/.test(location.hash)) { const y = window.scrollY; h.render(); window.scrollTo(0, y); }
      } catch (_) { /* אין רשת: נשאר הסידור שבמכשיר */ }
    };
    return { list, save, pull, reset: () => save(ALL.map(x => ({ ...x, on: !x.off }))) };
  })();

  LazyApp.view('home-edit', (params, h) => {
    const l = LazyApp.homeLayout.list();
    return `${h.top('סידור מסך הבית', 'מה מוצג ובאיזה סדר', '#/')}
      <p class="he-note">החצים מזיזים למעלה ולמטה. המתג מציג או מסתיר. הכול נשמר לבד, ורק אצלך.</p>
      <section class="card he"><ul>${l.map((x, i) => `<li class="${x.on ? '' : 'off'}">
        <span class="he__mv"><button type="button" data-he="up" data-id="${x.id}" aria-label="להעלות: ${x.name}"${i ? '' : ' disabled'}>${h.icon('back')}</button><button type="button" data-he="down" data-id="${x.id}" aria-label="להוריד: ${x.name}"${i < l.length - 1 ? '' : ' disabled'}>${h.icon('back')}</button></span>
        <span class="he__t"><b>${x.name}</b><small>${x.sub}</small></span>
        <button type="button" class="he__sw" role="switch" aria-checked="${x.on}" aria-label="להציג: ${x.name}" data-he="sw" data-id="${x.id}"><i></i></button></li>`).join('')}</ul></section>
      <div class="btn-row"><a class="btn btn--primary" href="#/">לראות את הבית</a><button type="button" class="btn btn--ghost" data-he="reset">לחזור לסידור הרגיל</button></div>
      <p class="sum-note">הכרטיס הראשי, עם היתרה והתקציב, תמיד נשאר למעלה.</p>`;
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-he]');
    if (!b) return;
    const h = LazyApp.helpers, L = LazyApp.homeLayout, act = b.dataset.he, id = b.dataset.id, l = L.list(), i = l.findIndex(x => x.id === id);
    if (act === 'reset') { L.reset(); h.toast('חזר לסידור הרגיל'); }
    else if (act === 'sw') { l[i].on = !l[i].on; L.save(l); }
    else { const j = act === 'up' ? i - 1 : i + 1; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; L.save(l); }
    const y = window.scrollY;
    h.render();
    window.scrollTo(0, y);
    const again = id && document.querySelector(`[data-he="${act}"][data-id="${id}"]`);
    if (again && !again.disabled) again.focus({ preventScroll: true });
  });

  // קופסה שנפתחת בלחיצה. האפליקציה זוכרת במכשיר מה פתוח
  const OPEN = (() => { try { return new Set(JSON.parse(localStorage.openBoxes || '[]')); } catch (_) { return new Set(); } })();
  const keepOpen = () => { try { localStorage.openBoxes = JSON.stringify([...OPEN]); } catch (_) { /* בלי זיכרון */ } };
  LazyApp.boxOpen = id => OPEN.has(id);
  LazyApp.box = (id, icon, title, value, inner, neg) => inner ? `<details class="card box" data-box="${id}"${OPEN.has(id) ? ' open' : ''}><summary><i class="box__ic">${LazyApp.helpers.icon(icon)}</i><b>${title}</b><span class="box__v ${neg ? 'neg' : ''}">${value}</span>${LazyApp.helpers.icon('back', 'box__go')}</summary><div class="box__in">${inner}</div></details>` : '';
  document.addEventListener('toggle', e => {
    const id = e.target.dataset && e.target.dataset.box;
    if (!id || !e.target.isConnected) return;
    if (e.target.open) OPEN.add(id); else OPEN.delete(id);
    keepOpen();
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-openbox]');
    const el = b && document.querySelector(`[data-box="${b.dataset.openbox}"]`);
    if (!b) return;
    if (!el) { location.hash = b.dataset.openbox === 'bank' ? '#/t/tx' : '#/x/reports'; return; } // החלק הוסתר מהבית
    el.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // ---------- תקציב חודשי (כמו "תמונת מצב חודשית" באקסל) ----------
  LazyApp.view('budget', (params, h) => {
    const key = /^\d{4}-\d{2}$/.test(params.get('m') || '') ? params.get('m') : thisYm();
    const d = monthData(h, key);
    const groupTable = (title, cats, actualBy) => {
      const inc = title === 'הכנסות';
      const all = cats.map(c => ({ c, act: actualBy[c.id] || 0, b: budgetOf(c) })).filter(x => x.act > 0 || x.b > 0);
      if (!all.length) return '';
      all.sort((a, b) => inc ? b.act - a.act : (b.b && b.act > b.b) - (a.b && a.act > a.b) || b.act - a.act || b.b - a.b);
      const act = all.reduce((a, x) => a + x.act, 0), b = all.reduce((a, x) => a + x.b, 0);
      return `<section class="card fin-card bg"><div class="bg__h"><h3>${h.esc(title)}</h3><span><b class="ltr">${h.money(act) || h.money(0)}</b>${b ? ` ${inc ? 'מתוך צפי של' : 'מתוך'} <bdi class="ltr">${h.money(b)}</bdi>` : ''}</span></div>
        ${all.map(x => `<a class="budget-row" href="#/t/categories/${h.esc(x.c.id)}${key === thisYm() ? '' : '?m=' + key}"><div class="top-line"><b>${LazyApp.catIc(x.c.name)}${h.esc(x.c.name)}</b><span><bdi class="ltr bg__a">${h.money(x.act) || h.money(0)}</bdi></span></div>
          ${x.b ? (inc ? `<div class="bar"><i class="ok" style="width:${Math.min(100, pct(x.act, x.b))}%"></i></div>` : bar(x.act, x.b)) + `<small class="ofb">מתוך <bdi class="ltr">${h.money(x.b)}</bdi></small>` : ''}
          ${!inc && x.b && x.act > x.b + 0.5 ? `<small class="over">חריגה של ${h.money(x.act - x.b)}</small>` : !inc && x.b && Math.abs(x.act - x.b) <= 0.5 ? `<small class="okp">${h.icon('check')}שולם במלואו</small>` : ''}</a>`).join('')}</section>`;
    };
    const sumNow = list => list.reduce((a, c) => a + num(c.now), 0);
    const sumTarget = list => list.reduce((a, c) => a + budgetOf(c), 0);
    const incNow = sumNow(d.incCats) + d.yearlyInc / 12, incTarget = sumTarget(d.incCats) + d.yearlyInc / 12;
    const expNow = sumNow(d.expCats) + d.yearlyExp / 12, expTarget = sumTarget(d.expCats) + d.yearlyExp / 12;
    const line = (label, a, b, strong) => `<tr class="${strong ? 'sum' : ''}"><td>${label}</td><td class="n">${h.money(a) || h.money(0)}</td><td class="n">${h.money(b) || h.money(0)}</td></tr>`;
    const v2 = LazyApp.v2strip ? (() => {
      const has = d.budget > 0;
      const left = has ? d.budget - d.spent : d.earned - d.spent;
      const p = has ? Math.round(d.spent / d.budget * 100) : 0;
      const isNow = key === thisYm();
      const days = isNow ? P.daysLeft() + 1 : 0;
      const over = d.expCats.filter(c => budgetOf(c) && (d.spentBy[c.id] || 0) > budgetOf(c)).map(c => [c.name, (d.spentBy[c.id] || 0) - budgetOf(c)]).sort((a, b) => b[1] - a[1]);
      const big = d.expCats.map(c => [c, d.spentBy[c.id] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
      return `<section class="mzx bdx">
        <div class="mzx__head">
          <small>${has ? (left >= 0 ? 'נשאר להוציא החודש' : 'חרגתם מהתקציב') : (left >= 0 ? 'נשאר החודש' : 'יצא יותר ממה שנכנס')}</small>
          <b class="ltr ${left < 0 ? 'neg' : ''}">${fmtM(Math.abs(left))}</b>
          <span>${h.esc(monthLabel(key))}${isNow && days > 1 ? ` · עוד ${days - 1} ימים` : ''}</span>
        </div>
        ${has ? `<div class="mzx__bar"><i class="${p > 100 ? 'over' : ''}" style="width:${Math.min(100, p)}%"></i></div>
        <p class="mzx__pct">ניצלתם <b>${p}%</b> מהתקציב</p>` : ''}
        <div class="mzx__eq">
          ${has ? `<div><small>התקציב</small><b class="ltr">${fmtM(d.budget)}</b><em>סך היעדים של ההוצאות</em></div>`
                : `<div><small>נכנס</small><b class="ltr">${fmtM(d.earned)}</b><em>הכנסות החודש</em></div>`}
          <span class="mzx__op">−</span>
          <div><small>יצא</small><b class="ltr">${fmtM(d.spent)}</b><em>הוצאות החודש עד עכשיו</em></div>
          <span class="mzx__op">=</span>
          <div class="mzx__res ${left < 0 ? 'neg' : ''}"><small>${left >= 0 ? 'נשאר' : 'חריגה'}</small><b class="ltr">${fmtM(Math.abs(left))}</b><em>${has ? (left >= 0 ? 'אפשר עוד להוציא' : 'מעל התקציב') : 'עוד לא הוגדר תקציב'}</em></div>
        </div>
        ${has ? `<p class="mzx__pct" style="margin-top:12px">נכנס החודש: <b class="ltr">${fmtM(d.earned)}</b></p>` : ''}
        ${d.unsorted ? `<a class="bdx__sort" href="#/x/sort">${h.icon('clock')}${d.unsorted === 1 ? 'תנועה אחת מחכה' : d.unsorted + ' תנועות מחכות'} לקטגוריה, ולכן עוד לא נספרו בתקציב</a>` : ''}
      </section>`;
    })() : '';
    return `${h.top('תקציב חודשי', monthLabel(key))}
      ${v2}
      <div class="month-pick">
        <a class="btn btn--ghost btn--sm" href="#/x/budget?m=${shiftYm(key, -1)}">החודש הקודם</a>
        <b>${monthLabel(key)}</b>
        <a class="btn btn--ghost btn--sm" href="#/x/budget?m=${shiftYm(key, 1)}">החודש הבא</a>
      </div>
      <a class="sum-ready sum-ready--sm" href="#/x/summary?m=${key}">${h.icon('chart')}<span><b>סיכום החודש במבט אחד</b></span></a>
      ${EXP.map(g => groupTable(g, d.expCats.filter(c => c.group === g), d.spentBy)).join('')}
      ${groupTable('הכנסות', d.incCats, d.earnedBy)}
      ${LazyApp.box('plan', 'board', 'התכנון לחודש רגיל', '', `<p class="muted">לפי הסכומים שהגדרתם בקטגוריות, כולל החלק החודשי של ההוצאות השנתיות.</p>
        <table class="grp-table"><thead><tr><th></th><th class="n">היום</th><th class="n">היעד שלנו</th></tr></thead><tbody>
          ${line('הכנסות לחודש (כולל שנתיות)', incNow, incTarget)}
          ${line('הוצאות לחודש (כולל שנתיות)', expNow, expTarget)}
          ${line('הפרש חודשי', incNow - expNow, incTarget - expTarget, true)}
          ${line('החזרי חובות לחודש', d.debtsMonthly, d.debtsMonthly)}
          ${line('הפרש כולל החזרי חובות', incNow - expNow - d.debtsMonthly, incTarget - expTarget - d.debtsMonthly, true)}
        </tbody></table>
`)}
      <div class="btn-row"><a class="btn btn--ghost" href="#/t/categories">${h.icon('edit')}עריכת קטגוריות ויעדים</a></div>`;
  });

  // ---------- סיווג אוטומטי ----------
  // תנועה בלי קטגוריה: מחפשים מילה מתוך "מילים לזיהוי" שמופיעה בתיאור.
  // תנועה שסיווגתם ידנית: התיאור נוסף למילים של הקטגוריה, כדי שבפעם הבאה זה יקרה לבד.
  const words = c => String(c.keywords || '').split(/[,،\n]/).map(w => w.trim()).filter(Boolean);
  function guess(desc, cats) {
    const t = String(desc || '');
    let best = null, len = 0;
    for (const c of cats) for (const w of words(c)) if (w.length > len && kwHit(t, w)) { best = c; len = w.length; }
    return best;
  }
  LazyApp.beforeSave = async (tableId, row, old, h) => {
    if (tableId !== 'tx') return row;
    const cats = h.rows.categories || [];
    if (!row.category && row.desc) {
      const pool = cats.filter(c => (row.kind === 'הכנסה') === (c.group === 'הכנסות'));
      const c = guess(row.desc, pool);
      if (c) row.category = c.id;
      else if (!old) row.category = LazyApp.amountRule(row, h.settings) || '';
    } else if (row.category && row.desc && (!old || old.category !== row.category)) {
      const c = cats.find(x => x.id === row.category);
      const key = String(row.desc).trim().split(/\s+/).slice(0, 2).join(' ');
      if (c && key.length >= 3 && !/^(העברה|העברת|זיכוי|חיוב|תשלום|הוראת|ביט|פייבוקס)/.test(key) && guess(row.desc, [c]) !== c) {
        await h.save('categories', { ...c, keywords: [...words(c), key].join(', ') });
      }
    }
    return row;
  };

  // ---------- תרשימים לסיכום החודשי (SVG פשוט, בלי ספריות) ----------
  const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'];
  const OTHER = '#9aa5ab';
  const fmtS = n => '\u2066₪ ' + Math.round(n).toLocaleString('en-US') + '\u2069';
  const kfmt = n => { const a = Math.abs(n); return a >= 1000 ? (Math.round(a / 100) / 10).toLocaleString('en-US') + 'K' : String(Math.round(a)); };
  const MONTHS_S = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
  const shortLabel = k => { const r = P.range(k); return MONTHS_S[r.from.getMonth()]; };
  // עמודה עם פינות עגולות רק למעלה
  const colPath = (x, y, w, h) => { if (h <= 0) return ''; const r = Math.min(4, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };

  // לאן הלך הכסף: פס אחד מחולק לפי קטגוריות + מקרא עם סכומים
  // עוגה של החודש הנוכחי למסך הבית
  // יתרה בעו"ש כמו בבנק, וכמה עוד ירד מהאשראי
  document.addEventListener('change', async e => {
    const el = e.target.closest('[data-banklow]');
    if (!el) return;
    const v = Math.max(0, Math.round(+el.value || 0));
    await LazyApp.saveSettings({ bank_low: v, alerted_low: false });
    LazyApp.helpers.toast(v ? `נשמר: תקבל מייל כשהיתרה יורדת מתחת ל-${v.toLocaleString('en-US')} ₪` : 'ההתראה כובתה');
  });
  // שורה קצרה ליד "החודש בפלוס": היתרה האמיתית בבנק, והסבר למה זה מספר אחר
  LazyApp.bankLine = h => {
    const b = h.settings && h.settings.bank_balance;
    if (!b || typeof b.amount !== 'number') return '';
    return `<details class="v2-bankline"><summary><span>יתרה בבנק עכשיו</span><b class="ltr ${b.amount < 0 ? 'neg' : ''}">${b.amount < 0 ? '−' : ''}${fmtS(Math.abs(b.amount))}</b><em>למה זה שונה?</em></summary>
      <p>"החודש בפלוס" הוא רק החשבון של החודש הזה: כמה נכנס פחות כמה יצא. הוא מתחיל כל חודש מאפס.</p>
      <p>היתרה בבנק כוללת גם את מה שנשאר או חסר מהחודשים הקודמים, את חיוב האשראי הרגיל על קניות של החודש הקודם, ולא כוללת מה ששילמתם במזומן.</p></details>`;
  };

  LazyApp.homeBank = h => {
    const b = h.settings && h.settings.bank_balance;
    if (!b || typeof b.amount !== 'number') return '';
    const at = new Date(b.at);
    const mins = Math.round((Date.now() - at) / 6e4);
    const when = mins < 2 ? 'עכשיו' : mins < 60 ? `לפני ${mins} דקות` : at.toDateString() === new Date().toDateString() ? `היום ב-${at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}` : `${at.getDate()}/${at.getMonth() + 1} ב-${at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}`;
    const up = Object.entries(h.settings.card_upcoming || {}).map(([n, v]) => ({ n, ...v })).filter(x => x.sum > 0.5 && new Date(x.date) > new Date()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const upSum = up.reduce((a, x) => a + x.sum, 0);
    const after = b.amount - upSum;
    const d = iso => { const x = new Date(iso); return `${x.getDate()}/${x.getMonth() + 1}`; };
    const neg = v => v < 0 ? 'neg' : '';
    // תרשים: היתרה בסוף כל יום מתחילת החודש (לפי יום ההתחלה שבהגדרות)
    const S = Math.min(28, Math.max(1, +h.settings.month_start || 1));
    const t0 = new Date(); const st = new Date(t0.getFullYear(), t0.getMonth() - (t0.getDate() < S ? 1 : 0), S);
    const iso = x => x.toLocaleDateString('sv-SE');
    const days = b.days || {};
    const pts = [];
    for (let x = new Date(st); iso(x) <= iso(t0); x.setDate(x.getDate() + 1)) { const k = iso(x); if (typeof days[k] === 'number') pts.push([k, days[k]]); }
    if (pts.length && pts[pts.length - 1][0] === iso(t0)) pts[pts.length - 1][1] = b.amount; else pts.push([iso(t0), b.amount]);
    const low = +h.settings.bank_low || 0;
    let chart = '';
    if (pts.length >= 3) {
      const W = 320, Hh = 110, pad = 6;
      const DAY = 864e5, dOf = k => new Date(k + 'T12:00:00');
      const end = new Date(st.getFullYear(), st.getMonth() + 1, S - 1, 12);
      const N = Math.round((end - dOf(iso(st))) / DAY) + 1;
      const di = k => Math.round((dOf(k) - dOf(iso(st))) / DAY);
      // צפי עד סוף החודש: חיובי האשראי בתאריך שלהם, וההפרשות הקבועות שעוד לא ירדו (למשל חברים ב-20)
      const ev = up.map(x => ({ k: new Date(x.date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }), v: -x.sum }));
      try { const mz = LazyApp.maaser && LazyApp.maaser.calc(h); for (const x of (mz && mz.expected) || []) if (x.day) { const k = iso(new Date(st.getFullYear(), st.getMonth() + (x.day < S ? 1 : 0), x.day)); ev.push({ k, v: -x.amount }); } } catch (_) { /* בלי צפי מעשר */ }
      const todayK = iso(t0), endK = iso(end);
      const fut = [[todayK, b.amount]];
      let run = b.amount;
      for (const e of ev.filter(e => e.k > todayK && e.k <= endK).sort((a, c) => a.k.localeCompare(c.k))) { fut.push([e.k, run]); run += e.v; fut.push([e.k, run]); }
      if (fut[fut.length - 1][0] !== endK) fut.push([endK, run]);
      const hasFut = fut.length > 2 || run !== b.amount;
      const vals = pts.map(p => p[1]).concat(hasFut ? fut.map(p => p[1]) : [], low ? [low] : [], [0]);
      const mn = Math.min(...vals), mx = Math.max(...vals), rg = (mx - mn) || 1;
      const X = k => W - pad - di(k) * (W - 2 * pad) / Math.max(1, N - 1); // מימין לשמאל: היום הראשון מימין
      const Y = v => pad + (mx - v) * (Hh - 2 * pad) / rg;
      const path = arr => arr.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
      const line = path(pts);
      const minP = pts.reduce((a, p) => p[1] < a[1] ? p : a, pts[0]);
      const dd = k => `${+k.slice(8, 10)}/${+k.slice(5, 7)}`;
      chart = `<figure class="home-bank__chart"><figcaption>היתרה מתחילת החודש${hasFut ? ', והצפי עד סופו' : ''}</figcaption>
        <svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="תרשים היתרה בבנק מ-${dd(pts[0][0])} עד היום. הכי נמוך: ${Math.round(minP[1])} שקלים ב-${dd(minP[0])}.${hasFut ? ` צפי לסוף החודש: ${Math.round(run)} שקלים.` : ''}">
          ${mn < 0 ? `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="z"/>` : ''}
          ${low ? `<line x1="0" x2="${W}" y1="${Y(low)}" y2="${Y(low)}" class="lo"/>` : ''}
          <path d="${line} L${X(pts[pts.length - 1][0]).toFixed(1)},${Hh} L${X(pts[0][0]).toFixed(1)},${Hh} Z" class="ar"/>
          <path d="${line}" class="ln"/>
          ${hasFut ? `<path d="${path(fut)}" class="fc${run < 0 ? ' fc--neg' : ''}"/><circle cx="${X(endK)}" cy="${Y(run)}" r="3.5" class="fdot${run < 0 ? ' fc--neg' : ''}"/>` : ''}
          <circle cx="${X(todayK)}" cy="${Y(b.amount)}" r="4" class="dot"/>
        </svg>
        <div class="home-bank__axis"><span>${dd(iso(st))}</span><span>הכי נמוך: <b class="ltr">${minP[1] < 0 ? '−' : ''}${fmtS(Math.abs(minP[1]))}</b> ב-${dd(minP[0])}</span><span>${dd(endK)}</span></div>
        ${hasFut ? `<p class="home-bank__fc"><i></i>צפי ל-${dd(endK)}, לפי האשראי וההפרשות הקבועות: <b class="ltr ${neg(run)}">${run < 0 ? '−' : ''}${fmtS(Math.abs(run))}</b><small>בלי משכורות והוצאות חדשות</small></p>` : ''}</figure>`;
    }
    const lowRow = `<label class="home-bank__low">${h.icon('bell')}<span>מייל כשהיתרה יורדת מתחת ל-</span><span class="home-bank__lowin"><input type="number" inputmode="numeric" min="0" step="100" dir="ltr" data-banklow value="${low || ''}" placeholder="למשל 1000" aria-label="סכום להתראה על יתרה נמוכה"><span>₪</span></span></label>`;
    return `<section class="card home-bank">
      <div class="home-bank__top"><span class="home-bank__ic">${h.icon('home')}</span><div><small>יתרה בבנק עכשיו</small><b class="ltr ${neg(b.amount)}">${b.amount < 0 ? '−' : ''}${fmtS(Math.abs(b.amount))}</b><span>כמו שהבנק מראה · עודכן ${when}</span></div></div>
      ${after < 0 && up.length ? `<p class="home-bank__warn">${h.icon('alert')}<span>שים לב: אחרי החיוב ב-${d(up[0].date)} החשבון צפוי להיכנס למינוס של <b class="ltr">${fmtS(Math.abs(after))}</b></span></p>` : ''}
      ${chart}
      ${up.length ? `<ul class="home-bank__up">${up.map(x => `<li><span>עוד ירד מ${h.esc(LazyApp.cardName(x.n, x.account))} ב-${d(x.date)}</span><b class="ltr">−${fmtS(x.sum)}</b></li>`).join('')}
        <li class="home-bank__after"><span>אחרי החיובים יישאר בערך</span><b class="ltr ${neg(after)}">${after < 0 ? '−' : ''}${fmtS(Math.abs(after))}</b></li></ul>` : ''}
      ${lowRow}
    </section>`;
  };

  LazyApp.homeCards = h => {
    const list = LazyApp.cardTotals(h, P.now()).filter(c => c.sum > 0 || c.budget);
    if (!list.length) return '';
    const topC = list[0];
    const warn = list.filter(c => c.budget && c.sum >= c.budget * 0.8);
    const name = c => h.esc(LazyApp.cardName(c.n, c.account));
    return `<a class="card home-cards" href="#/t/tx">
      <span class="home-cards__ic">${h.icon('card')}</span>
      <span class="home-cards__main"><b>החודש יצא הכי הרבה מ${name(topC)}: <bdi class="ltr">${fmtS(topC.sum)}</bdi></b>
        <small>${list.map(c => `${name(c)} <bdi class="ltr">${fmtS(c.sum)}</bdi>${c.budget ? ' מתוך <bdi class="ltr">' + fmtS(c.budget) + '</bdi>' : ''}`).join(' · ')}</small>
        ${warn.map(c => `<em class="${c.sum > c.budget ? 'over' : 'warn'}">${name(c)}: ${c.sum > c.budget ? 'חריגה של <bdi class="ltr">' + fmtS(c.sum - c.budget) + '</bdi> מהתקציב' : Math.round(c.sum / c.budget * 100) + '% מהתקציב, נשארו <bdi class="ltr">' + fmtS(c.budget - c.sum) + '</bdi>'}</em>`).join('')}
      </span></a>`;
  };

  LazyApp.homePie = h => {
    const cur = P.now();
    const cats = h.rows.categories || [];
    const by = {};
    for (const r of h.rows.tx || []) {
      if (r.kind === 'הכנסה' || !LazyApp.counted(r) || P.txKey(r) !== cur) continue;
      const k = r.category || '';
      by[k] = (by[k] || 0) + (+r.amount || 0);
    }
    const items = Object.entries(by).filter(([, v]) => v > 0).map(([id, used]) => ({ c: cats.find(c => c.id === id) || { id: '', name: 'מחכות לקטגוריה' }, used })).sort((a, b) => b.used - a.used);
    const total = items.reduce((a, x) => a + x.used, 0);
    if (!total) return '';
    return `<section class="card fin-card home-pie"><div class="home-pie__head"><h3>לאן הלך הכסף החודש</h3><a href="#/x/summary?m=${cur}">לסיכום המלא</a></div>${compositionChart(h, items, total)}</section>`;
  };

  function compositionChart(h, items, total, mid = 'סה"כ הוצאות', ariaWhat = 'ההוצאות') {
    if (!items.length || total <= 0) return '';
    const PIE = ['#1D5FC4', '#F47230', '#0FA3B8', '#F2A600', '#E25F8F', '#12805C', '#7A5AF8', '#B5651D'];
    const top = items.slice(0, 8);
    const rest = items.slice(8).reduce((a, x) => a + x.used, 0);
    const parts = top.map((x, i) => ({ name: x.c.name, id: x.c.id, v: x.used, color: PIE[i] }));
    if (rest > 0) parts.push({ name: 'שאר הקטגוריות', v: rest, color: OTHER });
    const sum = parts.reduce((a, p) => a + p.v, 0);
    // עוגה עם חור באמצע: כל פרוסה היא קשת על עיגול (stroke-dasharray), מתחילה למעלה ונעה עם כיוון השעון
    const R = 70, C = 2 * Math.PI * R, GAP = parts.length > 1 ? 2 : 0;
    let off = 0;
    const arcs = parts.map(p => {
      const len = p.v / sum * C;
      const seg = `<circle r="${R}" cx="100" cy="100" fill="none" stroke="${p.color}" stroke-width="34" stroke-dasharray="${Math.max(0, len - GAP).toFixed(2)} ${(C - Math.max(0, len - GAP)).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"><title>${h.esc(p.name)}: ${h.esc(h.money(p.v))} (${Math.round(p.v / sum * 100)}%)</title></circle>`;
      off += len;
      return seg;
    }).join('');
    const big = parts[0];
    return `<div class="pie">
      <div class="pie__ring" role="img" aria-label="חלוקת ${ariaWhat} לפי קטגוריה. הכי גדולה: ${h.esc(big.name)}, ${Math.round(big.v / sum * 100)}%">
        <svg viewBox="0 0 200 200" aria-hidden="true"><g transform="rotate(-90 100 100)">${arcs}</g></svg>
        <div class="pie__mid"><small>${mid}</small><b class="ltr">${fmtS(sum)}</b><span>${parts.length === 1 ? 'קטגוריה אחת' : items.length + ' קטגוריות'}</span></div>
      </div>
      <ul class="ch-legend pie__legend">${parts.map(p => `<li>${p.id ? `<a href="#/t/categories/${h.esc(p.id)}">` : '<span>'}<i style="background:${p.color}"></i><span class="n">${h.esc(p.name)}</span><span class="p">${Math.round(p.v / sum * 100)}%</span><b class="ltr">${fmtS(p.v)}</b>${p.id ? '</a>' : '</span>'}</li>`).join('')}</ul>
    </div>`;
  }

  // קצב ההוצאות לאורך החודש מול קצב התקציב
  function paceChart(h, d, key, budget) {
    const r = P.range(key);
    const days = Math.round((r.to - r.from) / 864e5) + 1;
    const byDay = new Array(days).fill(0);
    for (const t of d.tx) if (t.kind !== 'הכנסה') { const i = Math.round((new Date(String(t.date || t.created_at).slice(0, 10) + 'T00:00:00') - r.from) / 864e5); if (i >= 0 && i < days) byDay[i] += num(t.amount); }
    const today = Math.round((new Date(new Date().toDateString()) - r.from) / 864e5);
    const last = Math.min(days - 1, Math.max(0, today));
    const cum = []; let acc = 0;
    for (let i = 0; i <= last; i++) { acc += byDay[i]; cum.push(acc); }
    if (!acc && !budget) return '';
    const W = 340, H = 170, L = 8, R = 46, T = 14, B = 24;
    const max = Math.max(budget, acc, 1) * 1.08;
    // ציר הזמן מימין לשמאל (יום ראשון מימין)
    const X = i => W - R - (i / (days - 1)) * (W - R - L);
    const Y = v => T + (1 - v / max) * (H - T - B);
    const line = cum.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    const area = line + `L${X(cum.length - 1).toFixed(1)},${Y(0)}L${X(0).toFixed(1)},${Y(0)}Z`;
    const lastX = X(cum.length - 1), lastY = Y(acc);
    const grid = [0, max / 2 / 1.08, max / 1.08].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="ch-grid"/><text x="${W - R + 6}" y="${Y(v) + 4}" class="ch-tick" text-anchor="start">${kfmt(v)}</text>`).join('');
    const hits = cum.map((v, i) => `<rect x="${(X(i) - (W - R - L) / days / 2).toFixed(1)}" y="${T}" width="${((W - R - L) / days).toFixed(1)}" height="${H - T - B}" fill="transparent"><title>${r.from.getDate() + i > 0 ? new Date(r.from.getTime() + i * 864e5).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) : ''}: הוצאתם עד אז ${h.money(v)}</title></rect>`).join('');
    const ahead = budget > 0 && acc > budget * ((last + 1) / days);
    return `<svg class="ch-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="קצב ההוצאות בחודש">
        ${grid}
        ${budget > 0 ? `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(days - 1)}" y2="${Y(budget)}" class="ch-ref"/>` : ''}
        <path d="${area}" fill="${SERIES[0]}" opacity=".10"/>
        <path d="${line}" fill="none" stroke="${SERIES[0]}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${lastX}" cy="${lastY}" r="4.5" fill="${SERIES[0]}" stroke="var(--surface, #fff)" stroke-width="2"/>
        <text x="${W - R}" y="${H - 6}" class="ch-tick" text-anchor="end">${r.from.getDate()}/${r.from.getMonth() + 1}</text>
        <text x="${L}" y="${H - 6}" class="ch-tick" text-anchor="start">${r.to.getDate()}/${r.to.getMonth() + 1}</text>
        ${hits}
      </svg>
      <ul class="ch-key"><li><i style="background:${SERIES[0]}"></i>מה שהוצאתם</li>${budget > 0 ? '<li><i class="dash"></i>הקצב שמתאים לתקציב</li>' : ''}</ul>
      ${budget > 0 ? `<p class="ch-note">${ahead ? 'הוצאתם מהר יותר מהקצב של התקציב.' : 'הוצאתם בקצב שמתאים לתקציב או פחות.'}</p>` : ''}`;
  }

  // 6 חודשים: נכנס מול יצא
  function monthsChart(h, key) {
    const keys = Array.from({ length: 6 }, (_, i) => shiftYm(key, i - 5));
    const data = keys.map(k => { const m = monthData(h, k); return { k, in: m.earned, out: m.spent }; });
    if (!data.some(x => x.in || x.out)) return '';
    const W = 340, H = 180, L = 8, R = 46, T = 12, B = 26;
    const max = Math.max(...data.map(x => Math.max(x.in, x.out)), 1) * 1.08;
    const Y = v => T + (1 - v / max) * (H - T - B);
    const gw = (W - R - L) / 6, bw = Math.min(18, (gw - 14) / 2);
    const grid = [0, max / 2 / 1.08, max / 1.08].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="ch-grid"/><text x="${W - R + 6}" y="${Y(v) + 4}" class="ch-tick" text-anchor="start">${kfmt(v)}</text>`).join('');
    // החודש הכי ישן מימין
    const cols = data.map((x, i) => {
      const cx = W - R - gw * (i + 0.5);
      const inX = cx + 1, outX = cx - 1 - bw;
      return `<g class="ch-col${x.k === key ? ' on' : ''}">
        <path d="${colPath(inX, Y(x.in), bw, Y(0) - Y(x.in))}" fill="${SERIES[0]}"/>
        <path d="${colPath(outX, Y(x.out), bw, Y(0) - Y(x.out))}" fill="${SERIES[1]}"/>
        <text x="${cx}" y="${H - 8}" class="ch-tick${x.k === key ? ' b' : ''}" text-anchor="middle">${shortLabel(x.k)}</text>
        <rect x="${cx - gw / 2}" y="${T}" width="${gw}" height="${H - T - 8}" fill="transparent"><title>${label(x.k)}: נכנס ${h.money(x.in) || h.money(0)}, יצא ${h.money(x.out) || h.money(0)}</title></rect></g>`;
    }).join('');
    return `<svg class="ch-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="נכנס מול יצא ב-6 החודשים האחרונים">${grid}${cols}</svg>
      <ul class="ch-key"><li><i style="background:${SERIES[0]}"></i>נכנס</li><li><i style="background:${SERIES[1]}"></i>יצא</li></ul>
      <table class="grp-table ch-table"><thead><tr><th>חודש</th><th class="n">נכנס</th><th class="n">יצא</th><th class="n">נשאר</th></tr></thead><tbody>${data.slice().reverse().map(x => `<tr${x.k === key ? ' class="sum"' : ''}><td>${h.esc(label(x.k))}</td><td class="n">${h.money(x.in) || '–'}</td><td class="n">${h.money(x.out) || '–'}</td><td class="n" style="color:${x.in - x.out < 0 ? 'var(--c-red)' : 'var(--c-green)'}">${x.in - x.out < 0 ? '−' : ''}${h.money(Math.abs(x.in - x.out)) || h.money(0)}</td></tr>`).join('')}</tbody></table>`;
  }
  const label = k => monthLabel(k);

  // ---------- סיכום חודשי: מה היה בחודש שנגמר ----------
  LazyApp.view('summary', (params, h) => {
    const cur = thisYm();
    const key = /^\d{4}-\d{2}$/.test(params.get('m') || '') ? params.get('m') : shiftYm(cur, -1);
    const d = monthData(h, key);
    const prev = monthData(h, shiftYm(key, -1));
    const net = d.earned - d.spent;
    const m0 = v => h.money(v) || h.money(0);
    const byCat = d.expCats.map(c => ({ c, used: d.spentBy[c.id] || 0, b: budgetOf(c), was: prev.spentBy[c.id] || 0 })).filter(x => x.used > 0);
    const over = byCat.filter(x => x.b > 0 && x.used > x.b).sort((a, b) => (b.used - b.b) - (a.used - a.b));
    const good = byCat.filter(x => x.b > 0 && x.used <= x.b * 0.8 && ['צריכה שוטפת', 'הוצאות משתנות'].includes(x.c.group)).sort((a, b) => (b.b - b.used) - (a.b - a.used)).slice(0, 3);
    const top = [...byCat].sort((a, b) => b.used - a.used).slice(0, 6);
    const maxUsed = top.length ? top[0].used : 1;
    const big = d.tx.filter(r => r.kind !== 'הכנסה').sort((a, b) => num(b.amount) - num(a.amount)).slice(0, 5);
    const catName = id => ((d.cats.find(c => c.id === id) || {}).name || 'בלי קטגוריה');
    const diff = prev.spent > 0 ? Math.round(((d.spent - prev.spent) / prev.spent) * 100) : null;
    const cmp = diff === null ? '' : diff === 0 ? 'הוצאתם בדיוק כמו בחודש הקודם' : diff > 0
      ? `הוצאתם <b class="over">${diff}% יותר</b> מבחודש הקודם (${m0(prev.spent)})`
      : `הוצאתם <b class="plus">${-diff}% פחות</b> מבחודש הקודם (${m0(prev.spent)})`;
    const budgetLeft = d.budget - d.spent;
    const isCur = key === cur;
    const date = r => String(r.date || '').slice(0, 10).split('-').reverse().slice(0, 2).join('/');
    return `${h.top('סיכום חודשי', monthLabel(key), '#/')}
      <div class="month-pick">
        <a class="btn btn--ghost btn--sm" href="#/x/summary?m=${shiftYm(key, -1)}">החודש הקודם</a>
        <b>${monthLabel(key)}</b>
        ${isCur ? '<span></span>' : `<a class="btn btn--ghost btn--sm" href="#/x/summary?m=${shiftYm(key, 1)}">החודש הבא</a>`}
      </div>
      ${isCur ? `<p class="sum-note">החודש הזה עוד לא נגמר. הסיכום מתעדכן כל יום.</p>` : ''}
      <section class="fin-hero" aria-label="שורה תחתונה">
        <small>${net >= 0 ? 'סיימתם את החודש בפלוס' : 'סיימתם את החודש במינוס'}</small>
        <b><span class="ltr">${m0(Math.abs(net))}</span></b>
        <p>נכנס ${m0(d.earned)} · יצא ${m0(d.spent)}</p>
      </section>

      ${isCur ? '' : LazyApp.month3(h, key)}
      ${LazyApp.checkBox ? LazyApp.checkBox(h, key) : ''}
      <section class="card fin-card"><h3>מול התקציב</h3>
        <div class="io">
          <div class="in"><small>התקציב</small><b class="ltr">${m0(d.budget)}</b></div>
          <div class="out"><small>הוצאתם</small><b class="ltr">${m0(d.spent)}</b></div>
          <div class="net ${budgetLeft < 0 ? 'minus' : 'plus'}"><small>${budgetLeft < 0 ? 'מעל התקציב' : 'חסכתם מהתקציב'}</small><b class="ltr">${m0(Math.abs(budgetLeft))}</b></div>
        </div>
        ${cmp && isCur ? `<p class="sum-cmp">${cmp}</p>` : ''}
      </section>

      ${over.length ? `<section class="card fin-card"><h3>איפה חרגתם (${over.length})</h3>
        ${over.map(x => `<a class="budget-row" href="#/t/categories/${h.esc(x.c.id)}?m=${key}"><div class="top-line"><b>${h.esc(x.c.name)}</b><span class="over">חריגה של ${h.money(x.used - x.b)}</span></div>${bar(x.used, x.b)}</a>`).join('')}
      </section>` : d.budget > 0 && d.spent > 0 ? `<section class="card fin-card sum-good"><h3>${h.icon('check')}לא חרגתם באף קטגוריה</h3><p>כל הכבוד. כל הקטגוריות נשארו בתוך התקציב.</p></section>` : ''}

      ${good.length ? `<section class="card fin-card"><h3>איפה הצלחתם לחסוך</h3>
        ${good.map(x => `<a class="budget-row" href="#/t/categories/${h.esc(x.c.id)}?m=${key}"><div class="top-line"><b>${h.esc(x.c.name)}</b><span class="plus">נשארו ${h.money(x.b - x.used)}</span></div>${bar(x.used, x.b)}</a>`).join('')}
      </section>` : ''}

      <section class="card fin-card"><h3>לאן הלך הכסף</h3>
        ${compositionChart(h, [...byCat].sort((a, b) => b.used - a.used), d.spent) || '<div class="empty">אין הוצאות בחודש הזה</div>'}
      </section>
      ${(() => {
        const cats = h.rows.categories || [];
        const by = {};
        for (const r of h.rows.tx || []) if (r.kind === 'הכנסה' && LazyApp.counted(r) && P.txKey(r) === key) by[r.category || ''] = (by[r.category || ''] || 0) + num(r.amount);
        const items = Object.entries(by).filter(([, v]) => v > 0).map(([id, used]) => ({ c: cats.find(c => c.id === id) || { id: '', name: 'הכנסה בלי קטגוריה' }, used })).sort((a, b) => b.used - a.used);
        const tot = items.reduce((a, x) => a + x.used, 0);
        return tot ? `<section class="card fin-card"><h3>מאיפה נכנס הכסף</h3>${compositionChart(h, items, tot, 'סה"כ הכנסות', 'ההכנסות')}</section>` : '';
      })()}

      ${(() => { const c = paceChart(h, d, key, d.budget); return c ? `<section class="card fin-card"><h3>קצב ההוצאות בחודש</h3>${c}</section>` : ''; })()}

      ${(() => { const c = monthsChart(h, key); return c ? `<section class="card fin-card"><h3>נכנס מול יצא ב-6 חודשים</h3>${c}</section>` : ''; })()}

      ${big.length ? `<section class="card fin-card"><h3>ההוצאות הכי גדולות</h3>
        ${big.map(r => `<a class="sum-tx" href="#/t/tx/${h.esc(r.id)}"><span><b>${h.esc(r.desc || 'בלי תיאור')}</b><small>${date(r)} · ${h.esc(catName(r.category))}</small></span><b class="ltr">${h.money(r.amount)}</b></a>`).join('')}
      </section>` : ''}

      ${d.unsorted ? `<a class="alert-line" href="#/x/sort">${h.icon('clock')}${d.unsorted === 1 ? 'תנועה אחת' : d.unsorted + ' תנועות'} בלי קטגוריה בחודש הזה · למיון מהיר, כדי שהסיכום יהיה מדויק</a>` : ''}
      <div class="btn-row"><a class="btn btn--ghost" href="#/x/budget?m=${key}">${h.icon('chart')}לטבלת התקציב המלאה</a></div>`;
  });
})();

// ---------- המשפחה, הבוט והבנק (בראש מסך ההגדרות) ----------
(function () {
  'use strict';
  const h = LazyApp.helpers;
  const esc = h.esc;
  const intl = s => { let d = String(s || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('972')) return d; if (d.startsWith('0')) d = d.slice(1); return '972' + d; };
  const local = d => (d && d.startsWith('972') ? '0' + d.slice(3) : d || '');

  LazyApp.view('settingsTop', () => {
    const phones = h.settings.wa_phones || [];
    const sync = h.settings.bank_last_sync;
    return `<section class="card set"><h3>המשפחה</h3>
        ${h.live ? `<p class="muted">מי שמופיע כאן נכנס עם המייל שלו, ורואה ועורך הכל.</p>
        <div data-team><p class="muted">טוען...</p></div>
        <form data-team-add style="display:grid;gap:10px">
          <div class="f"><label for="t-email">המייל של אשתך</label><input id="t-email" type="email" dir="ltr" inputmode="email" placeholder="name@gmail.com"></div>
          <button class="btn btn--primary" type="submit">הוספה</button>
        </form>` : `<p class="demo-note">אחרי החיבור לענן מוסיפים כאן את המייל של אשתך, ושניכם רואים את אותם נתונים מכל טלפון.</p>`}
      </section>
      <section class="card set"><h3>הקו הטלפוני</h3>
        <p class="muted">מתקשרים לקו מכל טלפון, גם כשר, ומקישים הוצאה או הכנסה. הקו עונה רק למספרים שכאן.${h.settings.phone_line ? ` מספר הקו: <b dir="ltr">${esc(h.settings.phone_line)}</b>` : ''}</p>
        <div class="f"><label for="wa1">הטלפון שלך (אפשר את הכשר)</label><input id="wa1" data-wa="0" type="tel" inputmode="tel" dir="ltr" value="${esc(local(phones[0]))}" placeholder="050-0000000"></div>
        <div class="f"><label for="wa2">הטלפון של אשתך</label><input id="wa2" data-wa="1" type="tel" inputmode="tel" dir="ltr" value="${esc(local(phones[1]))}" placeholder="050-0000000"></div>
        <div class="f"><label for="wa3">טלפון נוסף שלך</label><input id="wa3" data-wa="2" type="tel" inputmode="tel" dir="ltr" value="${esc(local(phones[2]))}" placeholder="050-0000000"></div>
      </section>
      ${(() => {
        const cats = h.rows.categories || [];
        const EXPG = ['הוצאות קבועות', 'הוצאות משתנות', 'צריכה שוטפת', 'מעשרות וצדקה'];
        const exp = cats.filter(c => EXPG.includes(c.group)).sort((a, b) => String(a.name).localeCompare(String(b.name), 'he'));
        const inc = cats.filter(c => c.group === 'הכנסות').sort((a, b) => String(a.name).localeCompare(String(b.name), 'he'));
        const pick = (kind, list, n, saved) => Array.from({ length: n }, (_, i) => `<div class="pc-row"><b class="pc-num">${i + 1}</b><select data-pcat="${kind}" data-i="${i}" aria-label="מקש ${i + 1}"><option value="">— ריק —</option>${list.map(c => `<option value="${esc(c.id)}"${saved[i] === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>`).join('');
        return `<section class="card set"><h3>הקטגוריות בקו הטלפוני</h3>
        <p class="muted">בוחרים איזו קטגוריה תהיה בכל מקש. ככה זוכרים בעל פה ומקישים מיד, בלי לחכות. מקש ריק לא יוקרא. אם לא בוחרים כלום, הקו מקריא את הקטגוריות שהכי משתמשים בהן.</p>
        <h4 class="pc-h">הוצאות</h4><div class="pc-grid">${pick('exp', exp, 9, h.settings.phone_exp || [])}</div>
        <h4 class="pc-h">הכנסות</h4><div class="pc-grid">${pick('inc', inc, 4, h.settings.phone_inc || [])}</div>
      </section>`;
      })()}
      ${LazyApp.friendsSection ? LazyApp.friendsSection() : ''}
      <section class="card set"><h3>תחילת החודש</h3>
        <p class="muted">מאיזה יום בחודש סופרים את התקציב (למשל לפי יום המשכורת). מסך הבית, התקציב, ההתראות והתנועות יתחלקו לפי היום הזה.</p>
        <div class="f"><label for="mstart">החודש מתחיל ב-</label><select id="mstart" data-mstart>${Array.from({ length: 28 }, (_, i) => i + 1).map(d => `<option value="${d}"${d === (+h.settings.month_start || 1) ? ' selected' : ''}>${d} לחודש${d === 1 ? ' (רגיל)' : ''}</option>`).join('')}</select></div>
        <div class="f"><label for="early">הכנסה שנכנסת קצת לפני תחילת החודש</label><select id="early" data-early>${[0, 1, 2, 3, 4, 5, 7].map(d => `<option value="${d}"${d === LazyApp.period.early() ? ' selected' : ''}>${d === 0 ? 'נספרת לפי התאריך שלה' : `עד ${d} ימים לפני: נספרת בחודש הבא`}</option>`).join('')}</select></div>
        <p class="muted">למשל: משכורת שנכנסה ב-8 לחודש נספרת בחודש שמתחיל ב-10. אפשר גם לשנות חודש לתנועה אחת, בעריכה שלה, בשדה "שייך לחודש".</p>
      </section>
      <section class="card set"><h3>חיבור לבנק ולאשראי</h3>
        <p class="muted">${sync ? `עודכן לאחרונה ${esc(h.relDay(sync))} בשעה ${esc(new Date(sync).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }))}.` : 'עוד לא חובר. החיבור רץ מהמחשב שלך, והסיסמה של הבנק לא יוצאת ממנו.'}</p>
      </section>`;
  });

  async function loadTeam() {
    const box = document.querySelector('[data-team]');
    if (!box || !h.live) return;
    const { data, error } = await h.cloud.from('members').select('email, role').eq('workspace_id', h.workspace.id).order('created_at');
    if (error) { box.innerHTML = '<p class="muted">לא הצלחנו לטעון.</p>'; return; }
    const me = ((await h.cloud.auth.getUser()).data.user?.email || '').toLowerCase();
    box.innerHTML = `<div class="list">${data.map(m => `<div class="item"><span class="item__main"><b class="ltr">${esc(m.email)}</b><small>${m.role === 'owner' ? 'מנהל' : 'בן משפחה'}</small></span>${m.email.toLowerCase() === me ? '<span class="status" style="--c:var(--c-teal)">אתה</span>' : `<button class="btn btn--ghost btn--sm" data-team-del="${esc(m.email)}">הסרה</button>`}</div>`).join('')}</div>`;
  }
  const obs = new MutationObserver(() => { const b = document.querySelector('[data-team]'); if (b && !b.dataset.loaded) { b.dataset.loaded = '1'; loadTeam(); } });
  obs.observe(document.getElementById('app'), { childList: true, subtree: true });

  document.addEventListener('submit', async e => {
    if (!e.target.matches('[data-team-add]')) return;
    e.preventDefault();
    const email = document.getElementById('t-email').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { h.toast('נראה שחסר משהו במייל'); return; }
    const { error } = await h.cloud.from('members').upsert({ workspace_id: h.workspace.id, email, role: 'member' });
    if (error) { h.toast('ההוספה נכשלה'); return; }
    document.getElementById('t-email').value = '';
    h.toast(`${email} נוספה. עכשיו היא יכולה להיכנס עם המייל שלה`);
    loadTeam();
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-team-del]');
    if (!b) return;
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'לאשר?'; setTimeout(() => { b.classList.remove('sure'); b.textContent = 'הסרה'; }, 4000); return; }
    const { error } = await h.cloud.from('members').delete().eq('workspace_id', h.workspace.id).eq('email', b.dataset.teamDel);
    h.toast(error ? 'ההסרה נכשלה' : 'הוסר');
    loadTeam();
  });
  document.addEventListener('change', async e => {
    const pc = e.target.closest('[data-pcat]');
    if (pc) {
      const k = pc.dataset.pcat === 'inc' ? 'phone_inc' : 'phone_exp';
      const arr = [...(h.settings[k] || [])];
      while (arr.length <= +pc.dataset.i) arr.push('');
      arr[+pc.dataset.i] = pc.value;
      // אותה קטגוריה לא יכולה להיות בשני מקשים
      if (pc.value) arr.forEach((v, i) => { if (i !== +pc.dataset.i && v === pc.value) arr[i] = ''; });
      await LazyApp.saveSettings({ [k]: arr });
      h.toast(pc.value ? `נשמר: מקש ${+pc.dataset.i + 1}` : 'המקש התפנה');
      h.render();
      return;
    }
    const ea = e.target.closest('[data-early]');
    if (ea) { await LazyApp.saveSettings({ early_income_days: +ea.value }); h.toast('נשמר'); h.render(); return; }
    const ms = e.target.closest('[data-mstart]');
    if (ms) { await LazyApp.saveSettings({ month_start: +ms.value || 1, alerted: null }); h.toast(`נשמר. החודש מתחיל עכשיו ב-${ms.value} לחודש`); return; }
    const w = e.target.closest('[data-wa]');
    if (!w) return;
    const v = intl(w.value);
    if (w.value.trim() && v.length < 11) { h.toast('מספר טלפון לא תקין'); return; }
    const phones = [...(h.settings.wa_phones || [])];
    phones[+w.dataset.wa] = v;
    await LazyApp.saveSettings({ wa_phones: phones.map(x => x || '') });
    h.toast('נשמר');
  });
})();

// ---------- מסך התנועות: האחרונה ראשונה, מקובץ לפי חודש ויום, הכנסה בירוק והוצאה בבירור ----------
(function () {
  'use strict';
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const ui = { f: '', q: '' };
  const dateOf = r => String(r.date || r.created_at || '').slice(0, 10);
  const fmt = n => '⁦₪ ' + Math.round(n).toLocaleString('en-US') + '⁩';

  function dayLabel(iso) {
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return 'בלי תאריך';
    const diff = Math.round((new Date(new Date().toDateString()) - d) / 864e5);
    if (diff === 0) return 'היום';
    if (diff === 1) return 'אתמול';
    return `יום ${DAYS[d.getDay()]}, ${d.getDate()} ב${MONTHS[d.getMonth()]}`;
  }

  LazyApp.view('list:tx', (params, h) => {
    const cats = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c.name]));
    const all = [...(h.rows.tx || [])].sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
    const months = [];
    for (const r of all) {
      const mk = LazyApp.period.key(dateOf(r)) || '—';
      let m = months[months.length - 1];
      if (!m || m.key !== mk) months.push(m = { key: mk, inc: 0, exp: 0, days: [] });
      const inc = r.kind === 'הכנסה';
      if (LazyApp.counted(r)) { if (inc) m.inc += +r.amount || 0; else m.exp += +r.amount || 0; }
      let d = m.days[m.days.length - 1];
      if (!d || d.key !== dateOf(r)) m.days.push(d = { key: dateOf(r), rows: [] });
      d.rows.push(r);
    }
    const row = r => {
      const inc = r.kind === 'הכנסה';
      const cat = cats[r.category] || '';
      const text = [r.desc, cat, r.notes, r.account].filter(Boolean).join(' ').toLowerCase();
      return `<a class="txr ${inc ? 'inc' : 'exp'}${LazyApp.counted(r) ? '' : ' txr--skip'}" href="#/t/tx/${h.esc(r.id)}" data-k="${inc ? 'הכנסה' : 'הוצאה'}" data-t="${h.esc(text)}">
        <span class="txr__ic">${h.icon(inc ? 'coins' : 'wallet')}</span>
        <span class="txr__main"><b>${h.esc(r.desc || 'בלי תיאור')}</b><small>${!LazyApp.counted(r) ? `<i class="txr__tag">${h.esc(r.count)}${r.owed_by ? ': ' + h.esc(r.owed_by) : ''}</i>` : cat ? h.esc(cat) : '<em>מחכה לקטגוריה</em>'}${r.source ? ' · ' + h.esc(r.source) : ''}${LazyApp.counted(r) && LazyApp.period.txKey(r) !== LazyApp.period.key(dateOf(r)) ? ` · <i class="txr__tag">נספר ב-${h.esc(LazyApp.period.label(LazyApp.period.txKey(r)))}</i>` : ''}</small></span>
        <span class="txr__amt ltr">${inc ? '+' : '−'}${fmt(+r.amount || 0)}</span>${r.ext_id ? '' : `<button type="button" class="txr__del" data-txdel="${h.esc(r.id)}" aria-label="מחיקה">${h.icon('trash')}</button>`}</a>`;
    };
    const body = months.map(m => {
      const [y, mm] = m.key.split('-');
      return `<section class="txm" data-m>
        <header class="txm__head"><h2>${m.key === '—' ? '' : h.esc(LazyApp.period.label(m.key))}</h2>
          <div class="txm__sum"><span class="inc ltr">+${fmt(m.inc)}</span><span class="exp ltr">−${fmt(m.exp)}</span></div></header>
        ${m.days.map(d => `<div class="txd" data-d><div class="txd__head">${h.esc(dayLabel(d.key))}</div>${d.rows.map(row).join('')}</div>`).join('')}
      </section>`;
    }).join('');
    const nInc = all.filter(r => r.kind === 'הכנסה').length;
    return `${h.top('תנועות', `${all.length} תנועות`)}
      ${all.some(r => !r.category) ? `<a class="alert-line" href="#/x/sort">${h.icon('clock')}${(n => n === 1 ? 'תנועה אחת מחכה' : n + ' תנועות מחכות')(all.filter(r => !r.category).length)} לקטגוריה · למיון מהיר</a>` : ''}
      <div class="search">${h.icon('search')}<input type="search" data-tx-q value="${h.esc(ui.q)}" placeholder="חיפוש: סופר, חשמל, שם החנות..." aria-label="חיפוש"></div>
      <div class="chips tx-chips">
        <button class="chip-btn ${ui.f === '' ? 'on' : ''}" data-tx-f="">הכל <em>${all.length}</em></button>
        <button class="chip-btn ${ui.f === 'הוצאה' ? 'on' : ''}" data-tx-f="הוצאה">הוצאות <em>${all.length - nInc}</em></button>
        <button class="chip-btn ${ui.f === 'הכנסה' ? 'on' : ''}" data-tx-f="הכנסה">הכנסות <em>${nInc}</em></button>
      </div>
      <div class="txlist" data-txlist>${body || '<div class="empty"><b>עוד אין תנועות</b>הן יגיעו מהבנק כל בוקר, או שמוסיפים ידנית.</div>'}</div>
      <div class="empty" data-tx-none hidden><b>לא נמצא</b>נסו מילה אחרת.</div>`;
  });

  // סינון וחיפוש בלי לבנות את המסך מחדש (המקלדת לא נסגרת)
  function apply() {
    const box = document.querySelector('[data-txlist]');
    if (!box) return;
    const q = ui.q.trim().toLowerCase();
    let any = false;
    box.querySelectorAll('.txr').forEach(a => { const ok = (!ui.f || a.dataset.k === ui.f) && (!q || a.dataset.t.includes(q)); a.hidden = !ok; any = any || ok; });
    box.querySelectorAll('[data-d]').forEach(d => { d.hidden = !d.querySelector('.txr:not([hidden])'); });
    box.querySelectorAll('[data-m]').forEach(m => { m.hidden = !m.querySelector('.txr:not([hidden])'); });
    const none = document.querySelector('[data-tx-none]');
    if (none) none.hidden = any || !box.querySelector('.txr');
  }
  document.addEventListener('input', e => { if (e.target.matches('[data-tx-q]')) { ui.q = e.target.value; apply(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tx-f]');
    if (!b) return;
    ui.f = b.dataset.txF;
    document.querySelectorAll('[data-tx-f]').forEach(x => x.classList.toggle('on', x === b));
    apply();
  });
  new MutationObserver(() => { if (document.querySelector('[data-txlist]') && (ui.f || ui.q)) apply(); }).observe(document.getElementById('app') || document.body, { childList: true });
})();

// ---------- מיון מהיר: כל החנויות שמחכות לקטגוריה, חנות אחרי חנות, בלחיצה אחת ----------
// לוחצים על קטגוריה: כל התנועות של החנות מקבלות אותה, והחנות נוספת למילים של הקטגוריה,
// כך שמעכשיו כל קנייה שם (גם מהבנק והכרטיסים כל בוקר) תסווג לבד.
(function () {
  'use strict';
  const h = LazyApp.helpers;
  const esc = h.esc;
  const EXP = ['הוצאות קבועות', 'הוצאות משתנות', 'צריכה שוטפת', 'מעשרות וצדקה'];
  const words = c => String(c.keywords || '').split(/[,،\n]/).map(w => w.trim()).filter(Boolean);
  const guess = (desc, cats) => { let best = null, len = 0; for (const c of cats) for (const w of words(c)) if (w.length > len && kwHit(String(desc || ''), w)) { best = c; len = w.length; } return best; };
  const poolFor = (kind, cats) => cats.filter(c => (kind === 'הכנסה') === (c.group === 'הכנסות'));
  const fmt = n => '\u2066₪ ' + Math.round(n).toLocaleString('en-US') + '\u2069';

  // שם החנות מתוך התיאור: בלי מספרים, תאריכים וסימנים. העברות כלליות ("זיכוי", "העברה") נשארות בשם המלא.
  const GENERIC = /^(זיכוי|העברה|העברת|חיוב|תשלום|משיכה|הפקדה|הוראת|הו"ק|ביט|פייבוקס|paybox|bit)/i;
  function keyOf(desc) {
    const clean = String(desc || '').replace(/\(.*?\)/g, ' ').replace(/[0-9]+/g, ' ').replace(/["'״׳*#\-–_/\\.,:]+/g, ' ').replace(/\s+/g, ' ').trim();
    const w = clean.split(' ').filter(Boolean);
    if (!w.length) return '';
    return (GENERIC.test(clean) ? w.slice(0, 5) : w.slice(0, 2)).join(' ');
  }

  // מילים נפוצות לזיהוי אוטומטי (נוספות פעם אחת לקטגוריות הקיימות, לפי השם)
  const SEED = {
    'קניות מרוכזות - סופר': 'שופרסל, רמי לוי, אושר עד, יוחננוף, ויקטורי, מחסני השוק, חצי חינם, יש חסד, יש בשכונה, טיב טעם, מגה, קרפור, נתיב החסד, ברכל, סטופ מרקט, מינימרקט, מכולת, פרש מרקט, שוק העיר, קשת טעמים, זול ובגדול, אושר',
    'אוכל בחוץ': 'פיצה, מסעדה, קפה, בורגר, שווארמה, פלאפל, מאפה, בייגל, ארומה, גרג, לנדוור, וולט, WOLT, תן ביס, סושי, גלידה, מקדונלד, דומינו',
    'רכישות קטנות': 'סופר פארם, גוד פארם, ניו פארם, הום סנטר, איקאה, מקס סטוק, ACE, אייס, עליאקספרס, ALIEXPRESS, AMAZON, אמזון, שיין, SHEIN, טמו, TEMU, ירוקה, כלי בית',
    'ביגוד והנעלה': 'H&M, זארה, ZARA, קסטרו, FOX, פוקס, גולף, רנואר, טרמינל, נעלי, אופנה, הלבשה, שילב, מגה ספורט, אדידס, נייקי, כיתן',
    'תקשורת נייד': 'הוט מובייל, רמי לוי תקשורת, וי קום, WE4G, 012',
    'תקשורת מחשבים': 'פרטנר תקשורת, סלקום טי וי',
    'מים': 'תאגיד, מי אביבים, מי שבע, הגיחון, מי רעננה, מי ברק',
    'מזומן ללא מעקב': 'משיכת מזומן, משיכה מכספומט, כספומט, משיכה ממכשיר',
    'קצבת ילדים': 'קצבת ילדים, ביטוח לאומי',
    'סיוע בשכר דירה': 'משרד הבינוי',
    'ישיבה': 'אהלי תפארת משה',
    'כולל': 'מוסדות קרלין',
    'משכורת אשתי': 'פרח לצמוח'
  };
  async function seedOnce() {
    if (h.settings.kwV1 || h.role !== 'owner') return;
    for (const c of h.rows.categories || []) {
      const add = SEED[c.name];
      if (!add) continue;
      const have = words(c);
      const extra = add.split(',').map(s => s.trim()).filter(w => w && !have.includes(w));
      if (extra.length) await h.save('categories', { ...c, keywords: [...have, ...extra].join(', ') });
    }
    await LazyApp.saveSettings({ kwV1: 1 });
  }

  // תנועות בלי קטגוריה שאפשר לזהות לפי המילים: מסווגים לבד
  async function autoSort() {
    const cats = h.rows.categories || [];
    const todo = (h.rows.tx || []).filter(r => !r.category && LazyApp.counted(r)).map(r => { const rc = LazyApp.amountRule(r, h.settings); return { r, c: guess(r.desc, poolFor(r.kind, cats)) || (rc && cats.find(c => c.id === rc)) }; }).filter(x => x.c);
    for (let i = 0; i < todo.length; i += 10) await Promise.all(todo.slice(i, i + 10).map(x => h.save('tx', { ...x.r, category: x.c.id })));
    return todo.length;
  }

  const st = { skipped: new Set(), adding: false, busy: false, ready: false, auto: 0 };
  function groups() {
    const map = new Map();
    for (const r of h.rows.tx || []) {
      if (r.category || !LazyApp.counted(r)) continue;
      const k = keyOf(r.desc);
      const one = GENERIC.test(String(r.desc || '').trim());
      const id = r.kind + '|' + k + (one ? '|' + r.id : '');
      if (!map.has(id)) map.set(id, { id, key: k, kind: r.kind, rows: [], sum: 0, sample: r.desc });
      const g = map.get(id); g.rows.push(r); g.sum += +r.amount || 0;
    }
    return [...map.values()].sort((a, b) => b.rows.length - a.rows.length || b.sum - a.sum);
  }

  LazyApp.view('sort', () => {
    if (!st.ready) {
      st.ready = true; st.busy = true;
      (async () => { try { await seedOnce(); st.auto = await autoSort(); } catch (e) { h.toast('לא הצלחנו לשמור. בדקו את החיבור לאינטרנט'); } st.busy = false; h.render(); })();
    }
    const all = groups();
    const list = all.filter(g => !st.skipped.has(g.id));
    const left = all.reduce((a, g) => a + g.rows.length, 0);
    const top = h.top('מיון מהיר', left ? (left === 1 ? 'תנועה אחת מחכה לקטגוריה' : `${left} תנועות מחכות לקטגוריה`) : 'הכל מסודר', '#/t/tx');
    if (st.busy) return `${top}<div class="sort"><div class="empty"><b>מסדר לבד את מה שאפשר...</b>עוד רגע מתחילים.</div></div>`;
    const autoNote = st.auto ? `<p class="sort__note">${h.icon('check')}${st.auto} תנועות סודרו לבד לפי שם החנות.</p>` : '';
    if (!list.length) {
      return `${top}<div class="sort">${autoNote}<div class="empty"><b>${left ? 'דילגת על כל השאר' : 'כל התנועות מסודרות'}</b>${left ? 'אפשר לחזור אליהן מתי שרוצים.' : 'מעכשיו קניות חדשות יסודרו לבד לפי מה שבחרת.'}</div>
        ${left ? '<button class="btn btn--ghost" data-sort-reset>לחזור לתנועות שדילגתי עליהן</button>' : ''}<a class="btn btn--primary" href="#/">למסך הבית</a></div>`;
    }
    const g = list[0];
    const cats = poolFor(g.kind, h.rows.categories || []);
    const inc = g.kind === 'הכנסה';
    const byGroup = (inc ? ['הכנסות'] : EXP).map(name => ({ name, items: cats.filter(c => c.group === name) })).filter(x => x.items.length);
    const recent = [...g.rows].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);
    return `${top}<div class="sort">${autoNote}
      <div class="sort__card ${inc ? 'inc' : 'exp'}">
        <small>${inc ? 'הכנסה' : 'הוצאה'} · ${g.rows.length === 1 ? 'תנועה אחת' : g.rows.length + ' תנועות'} · ${inc ? '+' : '−'}${fmt(g.sum)}</small>
        <h2>${esc(g.key || g.sample)}</h2>
        <ul>${recent.map(r => `<li><span>${esc(r.desc)}</span><span class="ltr">${esc(String(r.date || '').split('-').reverse().join('/'))} · ${fmt(+r.amount || 0)}</span></li>`).join('')}</ul>
      </div>
      ${g.rows.length === 1 ? `<div class="sort__note-in"><label for="sort-note">הערה (לא חובה)</label><input id="sort-note" data-sort-note autocomplete="off" maxlength="80" value="${esc(g.rows[0].note || '')}" placeholder="למשל: לאבא, החזר לחבר, שכר דירה"></div>` : ''}
      <p class="sort__q">לאיזו קטגוריה ${g.rows.length === 1 ? 'זה שייך' : 'הן שייכות'}?</p>
      <button class="btn btn--ghost sort__none" data-sort-none>זה כלום, לא לספור${g.rows.length > 1 ? ` (${g.rows.length})` : ''}<small>העברה בין חשבונות, החזר וכדומה. לא נכנס לתקציב ולמעשר</small></button>
      ${byGroup.map(x => `<div class="sort__grp"><h3>${esc(x.name)}</h3><div class="sort__chips">${x.items.map(c => `<button class="chip-btn" data-sort-cat="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div></div>`).join('')}
      ${st.adding ? `<form class="sort__new" data-sort-new>
          <div class="f"><label for="sn-name">שם הקטגוריה החדשה</label><input id="sn-name" required placeholder="${inc ? 'למשל: מתנות' : 'למשל: רכב ודלק'}"></div>
          ${inc ? '' : `<div class="f"><label for="sn-grp">קבוצה</label><select id="sn-grp">${EXP.map(x => `<option${x === 'צריכה שוטפת' ? ' selected' : ''}>${x}</option>`).join('')}</select></div>`}
          <button class="btn btn--primary" type="submit">יצירה ושיוך</button>
        </form>` : `<button class="btn btn--ghost sort__add" data-sort-add>${h.icon('plus')}קטגוריה חדשה</button>`}
      <div class="sort__foot"><button class="btn btn--ghost" data-sort-skip>דלג, אחליט אחר כך</button><span class="muted">נשארו ${list.length} חנויות</span></div>
    </div>`;
  });

  async function assign(c) {
    const g = groups().find(x => !st.skipped.has(x.id));
    if (!g || st.saving) return;
    st.saving = true;
    try {
      const key = g.key;
      // העברה כללית ("העברה בביט") לא נלמדת, כי כל פעם היא למשהו אחר
      const learn = key && key.length >= 2 && (!GENERIC.test(key) || key.split(' ').length >= 3);
      if (learn && guess(g.sample, [c]) !== c) await h.save('categories', { ...c, keywords: [...words(c), key].join(', ') });
      const note = g.rows.length === 1 ? String((document.querySelector('[data-sort-note]') || {}).value || '').trim() : '';
      for (let i = 0; i < g.rows.length; i += 10) await Promise.all(g.rows.slice(i, i + 10).map(r => h.save('tx', { ...r, category: c.id, ...(note ? { note } : {}) })));
      const more = await autoSort();
      h.toast(`${g.rows.length + more} תנועות סודרו ל${c.name}`);
    } catch (e) { h.toast('לא הצלחנו לשמור. בדקו את החיבור לאינטרנט'); }
    st.saving = false; st.adding = false;
    h.render();
  }

  document.addEventListener('click', async e => {
    const nb = e.target.closest('[data-sort-none]');
    if (nb) {
      const g = groups().find(x => !st.skipped.has(x.id));
      if (!g || st.saving) return;
      st.saving = true;
      const note = g.rows.length === 1 ? String((document.querySelector('[data-sort-note]') || {}).value || '').trim() : '';
      try { for (const r of g.rows) await h.save('tx', { ...r, count: 'לא נספר', ...(note ? { note } : {}) }); h.toast(g.rows.length === 1 ? 'סומן: לא נספר' : `${g.rows.length} תנועות סומנו: לא נספר`, async () => { for (const r of g.rows) await h.save('tx', r); h.render(); }); }
      catch (err) { h.toast('לא הצלחנו לשמור. בדקו את החיבור לאינטרנט'); }
      st.saving = false; h.render();
      return;
    }
    const b = e.target.closest('[data-sort-cat],[data-sort-skip],[data-sort-add],[data-sort-reset]');
    if (!b) return;
    if (b.dataset.sortCat) { const c = (h.rows.categories || []).find(x => x.id === b.dataset.sortCat); if (c) { b.classList.add('on'); assign(c); } return; }
    if (b.hasAttribute('data-sort-skip')) { const g = groups().find(x => !st.skipped.has(x.id)); if (g) st.skipped.add(g.id); st.adding = false; h.render(); return; }
    if (b.hasAttribute('data-sort-add')) { st.adding = true; h.render(); setTimeout(() => document.getElementById('sn-name')?.focus(), 50); return; }
    if (b.hasAttribute('data-sort-reset')) { st.skipped.clear(); h.render(); }
  });
  document.addEventListener('submit', async e => {
    if (!e.target.matches('[data-sort-new]')) return;
    e.preventDefault();
    const g = groups().find(x => !st.skipped.has(x.id));
    const name = document.getElementById('sn-name').value.trim();
    if (!g || !name) return;
    const group = g.kind === 'הכנסה' ? 'הכנסות' : (document.getElementById('sn-grp')?.value || 'צריכה שוטפת');
    const exist = (h.rows.categories || []).find(c => c.name === name && c.group === group);
    const c = exist || await h.save('categories', { name, group });
    assign(c);
  });
})();


// ---------- צילום קבלה: מצלמים, והאפליקציה קוראת לבד סכום, חנות ותאריך ----------
(function () {
  'use strict';
  const h = LazyApp.helpers;
  let busy = false;
  function cover(on) {
    let el = document.querySelector('.rcpt-busy');
    if (on && !el) { el = document.createElement('div'); el.className = 'rcpt-busy'; el.innerHTML = '<div><span class="rcpt-spin"></span><b>קורא את הקבלה...</b><small>כמה שניות</small></div>'; document.body.appendChild(el); }
    if (!on && el) el.remove();
  }
  document.addEventListener('change', async e => {
    const inp = e.target.closest('[data-receipt-in]');
    if (!inp || !inp.files || !inp.files[0] || busy) return;
    const file = inp.files[0];
    inp.value = '';
    busy = true; cover(true);
    const p = new URLSearchParams({ kind: 'הוצאה', source: 'צילום קבלה', date: new Date().toLocaleDateString('sv-SE') });
    try {
      const receipt = h.live ? await h.upload(file) : '';
      if (receipt) p.set('receipt', receipt);
      if (h.live) {
        const { data, error } = await h.cloud.functions.invoke('receipt-read', { body: { path: receipt } });
        if (error || !data || data.error) {
          h.toast(data && data.error === 'no-key' ? 'הקבלה נשמרה. את הסכום ממלאים ידנית (קריאה אוטומטית עוד לא חוברה)' : 'לא הצלחתי לקרוא את הקבלה. ממלאים את הסכום ידנית');
        } else {
          if (data.merchant) p.set('desc', data.merchant);
          if (data.total > 0) p.set('amount', String(data.total));
          if (data.date) p.set('date', data.date);
          if (data.category) p.set('category', data.category);
          if (!(data.total > 0)) h.toast('לא מצאתי סכום בקבלה. ממלאים ידנית');
        }
      }
      location.hash = '#/t/tx/new?' + p.toString();
    } catch (err) {
      h.toast('לא הצלחתי לשמור את התמונה. בדקו את החיבור לאינטרנט');
    }
    busy = false; cover(false);
  });
})();

// ---------- מסך קטגוריה: רק החודש הנבחר (ברירת מחדל: החודש הנוכחי), עם מעבר בין חודשים ----------
(function () {
  'use strict';
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const num = v => +v || 0;
  const ymOf = r => LazyApp.period.txKey(r);
  const now = () => LazyApp.period.now();
  const label = k => LazyApp.period.label(k);
  const shift = (k, n) => LazyApp.period.shift(k, n);
  const fmt = n => '\u2066₪ ' + Math.round(n).toLocaleString('en-US') + '\u2069';

  LazyApp.view('detail:categories', (id, params, h) => {
    const c = (h.rows.categories || []).find(x => x.id === id);
    if (!c) return `${h.top('לא נמצא', '', '#/t/categories')}<div class="empty"><b>הקטגוריה לא קיימת</b>אולי היא נמחקה.</div>`;
    const inc = c.group === 'הכנסות';
    const mParam = params.get('m') || '';
    const showAll = mParam === 'all' || !mParam;
    const key = /^\d{4}-\d{2}$/.test(mParam) ? mParam : now();
    const everything = (h.rows.tx || []).filter(r => r.category === c.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const all = everything.filter(LazyApp.counted);
    const rows = all.filter(r => ymOf(r) === key).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const listRows = showAll ? everything : everything.filter(r => ymOf(r) === key);
    const q = String(params.get('q') || '').trim();
    const shown = q ? listRows.filter(r => String(r.desc || '').includes(q)) : listRows;
    const pool = (h.rows.categories || []).filter(x => (x.group === 'הכנסות') === inc).sort((a, b) => String(a.name).localeCompare(String(b.name), 'he'));
    const moveSel = r => `<select class="txr__mv" data-catmove="${h.esc(r.id)}" aria-label="העברה לקטגוריה אחרת"><option value="">העברה ל…</option>${pool.filter(x => x.id !== c.id).map(x => `<option value="${h.esc(x.id)}">${h.esc(x.name)}</option>`).join('')}<option value="-">בלי קטגוריה (למיון)</option>${LazyApp.counted(r) ? '<option value="skip">זה כלום, לא לספור</option>' : '<option value="count">כן לספור</option>'}</select>`;
    const txRow = r => `<div class="txr-wrap"><a class="txr exp${LazyApp.counted(r) ? '' : ' txr--skip'}" href="#/t/tx/${h.esc(r.id)}/edit"><span class="txr__ic">${h.icon(inc ? 'coins' : 'wallet')}</span><span class="txr__main"><b>${h.esc(r.desc || 'בלי תיאור')}</b>${r.note ? `<i class="tx-note">${h.icon('edit')}${h.esc(r.note)}</i>` : ''}<small>${h.esc(String(r.date || '').split('-').reverse().join('/'))}${LazyApp.cardOf(r) ? ' · ' + h.esc(LazyApp.cardLabel(r)) : r.source ? ' · ' + h.esc(r.source) : ''}${LazyApp.counted(r) ? '' : ' · לא נספר'}</small></span><span class="txr__amt ltr">${fmt(+r.amount || 0)}</span></a>${moveSel(r)}</div>`;
    let lastM = '';
    const listHtml = shown.map(r => { const k = ymOf(r); const sep = showAll && k !== lastM ? `<div class="v2-sep">${label(k)}</div>` : ''; lastM = k; return sep + txRow(r); }).join('');
    const used = rows.reduce((a, r) => a + num(r.amount), 0);
    const b = num(c.target) || num(c.now);
    const p = b > 0 ? Math.round((used / b) * 100) : 0;
    // סיכום לפי חודשים (6 החודשים האחרונים שיש בהם תנועות)
    const byMonth = {};
    for (const r of all) { const k = ymOf(r); if (k) byMonth[k] = (byMonth[k] || 0) + num(r.amount); }
    const hist = Object.keys(byMonth).sort().reverse().slice(0, 6);
    const isNow = key === now();
    const state = !b ? '' : used > b
      ? `<p class="cat-state over">${inc ? 'נכנס יותר מהצפוי ב-' : 'חריגה של '}${fmt(used - b)}</p>`
      : `<p class="cat-state">${inc ? 'עוד צפוי להיכנס ' : 'נשארו '}${fmt(b - used)}${isNow ? ' עד סוף החודש' : ''}</p>`;
    return `${h.top(c.name, c.group, '#/x/budget')}
      <div class="month-pick">
        <a class="btn btn--ghost btn--sm" href="#/t/categories/${h.esc(c.id)}?m=${shift(key, -1)}">החודש הקודם</a>
        <b>${label(key)}</b>
        ${isNow ? '<span></span>' : `<a class="btn btn--ghost btn--sm" href="#/t/categories/${h.esc(c.id)}?m=${shift(key, 1)}">החודש הבא</a>`}
      </div>
      <section class="card cat-hero">
        <small>${inc ? 'נכנס' : 'הוצאתם'} · ${label(key)}</small>
        <b class="ltr">${fmt(used)}</b>
        ${b ? `<div class="bar"><i class="${p > 100 ? 'over' : p >= 80 ? 'warn' : ''}" style="width:${Math.min(100, p)}%"></i></div>
        <p class="muted">${p}% מהתקציב החודשי (${fmt(b)})</p>${state}` : '<p class="muted">לא הוגדר תקציב חודשי לקטגוריה הזו</p>'}
      </section>
      <section class="section"><div class="section__head"><h2>${showAll ? 'כל התנועות' : 'התנועות ב' + label(key)} (${shown.length})</h2></div>
        <div class="cat-tabs"><a class="${showAll ? 'on' : ''}" href="#/t/categories/${h.esc(c.id)}?m=all">כל התנועות (${everything.length})</a><a class="${showAll ? '' : 'on'}" href="#/t/categories/${h.esc(c.id)}?m=${key}">רק ${label(key)}</a></div>
        <input class="cat-q" type="search" data-catq value="${h.esc(q)}" placeholder="חיפוש בקטגוריה" aria-label="חיפוש בקטגוריה">
        <p class="muted cat-hint">לוחצים על תנועה כדי לערוך אותה. "העברה ל…" מעביר אותה לקטגוריה אחרת, והאפליקציה זוכרת את זה לפעם הבאה.</p>
        ${shown.length ? `<div class="txd cat-list">${listHtml}</div>` : '<div class="empty">אין תנועות כאן</div>'}</section>
      ${hist.length > 1 ? `<section class="card fin-card"><h3>חודשים אחרונים</h3><table class="grp-table"><tbody>${hist.map(k => `<tr${k === key ? ' class="sum"' : ''}><td><a href="#/t/categories/${h.esc(c.id)}?m=${k}">${label(k)}</a></td><td class="n" style="${b && byMonth[k] > b && !inc ? 'color:var(--c-red);font-weight:800' : ''}">${fmt(byMonth[k])}</td></tr>`).join('')}</tbody></table></section>` : ''}
      <div class="btn-row"><a class="btn btn--ghost" href="#/t/categories/${h.esc(c.id)}/edit">${h.icon('edit')}עריכת הקטגוריה והתקציב</a></div>`;
  });
})();

// ---------- מחיקה מהירה מהרשימה (רק תנועות שרשמתם בעצמכם, לא מהבנק ומהאשראי) ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-txdel]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const h = LazyApp.helpers;
  const r = (h.rows.tx || []).find(x => x.id === b.dataset.txdel);
  if (!r) return;
  const row = b.closest('.txr');
  row && row.classList.add('txr--gone');
  try {
    await h.remove('tx', r.id);
    h.render();
    h.toast(`נמחקה: ${r.desc || 'תנועה'}`, async () => { await h.save('tx', r); h.render(); });
  } catch (err) { row && row.classList.remove('txr--gone'); h.toast('המחיקה נכשלה'); }
}, true);

// ---------- מעשר: כמה צריך להפריש מההכנסות, פחות מה שכבר ניתן ----------
(function () {
  'use strict';
  const P = LazyApp.period;
  const num = v => +v || 0;
  const fmt = n => '\u2066₪ ' + Math.round(Math.abs(n)).toLocaleString('en-US') + '\u2069';
  // ההגדרות: אחוז, אילו הכנסות נכללות, אילו הוצאות נחשבות כמעשר שניתן, יתרת פתיחה וחודש התחלה
  function cfg(h) {
    const cats = h.rows.categories || [];
    const m = h.settings.maaser || {};
    const incCats = cats.filter(c => c.group === 'הכנסות');
    const giveDefault = cats.filter(c => c.group === 'מעשרות וצדקה' && /מעשר|צדק|חומש|תרומ/.test(c.name)).map(c => c.id);
    const always = cats.filter(c => c.group === 'מעשרות וצדקה' && /מעשר|חומש/.test(c.name)).map(c => c.id);
    return {
      pct: [10, 20].includes(+m.pct) ? +m.pct : 10,
      inc: Array.isArray(m.inc) ? m.inc : incCats.map(c => c.id),
      // קטגוריית "מעשר / חומש" (לשם נרשמת כל הפרשה) נספרת תמיד, גם אם לא סומנה
      give: [...new Set([...(Array.isArray(m.give) ? m.give : giveDefault), ...always])], always,
      opening: num(m.opening),
      start: /^\d{4}-\d{2}$/.test(m.start || '') ? m.start : '',
      incCats, expCats: cats.filter(c => c.group !== 'הכנסות')
    };
  }
  function calc(h) {
    const c = cfg(h);
    const inc = new Set(c.inc), give = new Set(c.give);
    const by = {};
    const mk = k => by[k] || (by[k] = { k, income: 0, given: 0, incTx: [], giveTx: [] });
    for (const r of h.rows.tx || []) {
      const k = P.txKey(r);
      if (!k || !LazyApp.counted(r)) continue;
      if (r.kind === 'הכנסה' && inc.has(r.category)) { const m = mk(k); m.income += num(r.amount); m.incTx.push(r); }
      else if (r.kind !== 'הכנסה' && give.has(r.category)) { const m = mk(k); m.given += num(r.amount); m.giveTx.push(r); }
    }
    const keys = Object.keys(by).sort();
    const start = c.start || keys[0] || P.now();
    const months = [];
    let bal = c.opening;
    for (let k = start; k <= P.now(); k = P.shift(k, 1)) {
      const m = by[k] || { k, income: 0, given: 0, incTx: [], giveTx: [] };
      m.due = m.income * c.pct / 100;
      bal += m.due - m.given;
      m.balance = bal; // חיובי = עוד צריך להפריש, שלילי = הפרשתם מראש
      months.push(m);
    }
    // צפוי לרדת: קטגוריית הפרשה שירדה בשני החודשים הקודמים ועוד לא ירדה החודש (למשל ערבים וחברים ב-20)
    const cur = P.now(), p1 = P.shift(cur, -1), p2 = P.shift(cur, -2);
    const catsById = Object.fromEntries((h.rows.categories || []).map(x => [x.id, x.name]));
    const per = {};
    for (const r of h.rows.tx || []) {
      if (r.kind === 'הכנסה' || !give.has(r.category) || !LazyApp.counted(r)) continue;
      const k = P.txKey(r);
      if (k !== cur && k !== p1 && k !== p2) continue;
      const x = per[r.category] || (per[r.category] = { [cur]: 0, [p1]: 0, [p2]: 0, days: [] });
      x[k] += num(r.amount);
      if (k === p1) x.days.push(+String(r.date || '').slice(8, 10));
    }
    const expected = Object.entries(per).filter(([, x]) => !x[cur] && x[p1] > 0 && x[p2] > 0)
      .map(([id, x]) => ({ id, name: catsById[id] || '', amount: x[p1], day: x.days.sort((a, b) => a - b)[Math.floor(x.days.length / 2)] || 0 }));
    const expTotal = expected.reduce((a, x) => a + x.amount, 0);
    return { c, months, start, balance: bal, expected, expTotal, toGive: bal - expTotal };
  }
  LazyApp.maaser = { calc };

  LazyApp.view('maaser', (params, h) => {
    const { c, months, start, balance, expected, expTotal, toGive } = calc(h);
    const key = /^\d{4}-\d{2}$/.test(params.get('m') || '') ? params.get('m') : P.shift(P.now(), -1) >= start ? P.shift(P.now(), -1) : P.now();
    const m = months.find(x => x.k === key) || { k: key, income: 0, given: 0, due: 0, balance: 0, incTx: [], giveTx: [] };
    const catName = id => ((h.rows.categories || []).find(x => x.id === id) || {}).name || '';
    const row = r => `<a class="sum-tx" href="#/t/tx/${h.esc(r.id)}"><span><b>${h.esc(r.desc || 'בלי תיאור')}</b><small>${h.esc(String(r.date || '').slice(0, 10).split('-').reverse().slice(0, 2).join('/'))} · ${h.esc(catName(r.category))}</small></span><b class="ltr">${fmt(r.amount)}</b></a>`;
    const chk = (list, sel, kind) => list.map(x => { const lock = kind === 'give' && c.always.includes(x.id); return `<label class="mz-chk"><input type="checkbox" data-mz="${kind}" value="${h.esc(x.id)}"${sel.includes(x.id) ? ' checked' : ''}${lock ? ' disabled' : ''}><span>${h.esc(x.name)}${lock ? ' (תמיד)' : ''}</span></label>`; }).join('');
    const isNow = key === P.now();
    const allKeys = months.map(x => x.k);
    const toOf = r => String(r.recipient || '').trim() || String(r.desc || '').replace(/^הפרשת (מעשר|חומש)\s*[:–-]?\s*/, '').trim() || 'לא נרשם למי';
    const allGive = months.flatMap(x => x.giveTx);
    const recipients = [...new Set(allGive.map(r => String(r.recipient || '').trim()).filter(Boolean))].slice(0, 40);
    const byTo = {};
    for (const r of allGive) byTo[toOf(r)] = (byTo[toOf(r)] || 0) + num(r.amount);
    const histMonths = months.filter(x => x.giveTx.length).reverse();
    return `${h.top('מעשר', `${c.pct === 20 ? 'חומש' : 'מעשר'} מההכנסות`, '#/')}
      ${LazyApp.v2strip ? (() => {
        const incSum = months.reduce((x, y) => x + y.income, 0);
        const due = months.reduce((x, y) => x + y.due, 0) + c.opening;
        const given = months.reduce((x, y) => x + y.given, 0);
        const p = due > 0 ? Math.min(100, Math.round(given / due * 100)) : 100;
        const word = c.pct === 20 ? 'חומש' : 'מעשר';
        const tops = Object.entries(byTo).sort((x, y) => y[1] - x[1]).slice(0, 4);
        const g = toGive;
        const when = expected.length ? [...new Set(expected.map(x => x.day).filter(Boolean))].map(d => 'ב-' + d).join(' וב-') : '';
        return `<section class="mzx">
          <div class="mzx__head">
            <small>${g > 0.5 ? (expTotal ? 'להפריש להורים' : 'נשאר להפריש') : g < -0.5 ? 'הפרשתם יותר מהנדרש' : 'הכל מופרש'}</small>
            <b class="ltr">${fmt(Math.abs(g))}</b>
            <span>מחושב מהחודש ${h.esc(P.label(start))} ועד היום</span>
          </div>
          <div class="mzx__bar" role="img" aria-label="הפרשתם ${p}% מה${word}"><i style="width:${p}%"></i></div>
          <p class="mzx__pct">הפרשתם <b>${p}%</b> מה${word}</p>
          <div class="mzx__eq ${expTotal ? 'mzx__eq--4' : ''}">
            <div><small>ה${word}</small><b class="ltr">${fmt(due)}</b><em>${c.pct}% מ-${fmt(incSum)}${c.opening ? ' + יתרת פתיחה' : ''}</em></div>
            <span class="mzx__op">−</span>
            <div><small>כבר ירד</small><b class="ltr">${fmt(given)}</b><em>מה שכבר הפרשתם</em></div>
            ${expTotal ? `<span class="mzx__op">−</span>
            <div class="mzx__exp"><small>עוד ירד</small><b class="ltr">${fmt(expTotal)}</b><em>${h.esc(expected.map(x => x.name).join(', '))}${when ? ' ' + when : ''}</em></div>` : ''}
            <span class="mzx__op">=</span>
            <div class="mzx__res"><small>${g >= 0 ? 'להורים' : 'זכות'}</small><b class="ltr">${fmt(Math.abs(g))}</b><em>${g > 0.5 ? 'נשאר לתת' : 'אין חוב'}</em></div>
          </div>
          ${expTotal ? `<p class="mzx__note">${h.icon('clock')}<span>${h.esc(expected.map(x => `${x.name} ${x.day ? '(בדרך כלל ב-' + x.day + ' לחודש)' : ''}`).join(', '))} עוד לא ירד החודש, אז כבר הורדנו לפי הסכום של החודש שעבר. כשהוא ירד, המספר יתעדכן לבד.</span></p>` : ''}
          ${tops.length ? `<div class="mzx__to"><small>למי הפרשתם</small>${tops.map(([n, v]) => `<span>${h.esc(n)} <b class="ltr">${fmt(v)}</b></span>`).join('')}</div>` : ''}
        </section>`;
      })() : `<section class="fin-hero" aria-label="יתרת מעשר">
        <small>${balance > 0.5 ? 'נשאר להפריש עד היום' : balance < -0.5 ? 'הפרשתם מראש (יתרת זכות)' : 'הכל מופרש'}</small>
        <b><span class="ltr">${fmt(balance)}</span></b>
        <p>מחושב מ${h.esc(P.label(start))} עד היום · ${c.pct}% מההכנסות, פחות מה שכבר ניתן</p>
      </section>`}
      ${c.give.length ? `<form class="card fin-card mz-pay" data-mz-pay>
        <h3>הפרשתי</h3>
        <p class="muted">רושמים למי נתת וכמה. אפשר את כל הסכום, ואפשר רק חלק.</p>
        <div class="f" style="margin-top:10px"><label for="mz-to">למי נתתי</label><input id="mz-to" name="to" list="mz-to-list" autocomplete="off" placeholder="למשל: ההורים"><datalist id="mz-to-list">${recipients.map(n => `<option value="${h.esc(n)}">`).join('')}</datalist></div>
        <div class="mz-pay__row">
          <div class="mz-pay__amt"><input type="number" inputmode="decimal" min="1" step="any" dir="ltr" name="amt" value="${toGive > 0.5 ? Math.round(toGive) : ''}" placeholder="סכום" aria-label="הסכום שהפרשת"><span>₪</span></div>
          <button class="btn btn--primary" type="submit">${h.icon('check')}רישום</button>
        </div>
        ${toGive > 0.5 ? `<div class="mz-pay__quick"><button type="button" class="chip-btn" data-mz-amt="${Math.round(toGive)}">הכל (${fmt(toGive)})</button><button type="button" class="chip-btn" data-mz-amt="${Math.round(toGive / 2)}">חצי</button><button type="button" class="chip-btn" data-mz-amt="100">100 ₪</button></div>` : ''}
        <input type="hidden" name="cat" value="${h.esc(c.always[0] || c.give.find(id => !/ערב|חבר/.test(catName(id))) || c.give[0])}">
      </form>` : ''}
      <div class="month-pick">
        <a class="btn btn--ghost btn--sm" href="#/x/maaser?m=${P.shift(key, -1)}">החודש הקודם</a>
        <b>${h.esc(P.label(key))}</b>
        ${isNow ? '<span></span>' : `<a class="btn btn--ghost btn--sm" href="#/x/maaser?m=${P.shift(key, 1)}">החודש הבא</a>`}
      </div>
      <section class="card fin-card"><h3>החשבון של החודש</h3>
        <table class="grp-table"><tbody>
          <tr><td>הכנסות שנכללות במעשר</td><td class="n">${fmt(m.income)}</td></tr>
          <tr><td>${c.pct}% מזה</td><td class="n">${fmt(m.due)}</td></tr>
          <tr><td>כבר ניתן (מעשר וצדקה)</td><td class="n">${fmt(m.given)}</td></tr>
          <tr class="sum"><td>${m.due - m.given >= 0 ? 'חסר להפריש מהחודש הזה' : 'ניתן יותר מהנדרש'}</td><td class="n" style="color:${m.due - m.given > 0.5 ? 'var(--c-red)' : 'var(--c-green)'}">${fmt(m.due - m.given)}</td></tr>
          <tr><td>היתרה המצטברת בסוף החודש</td><td class="n">${m.balance < -0.5 ? 'זכות ' : ''}${fmt(m.balance)}</td></tr>
        </tbody></table>
      </section>
      <section class="card fin-card"><h3>חודש אחרי חודש</h3>
        <table class="grp-table"><thead><tr><th>חודש</th><th class="n">${c.pct}%</th><th class="n">ניתן</th><th class="n">יתרה</th></tr></thead><tbody>
        ${months.slice().reverse().slice(0, 12).map(x => `<tr${x.k === key ? ' class="sum"' : ''}><td><a href="#/x/maaser?m=${x.k}">${h.esc(P.label(x.k))}</a></td><td class="n">${fmt(x.due)}</td><td class="n">${fmt(x.given)}</td><td class="n" style="color:${x.balance > 0.5 ? 'var(--c-red)' : 'var(--c-green)'}">${x.balance < -0.5 ? '−' : ''}${fmt(x.balance)}</td></tr>`).join('')}
        </tbody></table>
      </section>
      <section class="card fin-card"><h3>למי הפרשתי</h3>
        ${histMonths.length ? histMonths.map((x, i) => `<details class="mz-hist"${i === 0 ? ' open' : ''}><summary><b>${h.esc(P.label(x.k))}</b><span class="ltr">${fmt(x.given)}</span></summary>
          ${x.giveTx.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(r => `<a class="sum-tx" href="#/t/tx/${h.esc(r.id)}"><span><b>${h.esc(toOf(r))}</b><small>${h.esc(String(r.date || '').slice(0, 10).split('-').reverse().slice(0, 2).join('/'))} · ${h.esc(catName(r.category))}</small></span><b class="ltr">${fmt(r.amount)}</b></a>`).join('')}
        </details>`).join('') : '<div class="empty">עוד לא נרשמו הפרשות</div>'}
      </section>
      ${(() => {
        // השנה לפי מקבל: הפרשה במעשר/חומש לפי "למי נתתי", וערבים/חברים לפי הקטגוריה
        const yr = String(new Date().getFullYear());
        const g = {};
        for (const r of h.rows.tx || []) {
          if (r.kind === 'הכנסה' || !c.give.includes(r.category) || !LazyApp.counted(r) || !String(r.date || '').startsWith(yr)) continue;
          const n = c.always.includes(r.category) ? toOf(r) : catName(r.category) || 'אחר';
          const x = g[n] || (g[n] = { n, sum: 0, cnt: 0 }); x.sum += num(r.amount); x.cnt++;
        }
        const list = Object.values(g).sort((a, b) => b.sum - a.sum);
        if (!list.length) return '';
        const tot = list.reduce((a, x) => a + x.sum, 0), top = list[0].sum || 1;
        return `<section class="card fin-card mz-year"><h3>למי הפרשתי ב-${yr}</h3><p class="muted">סך הכל: <b class="ltr">${fmt(tot)}</b></p>
          <ul class="mz-year__list">${list.map(x => `<li><div class="mz-year__row"><span><b>${h.esc(x.n)}</b><small>${x.cnt === 1 ? 'פעם אחת' : x.cnt + ' פעמים'}</small></span><b class="ltr">${fmt(x.sum)}</b></div><div class="mz-year__bar"><i style="width:${Math.max(3, x.sum / top * 100).toFixed(1)}%"></i></div></li>`).join('')}</ul></section>`;
      })()}
      <section class="card fin-card"><h3>ההכנסות שנספרו (${m.incTx.length})</h3>${m.incTx.length ? m.incTx.map(row).join('') : '<div class="empty">אין הכנסות בחודש הזה</div>'}</section>

      <section class="card set"><h3>הגדרות המעשר</h3>
        <div class="f"><label for="mz-pct">כמה מפרישים</label><select id="mz-pct" data-mz="pct"><option value="10"${c.pct === 10 ? ' selected' : ''}>מעשר: 10%</option><option value="20"${c.pct === 20 ? ' selected' : ''}>חומש: 20%</option></select></div>
        <h4 class="pc-h">אילו הכנסות נכללות</h4><div class="mz-list">${chk(c.incCats, c.inc, 'inc') || '<p class="muted">אין קטגוריות הכנסה</p>'}</div>
        <h4 class="pc-h">אילו הוצאות נחשבות כמעשר שניתן</h4><p class="muted">למשל: מעשר, צדקה, תרומות. סמן כל הוצאה שאתה מחשיב ככסף מעשר.</p><div class="mz-list">${chk(c.expCats, c.give, 'give')}</div>
        <div class="f"><label for="mz-start">מתחילים לחשב מ-</label><select id="mz-start" data-mz="start"><option value="">החודש הראשון שיש בו נתונים</option>${allKeys.concat(Array.from({ length: 12 }, (_, i) => P.shift(allKeys[0] || P.now(), -12 + i))).filter((v, i, a) => a.indexOf(v) === i).sort().map(k => `<option value="${k}"${c.start === k ? ' selected' : ''}>${h.esc(P.label(k))}</option>`).join('')}</select></div>
        <h4 class="pc-h">מייל נוסף</h4><p class="muted">המיילים מגיעים למייל של מנהל החשבון. אפשר להוסיף עוד מייל, למשל של אשתך, ולבחור אילו מיילים יגיעו גם אליו.</p>
        <div class="f"><label for="mz-mail">המייל הנוסף</label><input id="mz-mail" data-mail="addr" type="email" dir="ltr" inputmode="email" value="${h.esc(h.settings.mail_extra || '')}" placeholder="name@gmail.com"></div>
        <div class="mz-list">${[['maaser', 'מעשר ותזכורות'], ['monthly', 'סיכום חודשי'], ['weekly', 'סיכום שבועי']].map(([k, n]) => `<label class="mz-chk"><input type="checkbox" data-mail="kind" value="${k}"${(Array.isArray(h.settings.mail_extra_kinds) ? h.settings.mail_extra_kinds : ['maaser']).includes(k) ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
        <div class="f"><label for="mz-open">יתרה מלפני כן (כמה נשאר להפריש מהעבר)</label><input id="mz-open" data-mz="opening" type="number" inputmode="decimal" dir="ltr" value="${c.opening || ''}" placeholder="0"></div>
      </section>`;
  });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mz-amt]');
    if (!b) return;
    const f = b.closest('form'); f.amt.value = b.dataset.mzAmt; f.amt.focus();
  });
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-mz-pay]');
    if (!f) return;
    e.preventDefault();
    const h = LazyApp.helpers;
    const amount = Math.round(num(f.amt.value) * 100) / 100;
    if (!(amount > 0)) { h.toast('צריך לרשום סכום'); return; }
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const pct = cfg(h).pct;
      const to = String(f.to.value || '').trim().slice(0, 80);
      const word = pct === 20 ? 'חומש' : 'מעשר';
      await h.save('tx', { desc: to ? `${word}: ${to}` : `הפרשת ${word}`, recipient: to, amount, kind: 'הוצאה', category: f.cat.value, date: new Date().toLocaleDateString('sv-SE'), source: 'ידני' });
      h.toast(`נרשם: ${fmt(amount)}${to ? ' ל' + to : ''}`);
      h.render();
    } catch (err) { btn.disabled = false; h.toast('הרישום נכשל'); }
  });

  document.addEventListener('change', async e => {
    const ml = e.target.closest('[data-mail]');
    if (ml) {
      const h = LazyApp.helpers;
      if (ml.dataset.mail === 'addr') {
        const v = ml.value.trim();
        if (v && !/^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(v)) { h.toast('כתובת מייל לא תקינה'); return; }
        await LazyApp.saveSettings({ mail_extra: v });
      } else {
        const cur = new Set(Array.isArray(h.settings.mail_extra_kinds) ? h.settings.mail_extra_kinds : ['maaser']);
        ml.checked ? cur.add(ml.value) : cur.delete(ml.value);
        await LazyApp.saveSettings({ mail_extra_kinds: [...cur] });
      }
      h.toast('נשמר');
      return;
    }
    const el = e.target.closest('[data-mz]');
    if (!el) return;
    const h = LazyApp.helpers;
    const c = cfg(h);
    const m = { ...(h.settings.maaser || {}) };
    const k = el.dataset.mz;
    if (k === 'pct') m.pct = +el.value;
    else if (k === 'start') m.start = el.value;
    else if (k === 'opening') m.opening = num(el.value);
    else if (k === 'inc' || k === 'give') {
      const cur = new Set(c[k]);
      el.checked ? cur.add(el.value) : cur.delete(el.value);
      m[k] = [...cur];
    }
    await LazyApp.saveSettings({ maaser: m });
    h.toast('נשמר');
    h.render();
  });
})();


// ---------- חייבים לנו + תנועות שלא נספרות ----------
(function () {
  'use strict';
  const P = LazyApp.period;
  const num = v => +v || 0;
  const fmt = n => '\u2066₪ ' + Math.round(Math.abs(n)).toLocaleString('en-US') + '\u2069';
  const dateOf = r => String(r.date || r.created_at || '').slice(0, 10);
  const dm = r => dateOf(r).split('-').reverse().slice(0, 2).join('/');
  function groups(h) {
    const g = {};
    for (const r of h.rows.tx || []) {
      if (r.count !== 'חייבים לנו' && r.count !== 'החזר שקיבלנו') continue;
      const n = String(r.owed_by || '').trim() || 'בלי שם';
      const x = g[n] || (g[n] = { n, out: 0, back: 0, rows: [] });
      if (r.count === 'חייבים לנו') x.out += num(r.amount); else x.back += num(r.amount);
      x.rows.push(r);
    }
    return Object.values(g).map(x => ({ ...x, open: x.out - x.back })).sort((a, b) => b.open - a.open);
  }
  LazyApp.owedOpen = h => groups(h).reduce((s, x) => s + Math.max(0, x.open), 0);
  // זיהוי כסף שרק עבר דרככם: נכנס ויצא אותו סכום בדיוק, בהפרש של עד יומיים
  LazyApp.passPairs = h => {
    const no = new Set((h.settings.passthru_no || []).map(String));
    const since = new Date(Date.now() - 45 * 864e5).toLocaleDateString('sv-SE');
    const tx = (h.rows.tx || []).filter(r => LazyApp.counted(r) && num(r.amount) >= 50 && dateOf(r) >= since && !r.month_shift);
    const ins = tx.filter(r => r.kind === 'הכנסה'), outs = tx.filter(r => r.kind !== 'הכנסה');
    const used = new Set(), pairs = [];
    for (const i of ins) for (const o of outs) {
      if (used.has(i.id) || used.has(o.id) || Math.abs(num(i.amount) - num(o.amount)) > 0.009) continue;
      if (Math.abs(Date.parse(dateOf(i)) - Date.parse(dateOf(o))) > 2 * 864e5 || no.has(i.id + '|' + o.id)) continue;
      used.add(i.id); used.add(o.id); pairs.push({ i, o });
    }
    return pairs;
  };
  LazyApp.passCard = h => {
    const p = LazyApp.passPairs(h)[0];
    if (!p) return '';
    const t = r => `${h.esc((r.desc || 'בלי תיאור').slice(0, 30))} · ${h.esc(dm(r))}`;
    return `<section class="card fin-card ow-pass"><b>נראה שכסף רק עבר דרכך?</b>
      <p>נכנס ${fmt(p.i.amount)} (${t(p.i)})<br>ויצא ${fmt(p.o.amount)} (${t(p.o)})</p>
      <div class="ow-pass__btns"><button type="button" class="btn btn--primary btn--sm" data-pass-yes="${h.esc(p.i.id)}|${h.esc(p.o.id)}">כן, לא לספור</button><button type="button" class="btn btn--ghost btn--sm" data-pass-no="${h.esc(p.i.id)}|${h.esc(p.o.id)}">לא, זה אמיתי</button></div></section>`;
  };

  LazyApp.view('owed', (params, h) => {
    const gs = groups(h);
    const open = gs.filter(x => x.open > 0.5), closed = gs.filter(x => x.open <= 0.5);
    const total = open.reduce((s, x) => s + x.open, 0);
    const names = [...new Set(gs.map(x => x.n))];
    const since = new Date(Date.now() - 60 * 864e5).toLocaleDateString('sv-SE');
    const recent = kind => (h.rows.tx || []).filter(r => (kind === 'הכנסה' ? r.kind === 'הכנסה' : r.kind !== 'הכנסה') && LazyApp.counted(r) && dateOf(r) >= since)
      .sort((a, b) => dateOf(b).localeCompare(dateOf(a))).slice(0, 40);
    const opts = list => list.map(r => `<option value="${h.esc(r.id)}">${h.esc(dm(r))} · ${h.esc((r.desc || 'בלי תיאור').slice(0, 28))} · ${Math.round(num(r.amount)).toLocaleString('en-US')} ₪</option>`).join('');
    const line = r => `<a class="sum-tx" href="#/t/tx/${h.esc(r.id)}"><span><b>${h.esc(r.desc || 'בלי תיאור')}</b><small>${h.esc(dm(r))} · ${r.count === 'החזר שקיבלנו' ? 'החזר' : 'הוצאה'}</small></span><b class="ltr" style="color:${r.count === 'החזר שקיבלנו' ? 'var(--c-green)' : 'inherit'}">${r.count === 'החזר שקיבלנו' ? '+' : '−'}${fmt(r.amount)}</b></a>`;
    const card = (x, isOpen) => `<details class="mz-hist"${isOpen && open.length === 1 ? ' open' : ''}><summary><b>${h.esc(x.n)}</b><span class="ltr" style="color:${isOpen ? 'var(--c-red)' : 'var(--c-green)'}">${isOpen ? 'חייבים ' + fmt(x.open) : 'הוחזר הכל'}</span></summary>
      <p class="muted" style="margin:0 0 6px">הוצאתם ${fmt(x.out)} · הוחזר ${fmt(x.back)}</p>
      ${x.rows.sort((a, b) => dateOf(b).localeCompare(dateOf(a))).map(line).join('')}
      <button type="button" class="chip-btn ow-ren-b" data-ow-ren aria-expanded="false">${h.icon('edit')}החלפת שם</button>
      <form class="tl__in ow-ren" data-ow-name="${h.esc(x.n)}" hidden><input value="${x.n === 'בלי שם' ? '' : h.esc(x.n)}" maxlength="60" autocomplete="off" aria-label="השם החדש" placeholder="השם החדש"><button>שמירה</button></form></details>`;
    const skipMonth = (h.rows.tx || []).filter(r => r.count === 'לא נספר' && P.key(dateOf(r)) === P.now());
    return `${h.top('חייבים לנו', 'כסף שהוצאתם ויחזירו לכם', '#/')}
      ${LazyApp.passCard(h)}
      <section class="fin-hero"><small>${total > 0.5 ? 'סך הכל חייבים לכם' : 'אף אחד לא חייב לכם כרגע'}</small><b><span class="ltr">${fmt(total)}</span></b>
        <p>ההוצאות וההחזרים האלה לא נספרים בתקציב, בהכנסות ובמעשר</p></section>

      <section class="card fin-card"><h3>מי חייב ומה</h3>${open.length ? open.map(x => card(x, true)).join('') : '<div class="empty">אין חובות פתוחים</div>'}
        ${closed.length ? `<h4 class="pc-h">הוחזרו במלואם</h4>${closed.map(x => card(x, false)).join('')}` : ''}</section>

      <form class="card fin-card ow-form" data-ow="out"><h3>הוצאה שיחזירו לנו</h3>
        <div class="f"><label for="ow-out">איזו הוצאה</label><select id="ow-out" name="id" required><option value="">בחר הוצאה מהחודשיים האחרונים</option>${opts(recent('הוצאה'))}</select></div>
        <div class="f"><label for="ow-out-n">מי מחזיר / בשביל מה</label><input id="ow-out-n" name="n" list="ow-names" required placeholder="למשל: העבודה של אשתי"></div>
        <button class="btn btn--primary" type="submit">${h.icon('check')}סמן כחייבים לנו</button></form>

      <form class="card fin-card ow-form" data-ow="back"><h3>הגיע החזר</h3>
        <div class="f"><label for="ow-back">איזו הכנסה היא ההחזר</label><select id="ow-back" name="id" required><option value="">בחר הכנסה מהחודשיים האחרונים</option>${opts(recent('הכנסה'))}</select></div>
        <div class="f"><label for="ow-back-n">על מה ההחזר</label><input id="ow-back-n" name="n" list="ow-names" required value="${open.length === 1 ? h.esc(open[0].n) : ''}" placeholder="אותו שם כמו בהוצאה"></div>
        <button class="btn btn--primary" type="submit">${h.icon('check')}סמן כהחזר</button></form>
      <datalist id="ow-names">${names.map(n => `<option value="${h.esc(n)}">`).join('')}</datalist>

      <form class="card fin-card ow-form" data-ow="skip"><h3>לא לספור בכלל</h3>
        <p class="muted">לכסף שרק עובר דרככם: מישהו מעביר לך, ואתה מוציא לו בחזרה. מסמנים גם את מה שנכנס וגם את מה שיצא.</p>
        <div class="f"><label for="ow-skip">איזו תנועה</label><select id="ow-skip" name="id" required><option value="">בחר תנועה מהחודשיים האחרונים</option>${opts((h.rows.tx || []).filter(r => LazyApp.counted(r) && dateOf(r) >= since).sort((a, b) => dateOf(b).localeCompare(dateOf(a))).slice(0, 60))}</select></div>
        <button class="btn btn--primary" type="submit">${h.icon('check')}סמן כלא נספר</button>
        ${skipMonth.length ? `<h4 class="pc-h">לא נספרו החודש (${skipMonth.length})</h4>${skipMonth.map(r => `<div class="sum-tx"><span><b>${h.esc(r.desc || '')}</b><small>${h.esc(dm(r))} · ${r.kind}</small></span><span class="ow-row-end"><b class="ltr">${fmt(r.amount)}</b><button type="button" class="chip-btn" data-ow-undo="${h.esc(r.id)}">להחזיר לספירה</button></span></div>`).join('')}` : ''}
      </form>`;
  });

  // החלפת שם: מעדכן את כל ההוצאות וההחזרים של אותו אדם ביחד, כדי שההחזר ימשיך לרדת מהחוב
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ow-ren]'); if (!b) return;
    const f = b.nextElementSibling, i = f.querySelector('input');
    f.hidden = !f.hidden; b.setAttribute('aria-expanded', String(!f.hidden));
    if (!f.hidden) { i.focus(); i.select(); }
  });
  let renaming = false;
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-ow-name]'); if (!f) return;
    e.preventDefault();
    const h = LazyApp.helpers, was = f.dataset.owName, now = f.querySelector('input').value.trim().replace(/\s+/g, ' ');
    if (renaming) return;
    if (!now) { h.toast('צריך לכתוב שם'); return; }
    if (now === was) { f.hidden = true; f.previousElementSibling.setAttribute('aria-expanded', 'false'); return; }
    const gs = groups(h), g = gs.find(x => x.n === was); if (!g) return;
    if (gs.some(x => x.n === now) && !confirm(`השם "${now}" כבר קיים. לאחד את שניהם לחשבון אחד?`)) return;
    renaming = true;
    let bad = 0;
    for (const r of g.rows) { try { await h.save('tx', { ...r, owed_by: now }); } catch { bad++; } }
    renaming = false; h.render();
    const d = [...document.querySelectorAll('[data-ow-name]')].find(x => x.dataset.owName === now); if (d) d.closest('details').open = true;
    setTimeout(() => h.toast(bad ? 'חלק מהשורות לא נשמרו. אפשר לנסות שוב' : 'השם הוחלף'), 30);
  });
  async function setCount(id, count, owed_by) {
    const h = LazyApp.helpers;
    const r = (h.rows.tx || []).find(x => x.id === id);
    if (!r) return;
    await h.save('tx', { ...r, count, owed_by: owed_by == null ? (r.owed_by || '') : owed_by }, r.id);
  }
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-ow]');
    if (!f) return;
    e.preventDefault();
    const h = LazyApp.helpers, kind = f.dataset.ow;
    const id = f.id.value, n = f.n ? f.n.value.trim().slice(0, 60) : '';
    if (!id) { h.toast('צריך לבחור תנועה'); return; }
    try {
      await setCount(id, kind === 'out' ? 'חייבים לנו' : kind === 'back' ? 'החזר שקיבלנו' : 'לא נספר', kind === 'skip' ? null : n);
      h.toast(kind === 'out' ? 'סומן: חייבים לנו' : kind === 'back' ? 'סומן כהחזר' : 'סומן: לא נספר');
      h.render();
    } catch (err) { h.toast('השמירה נכשלה'); }
  });
  document.addEventListener('click', async e => {
    const y = e.target.closest('[data-pass-yes],[data-pass-no]');
    if (y) {
      const h = LazyApp.helpers;
      const [i, o] = (y.dataset.passYes || y.dataset.passNo).split('|');
      y.disabled = true;
      if (y.dataset.passYes) { await setCount(i, 'לא נספר', null); await setCount(o, 'לא נספר', null); h.toast('סומן: לא נספר'); }
      else { await LazyApp.saveSettings({ passthru_no: [...(h.settings.passthru_no || []), i + '|' + o].slice(-300) }); h.toast('בסדר, זה נשאר'); }
      h.render();
      return;
    }
    const b = e.target.closest('[data-ow-undo]');
    if (!b) return;
    await setCount(b.dataset.owUndo, 'רגיל', null);
    LazyApp.helpers.toast('חזר לספירה'); LazyApp.helpers.render();
  });
})();


// ---------- להביא לחבר: אזור נפרד לגמרי באותה אפליקציה ----------
(function () {
  'use strict';
  const h = LazyApp.helpers;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const canInvite = () => h.live && h.role === 'owner' && !h.settings.created_via;
  async function call(body) {
    const { data } = await h.cloud.auth.getSession();
    const r = await fetch(window.APP_CONFIG.supabaseUrl + '/functions/v1/invite-friend', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: window.APP_CONFIG.supabaseKey, Authorization: 'Bearer ' + (data.session?.access_token || '') }, body: JSON.stringify(body) });
    return r.json().catch(() => ({ error: 'net' }));
  }
  function list(box, friends) {
    box.innerHTML = friends.length ? `<div class="list">${friends.map(f => `<div class="item"><span class="item__main"><b>${esc(f.name || 'חבר')}</b><small class="ltr">${esc(f.email)}</small></span><button type="button" class="btn btn--ghost btn--sm" data-fr-del="${esc(f.id)}">הסרה</button></div>`).join('')}</div>` : '<p class="muted">עוד לא הזמנת אף חבר.</p>';
  }
  LazyApp.friendsSection = () => canInvite() ? `<section class="card set"><h3>להביא את האפליקציה לחבר</h3>
      <p class="muted">החבר מקבל אזור משלו, ריק לגמרי. הוא לא רואה שום דבר שלך, ואתה לא רואה שום דבר שלו. כל שיפור באפליקציה מגיע גם אליו.</p>
      <form data-fr-add>
        <div class="f"><label for="fr-name">השם שלו</label><input id="fr-name" name="name" required maxlength="40" placeholder="למשל: משה"></div>
        <div class="f"><label for="fr-email">המייל שלו</label><input id="fr-email" name="email" type="email" dir="ltr" inputmode="email" required placeholder="name@gmail.com"></div>
        <button class="btn btn--primary" type="submit">שליחת הזמנה</button>
      </form>
      <h4 class="pc-h">חברים שהוזמנו</h4><div data-friends><p class="muted">טוען...</p></div>
    </section>` : '';
  const obs = new MutationObserver(async () => {
    const box = document.querySelector('[data-friends]');
    if (!box || box.dataset.loaded) return;
    box.dataset.loaded = '1';
    const r = await call({ action: 'list' });
    if (r.ok) list(box, r.friends); else box.innerHTML = '<p class="muted">לא הצלחנו לטעון.</p>';
  });
  obs.observe(document.getElementById('app'), { childList: true, subtree: true });
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-fr-add]');
    if (!f) return;
    e.preventDefault();
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'שולח...';
    const r = await call({ action: 'invite', name: f.name.value.trim(), email: f.email.value.trim() });
    btn.disabled = false; btn.textContent = 'שליחת הזמנה';
    if (r.ok) {
      h.toast(r.mailed ? `נשלחה הזמנה ל${f.name.value.trim()}` : 'האזור נפתח, אבל המייל לא נשלח. שלח לו את כתובת האפליקציה');
      f.reset(); list(document.querySelector('[data-friends]'), r.friends);
    } else h.toast(r.error === 'exists' ? 'המייל הזה כבר רשום באפליקציה' : r.error === 'email' ? 'נראה שחסר משהו במייל' : 'ההזמנה נכשלה');
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-fr-del]');
    if (!b) return;
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'למחוק את כל הנתונים שלו?'; setTimeout(() => { b.classList.remove('sure'); b.textContent = 'הסרה'; }, 5000); return; }
    const r = await call({ action: 'remove', id: b.dataset.frDel });
    if (r.ok) { h.toast('הוסר'); list(document.querySelector('[data-friends]'), r.friends); } else h.toast('ההסרה נכשלה');
  });
})();

// ---------- מסך התנועות בבנייה החדשה (לפי הסרטון): סיכום למעלה, סינון, לשוניות, רשימה וכרטיס פרטים ----------
// פעיל לכולם. אפשר לכבות במכשיר עם ?v2=0 ולהדליק שוב עם ?v2=1
(function () {
  'use strict';
  const sp = new URLSearchParams(location.search);
  try { if (sp.get('v2') === '0') localStorage.txV2Off = '1'; if (sp.get('v2') === '1') localStorage.removeItem('txV2Off'); } catch (e) {}
  const V2 = (() => { try { return localStorage.txV2Off !== '1'; } catch (e) { return true; } })();
  LazyApp.v2on = V2;
  if (!V2) return;
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const ui = { tab: 'all', per: 'all', cat: '', card: '', q: '', sel: '', names: false };
  // מציגים 60 תנועות, והשאר נטענות בלחיצה או בחיפוש
  const PAGE = 60;
  let rest = [];
  function more(n) {
    const box = document.querySelector('[data-v2-list]'), b = document.querySelector('[data-v2-more]');
    if (!box || !rest.length) return;
    box.insertAdjacentHTML('beforeend', rest.splice(0, n).join(''));
    if (b) { b.hidden = !rest.length; b.textContent = `להציג עוד תנועות (${rest.length})`; }
  }
  const dateOf = r => String(r.date || r.created_at || '').slice(0, 10);
  const fmt = n => '\u2066₪ ' + Math.round(n).toLocaleString('en-US') + '\u2069';
  const today = () => new Date().toISOString().slice(0, 10);
  const dayBig = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? 'בלי תאריך' : `${d.getDate()} ב${MONTHS[d.getMonth()]}`; };
  const dayFull = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? '' : `יום ${DAYS[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };

  LazyApp.view('list:tx', (params, h) => {
    const P = LazyApp.period;
    const catList = h.rows.categories || [];
    const cats = Object.fromEntries(catList.map(c => [c.id, c.name]));
    const all = [...(h.rows.tx || [])].sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
    const cur = P.key(today());
    const pers = [...new Set([cur, ...all.map(r => P.txKey(r)).filter(Boolean)])].sort().reverse();
    const per = ui.per || cur;
    const inPer = per === 'all' ? all : all.filter(r => P.txKey(r) === per);
    const sumKey = per === 'all' ? cur : per;
    const inSum = all.filter(r => P.txKey(r) === sumKey);
    const counted = inSum.filter(LazyApp.counted);
    const inc = counted.filter(r => r.kind === 'הכנסה').reduce((s, r) => s + (+r.amount || 0), 0);
    const exp = counted.filter(r => r.kind !== 'הכנסה').reduce((s, r) => s + (+r.amount || 0), 0);
    const left = inc - exp;
    const waiting = inPer.filter(r => !r.category && LazyApp.counted(r)).length;
    const inWait = counted.filter(r => !r.category).length;
    const perLabel = per === 'all' ? 'כל התנועות' : P.label(per);
    const sumLabel = P.label(sumKey);

    // לשוניות וסינון
    const tabs = [
      ['all', 'הכל', inPer.length],
      ['exp', 'הוצאות', inPer.filter(r => r.kind !== 'הכנסה').length],
      ['inc', 'הכנסות', inPer.filter(r => r.kind === 'הכנסה').length],
      ['wait', 'מחכות לקטגוריה', waiting]
    ];
    let list = inPer;
    if (ui.tab === 'exp') list = list.filter(r => r.kind !== 'הכנסה');
    if (ui.tab === 'inc') list = list.filter(r => r.kind === 'הכנסה');
    if (ui.tab === 'wait') list = list.filter(r => !r.category && LazyApp.counted(r));
    if (ui.cat) list = list.filter(r => r.category === ui.cat);
    if (ui.card) list = list.filter(r => LazyApp.cardOf(r) === ui.card);
    // כרטיסי האשראי: כמה יצא בכל כרטיס בחודש של הסיכום
    const cardList = LazyApp.cardTotals(h, sumKey);
    const sel = list.find(r => r.id === ui.sel) || (innerWidth >= 1000 ? list[0] : null);

    const dayHead = v => { const x = new Date(v + 'T12:00:00'); if (isNaN(x)) return 'בלי תאריך'; const n = Math.round((new Date(today() + 'T12:00:00') - x) / 864e5), s = `${x.getDate()}/${x.getMonth() + 1}`; return (n === 0 ? 'היום' : n === 1 ? 'אתמול' : x.toLocaleDateString('he-IL', { weekday: 'long' })) + ', ' + s + (x.getFullYear() === new Date().getFullYear() ? '' : '/' + x.getFullYear()); };
    const row = r => {
      const isInc = r.kind === 'הכנסה';
      const cat = cats[r.category] || '';
      const card = LazyApp.cardOf(r);
      const text = [r.desc, r.note, cat, r.notes, r.source, r.who, card && 'כרטיס ' + card, card && LazyApp.cardLabel(r), r.account].filter(Boolean).join(' ').toLowerCase();
      return `<button type="button" class="v2r ${isInc ? 'inc' : 'exp'}${sel && r.id === sel.id ? ' on' : ''}${LazyApp.counted(r) ? '' : ' skip'}" data-v2-sel="${h.esc(r.id)}" data-t="${h.esc(text)}">
        ${LazyApp.catIc(cat, isInc)}
        <span class="v2r__main"><b>${h.esc(r.desc || 'בלי תיאור')}</b>${r.note ? `<i class="tx-note">${h.icon('edit')}${h.esc(r.note)}</i>` : ''}<small>${!LazyApp.counted(r) ? h.esc(r.count) : cat ? h.esc(cat) : '<em>מחכה לקטגוריה</em>'}${card ? ` · <span class="tx-card">${h.icon('card')}<bdi>${h.esc(LazyApp.cardLabel(r))}</bdi></span>` : ''}</small></span>
        <span class="v2r__amt ltr">${isInc ? '+' : '−'}${fmt(+r.amount || 0)}</span></button>`;
    };

    const detail = r => {
      if (!r) return '<div class="v2d v2d--empty">בוחרים תנועה מהרשימה, והפרטים שלה יופיעו כאן.</div>';
      const isInc = r.kind === 'הכנסה';
      const cat = cats[r.category] || '';
      const rows = [
        ['קטגוריה', cat || (LazyApp.counted(r) ? 'מחכה לקטגוריה' : '')],
        ['הגיע מ', LazyApp.cardOf(r) ? `${r.source}: ${LazyApp.cardLabel(r)}` : r.source],
        ['מי', r.who],
        ['איך נספר', LazyApp.counted(r) ? (P.txKey(r) !== P.key(dateOf(r)) ? 'נספר ב-' + P.label(P.txKey(r)) : 'נספר בחודש שלו') : r.count + (r.owed_by ? ': ' + r.owed_by : '')],
        ['הערות', r.notes]
      ].filter(x => x[1]);
      return `<div class="v2d">
        <div class="v2d__top">
          <div><small>${h.esc(dayFull(dateOf(r)))}</small><h3>${h.esc(dayBig(dateOf(r)))}</h3></div>
          <span class="v2d__kind ${isInc ? 'inc' : 'exp'}">${isInc ? 'הכנסה' : 'הוצאה'}</span><button type="button" class="v2d__x" data-v2-close aria-label="סגירה">✕</button>
        </div>
        <p class="v2d__desc">${h.esc(r.desc || 'בלי תיאור')}</p>
        <form class="v2d__note" data-note-form="${h.esc(r.id)}"><input name="note" maxlength="80" autocomplete="off" value="${h.esc(r.note || '')}" placeholder="הוספת הערה: למה / למי" aria-label="הערה לתנועה"><button class="btn btn--ghost btn--sm" type="submit">שמירה</button></form>
        <div class="v2d__amt ltr ${isInc ? 'inc' : ''}">${isInc ? '+' : '−'}${fmt(+r.amount || 0)}</div>
        <dl class="v2d__f">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${h.esc(v)}</dd></div>`).join('')}</dl>
        ${r.receipt ? `<a class="v2d__img" href="${h.esc(r.receipt)}" target="_blank" rel="noopener"><img src="${h.esc(r.receipt)}" alt="צילום הקבלה"></a>` : ''}
        <div class="v2d__act">
          <a class="v2d__main" href="#/t/tx/${h.esc(r.id)}/edit">${h.icon('edit')}עריכה</a>
          ${!r.category && LazyApp.counted(r) ? `<a class="v2d__btn" href="#/x/sort">${h.icon('list')}למיון</a>` : ''}
          <a class="v2d__btn" href="#/t/tx/${h.esc(r.id)}">${h.icon('file')}כל הפרטים</a>
          ${r.ext_id ? '' : `<button type="button" class="v2d__btn v2d__del" data-txdel="${h.esc(r.id)}" aria-label="מחיקה">${h.icon('trash')}</button>`}
        </div>
      </div>`;
    };

    return `${h.top('תנועות', perLabel)}
      <div class="v2-sum">
        <section class="v2-card v2-card--main">
          <p class="v2-cap" style="margin:0 0 10px">${h.esc(sumLabel)}</p>
          <div class="v2-nums">
            <div><small><i class="dot inc"></i>נכנס</small><b class="ltr">${fmt(inc)}</b></div>
            <div><small><i class="dot"></i>יצא</small><b class="ltr">${fmt(exp)}</b></div>
            <div><small><i class="dot gold"></i>${left < 0 ? 'החודש במינוס' : 'החודש בפלוס'}</small><b class="ltr ${left < 0 ? 'neg' : ''}">${left < 0 ? '−' : ''}${fmt(Math.abs(left))}</b></div>
          </div>
          ${LazyApp.bankLine ? LazyApp.bankLine(h) : ''}
          ${inWait ? `<a class="bdx__sort" href="#/x/sort">${h.icon('clock')}${inWait === 1 ? 'תנועה אחת מהחודש מחכה' : inWait + ' תנועות מהחודש מחכות'} לקטגוריה</a>` : ''}
        </section>
      </div>
      <div class="v2-filters v2-filters--tx">
        <div class="search v2-search">${h.icon('search')}<input type="search" data-v2-q value="${h.esc(ui.q)}" placeholder="חיפוש: סופר, חשמל, שם החנות..." aria-label="חיפוש"></div>
        <select data-v2-per aria-label="חודש"><option value="all" ${per === 'all' ? 'selected' : ''}>חודש</option>${pers.map(k => `<option value="${k}" ${k === per ? 'selected' : ''}>${h.esc(P.label(k))}</option>`).join('')}</select>
        <select data-v2-cat aria-label="קטגוריה"><option value="">קטגוריה</option>${catList.map(c => `<option value="${h.esc(c.id)}" ${c.id === ui.cat ? 'selected' : ''}>${h.esc(c.name)}</option>`).join('')}</select>
        ${cardList.length ? `<select data-v2-card aria-label="כרטיס אשראי"><option value="">כרטיס</option>${cardList.map(c => `<option value="${c.n}" ${c.n === ui.card ? 'selected' : ''}>${h.esc(LazyApp.cardName(c.n, c.account))}</option>`).join('')}</select>` : ''}
      </div>
      ${cardList.length ? LazyApp.box('cards', 'card', 'כמה יצא בכל כרטיס', fmt(cardList.reduce((a, c) => a + c.sum, 0)), `<div class="v2-cards__head"><span class="muted">${h.esc(sumLabel)}</span><button type="button" class="v2-cards__edit" data-v2-names>${ui.names ? 'סגירה' : 'שמות ותקציב'}</button></div>
        <div class="v2-cards__list">${cardList.map(c => `<button type="button" class="v2-cardchip${c.n === ui.card ? ' on' : ''}" data-v2-cardchip="${c.n}"><span>${h.esc(LazyApp.cardName(c.n, c.account))}</span><b class="ltr">${fmt(c.sum)}</b><small>${c.budget ? `מתוך ${fmt(c.budget)} · ${c.sum > c.budget ? 'חריגה של ' + fmt(c.sum - c.budget) : 'נשארו ' + fmt(c.budget - c.sum)}` : c.cnt + ' תנועות'}</small>${c.budget ? `<i class="v2-cardchip__bar ${c.sum > c.budget ? 'over' : c.sum >= c.budget * 0.8 ? 'warn' : ''}"><i style="width:${Math.min(100, Math.round(c.sum / c.budget * 100))}%"></i></i>` : ''}</button>`).join('')}</div>
        ${ui.names ? `<div class="v2-cards__names">${cardList.map(c => `<label><span><bdi>${h.esc(c.account || 'כרטיס')} ${c.n}</bdi></span><input data-cardname="${c.n}" maxlength="30" value="${h.esc(((h.settings.card_names || {})[c.n]) || '')}" placeholder="שם, למשל: הכרטיס שלי" aria-label="שם לכרטיס ${c.n}"><span class="v2-cards__bud"><input data-cardbudget="${c.n}" type="number" inputmode="numeric" min="0" dir="ltr" value="${c.budget || ''}" placeholder="תקציב" aria-label="תקציב חודשי לכרטיס ${c.n}"><em>₪</em></span></label>`).join('')}<p class="muted">שם ותקציב חודשי לכל כרטיס. נשמר לבד כשיוצאים מהשדה. כשכרטיס מגיע ל-80% מהתקציב, ושוב כשהוא חורג, תקבל התראה במייל ובמחשב.</p></div>` : ''}`) : ''}
      <section class="v2-panel">
        <div class="v2-tabs">${tabs.map(([k, l, n]) => `<button type="button" class="${ui.tab === k ? 'on' : ''}" data-v2-tab="${k}">${l} <em>${n}</em></button>`).join('')}</div>
        <div class="v2-split">
          ${sel || innerWidth >= 1000 ? `<aside class="v2-detail" data-v2-detail>${detail(sel)}</aside>` : ''}
          <div class="v2-list" data-v2-list>${(() => { rest = []; const rows = list.map((r, i) => { const k = P.txKey(r); const sep = per === 'all' && (i === 0 || P.txKey(list[i - 1]) !== k) ? `<div class="v2-sep" data-sep="${h.esc(k)}">${k > cur ? 'עוד לא ירד · ' : ''}${h.esc(P.label(k))}</div>` : ''; const dy = i === 0 || dateOf(list[i - 1]) !== dateOf(r) ? `<div class="nday">${h.esc(dayHead(dateOf(r)))}</div>` : ''; return sep + dy + row(r); }); if (!ui.q) rest = rows.splice(PAGE); return rows.join('') || '<div class="empty"><b>אין כאן תנועות</b>אפשר לבחור חודש אחר או לשונית אחרת.</div>'; })()}</div>
        </div>
        ${rest.length ? `<button type="button" class="btn btn--ghost v2-moreb" data-v2-more>להציג עוד תנועות (${rest.length})</button>` : ''}
        <div class="empty" data-v2-none hidden><b>לא נמצא</b>נסו מילה אחרת.</div>
      </section>`;
  });

  function search() {
    const box = document.querySelector('[data-v2-list]');
    if (!box) return;
    const q = ui.q.trim().toLowerCase();
    if (q) more(Infinity);
    let any = false;
    box.querySelectorAll('.v2r').forEach(a => { const ok = !q || a.dataset.t.includes(q); a.hidden = !ok; any = any || ok; });
    box.querySelectorAll('.nday').forEach(d => { let n = d.nextElementSibling, vis = false; while (n && n.classList.contains('v2r')) { if (!n.hidden) vis = true; n = n.nextElementSibling; } d.hidden = !vis; });
    box.querySelectorAll('.v2-sep').forEach(sp => { let n = sp.nextElementSibling, vis = false; while (n && !n.classList.contains('v2-sep')) { if (!n.hidden) vis = true; n = n.nextElementSibling; } sp.hidden = !vis; });
    const none = document.querySelector('[data-v2-none]');
    if (none) none.hidden = any || !box.querySelector('.v2r');
  }
  const rerender = () => LazyApp.helpers.render();
  document.addEventListener('input', e => { if (e.target.matches('[data-v2-q]')) { ui.q = e.target.value; search(); } });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-v2-per]')) { ui.per = e.target.value; ui.sel = ''; rerender(); }
    if (e.target.matches('[data-v2-cat]')) { ui.cat = e.target.value; ui.sel = ''; rerender(); }
    if (e.target.matches('[data-v2-card]')) { ui.card = e.target.value; ui.sel = ''; rerender(); }
    if (e.target.matches('[data-cardbudget]')) {
      const h = LazyApp.helpers;
      const m = { ...(h.settings.card_budgets || {}) };
      const v = Math.max(0, Math.round(+e.target.value || 0));
      if (v) m[e.target.dataset.cardbudget] = v; else delete m[e.target.dataset.cardbudget];
      LazyApp.saveSettings({ card_budgets: m }).then(() => { h.toast(v ? 'התקציב נשמר' : 'התקציב נמחק'); rerender(); }, () => h.toast('השמירה נכשלה'));
    }
    if (e.target.matches('[data-cardname]')) {
      const h = LazyApp.helpers;
      const m = { ...(h.settings.card_names || {}) };
      const v = e.target.value.trim().slice(0, 30);
      if (v) m[e.target.dataset.cardname] = v; else delete m[e.target.dataset.cardname];
      LazyApp.saveSettings({ card_names: m }).then(() => { h.toast('השם נשמר'); rerender(); }, () => h.toast('השמירה נכשלה'));
    }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-v2-more]')) { more(100); return; }
    const cc = e.target.closest('[data-v2-cardchip]');
    if (cc) { ui.card = ui.card === cc.dataset.v2Cardchip ? '' : cc.dataset.v2Cardchip; ui.sel = ''; rerender(); return; }
    if (e.target.closest('[data-v2-names]')) { ui.names = !ui.names; rerender(); return; }
    const t = e.target.closest('[data-v2-tab]');
    if (t) { ui.tab = t.dataset.v2Tab; ui.sel = ''; rerender(); return; }
    if (e.target.closest('[data-v2-close]')) { ui.sel = ''; rerender(); return; }
    const s = e.target.closest('[data-v2-sel]');
    if (s) {
      ui.sel = s.dataset.v2Sel; rerender();
      if (innerWidth < 1000) requestAnimationFrame(() => document.querySelector('[data-v2-detail]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  });
  new MutationObserver(() => { if (document.querySelector('[data-v2-list]') && ui.q) search(); }).observe(document.getElementById('app') || document.body, { childList: true });
})();

// ---------- הבנייה החדשה: דוחות, "עוד" עם קופסאות, וסיכום עליון לתקציב ולמעשר ----------
(function () {
  'use strict';
  if (!LazyApp.v2on) return;
  const P = LazyApp.period;
  const h0 = LazyApp.helpers;
  const num = v => (isNaN(+v) ? 0 : +v);
  const fmt = n => '\u2066₪ ' + Math.round(n).toLocaleString('en-US') + '\u2069';
  const sfmt = n => (n < 0 ? '−' : '') + fmt(Math.abs(n));
  const SHORT = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
  const shortOf = k => SHORT[+String(k).split('-')[1] - 1] || k;
  const esc = s => h0.esc(s);
  const ui = { per: '', tab: 'exp' };

  // כרטיס סיכום עליון: מספרים גדולים + פסים, וכרטיס צד עם מספר גדול וקופסאות
  function strip({ nums, cap, bars, side }) {
    const max = Math.max(1, ...(bars || []).map(b => b[2] || b[1]));
    return `<div class="v2-sum">
      <section class="v2-card v2-card--main">
        <div class="v2-nums">${nums.map(([l, v, dot]) => `<div><small><i class="dot ${dot || ''}"></i>${esc(l)}</small><b class="ltr ${v < 0 ? 'neg' : ''}">${sfmt(v)}</b></div>`).join('')}</div>
        ${bars && bars.length ? `<p class="v2-cap">${esc(cap)}</p><div class="v2-bars">${bars.map(([l, v, of]) => `<div class="v2-bar"><span>${esc(l)}</span><b class="ltr">${fmt(v)}${of ? ` <small class="muted">מתוך ${fmt(of)}</small>` : ''}</b><i><em class="${of && v > of ? 'over' : ''}" style="width:${Math.max(4, Math.min(100, Math.round(v / (of || max) * 100)))}%"></em></i></div>`).join('')}</div>` : ''}
      </section>
      ${side ? `<section class="v2-card v2-card--side">
        <small>${esc(side.label)}</small>
        <b class="v2-big ltr">${fmt(Math.abs(side.value))}</b>
        <div class="v2-tiles">${side.tiles.map(t => `<${t.href ? `a href="${t.href}"` : 'div'} class="v2-tile ${t.gold ? 'v2-tile--gold' : ''}"><b>${t.b}</b><small>${esc(t.s)}</small></${t.href ? 'a' : 'div'}>`).join('')}</div>
      </section>` : ''}
    </div>`;
  }
  LazyApp.v2strip = strip;

  function per(h, k) {
    const cats = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c.name]));
    const tx = (h.rows.tx || []).filter(r => LazyApp.counted(r) && P.txKey(r) === k);
    let inc = 0, exp = 0; const incBy = {}, expBy = {}, whoBy = {};
    for (const r of tx) {
      const a = num(r.amount), c = cats[r.category] || 'בלי קטגוריה';
      if (r.kind === 'הכנסה') { inc += a; incBy[c] = (incBy[c] || 0) + a; }
      else { exp += a; expBy[c] = (expBy[c] || 0) + a; const w = r.who || 'לא צוין'; whoBy[w] = (whoBy[w] || 0) + a; }
    }
    return { k, tx, inc, exp, left: inc - exp, incBy, expBy, whoBy };
  }
  const sorted = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  function chart(series, opts = {}) {
    const max = Math.max(1, ...series.flatMap(s => [s.inc, s.exp]));
    return `<div class="v2-chart ${opts.mini ? 'v2-chart--mini' : ''}">
      ${opts.mini ? '' : '<div class="v2-chart__leg"><span><i class="inc"></i>נכנס</span><span><i></i>יצא</span></div>'}
      <div class="v2-chart__cols">${series.map(s => `<div class="v2-chart__col${s.on ? ' on' : ''}"><div class="v2-chart__bars"><i class="inc" style="height:${Math.round(s.inc / max * 100)}%" title="נכנס ${fmt(s.inc)}"></i><i style="height:${Math.round(s.exp / max * 100)}%" title="יצא ${fmt(s.exp)}"></i></div>${opts.mini ? '' : `<small>${shortOf(s.k)}</small>`}</div>`).join('')}</div>
    </div>`;
  }
  const last6 = (h, end) => Array.from({ length: 6 }, (_, i) => per(h, P.shift(end, i - 5)));

  // ---------- דוחות ----------
  LazyApp.view('reports', (params, h) => {
    const cur = P.now();
    const keys = [...new Set([cur, ...(h.rows.tx || []).map(r => P.txKey(r)).filter(Boolean)])].sort().reverse();
    const k = ui.per || cur;
    const d = per(h, k);
    const six = last6(h, k).map(s => ({ ...s, on: s.k === k }));
    const owner = h.settings.owner || 'אני';
    const lists = {
      exp: { t: 'לאן הלך הכסף', rows: sorted(d.expBy), total: d.exp },
      inc: { t: 'מאיפה נכנס הכסף', rows: sorted(d.incBy), total: d.inc },
      who: { t: 'מי הוציא', rows: sorted(d.whoBy), total: d.exp }
    };
    const L = lists[ui.tab] || lists.exp;
    const avg = six.filter(s => s.inc || s.exp);
    const avgExp = avg.length ? avg.reduce((a, s) => a + s.exp, 0) / avg.length : 0;
    return `${h.top('דוחות', P.label(k))}
      ${strip({
        nums: [['נכנס', d.inc, 'inc'], ['יצא', d.exp], [d.left < 0 ? 'החודש במינוס' : 'החודש בפלוס', d.left, 'gold']],
      })}
      <div class="v2-filters">
        <span class="v2-filters__lbl">סינון</span>
        <select data-rp-per aria-label="חודש">${keys.map(x => `<option value="${x}" ${x === k ? 'selected' : ''}>${esc(P.label(x))}</option>`).join('')}</select>
        <a class="btn btn--ghost btn--sm" href="#/x/summary?m=${k}">${h.icon('chart')}סיכום החודש</a>
      </div>
      <section class="v2-panel">
        <div class="v2-tabs">${[['exp', 'הוצאות', Object.keys(d.expBy).length], ['inc', 'הכנסות', Object.keys(d.incBy).length], ['who', 'לפי מי', Object.keys(d.whoBy).length]].map(([id, l, n]) => `<button type="button" class="${ui.tab === id ? 'on' : ''}" data-rp-tab="${id}">${l} <em>${n}</em></button>`).join('')}</div>
        <div class="v2-split">
          <aside class="v2-detail"><div class="v2d">
            <div class="v2d__top"><div><small>חצי השנה האחרונה · בממוצע יוצאים ${fmt(avgExp)} בחודש</small><h3>נכנס מול יצא</h3></div></div>
            ${chart(six)}
            <table class="v2-tbl"><thead><tr><th></th>${six.slice(-3).map(s => `<th>${shortOf(s.k)}</th>`).join('')}</tr></thead><tbody>
              <tr><td>נכנס</td>${six.slice(-3).map(s => `<td><span class="ltr">${fmt(s.inc)}</span></td>`).join('')}</tr>
              <tr><td>יצא</td>${six.slice(-3).map(s => `<td><span class="ltr">${fmt(s.exp)}</span></td>`).join('')}</tr>
              <tr class="sum"><td>נשאר</td>${six.slice(-3).map(s => `<td><span class="ltr ${s.left < 0 ? 'neg' : ''}">${sfmt(s.left)}</span></td>`).join('')}</tr>
            </tbody></table>
          </div></aside>
          <div class="v2-list">
            <p class="v2-cap" style="margin-top:2px">${esc(L.t)}</p>
            ${L.rows.map(([n, v]) => `<div class="v2-src"><span class="v2r__ic">${h.icon(ui.tab === 'inc' ? 'coins' : ui.tab === 'who' ? 'users' : 'wallet')}</span><div><b>${esc(n === 'אני' ? owner : n)}</b><i><em style="width:${Math.round(v / Math.max(1, L.rows[0][1]) * 100)}%"></em></i><small>${L.total ? Math.round(v / L.total * 100) : 0}% מהסך</small></div><b class="ltr">${fmt(v)}</b></div>`).join('') || '<div class="empty"><b>אין נתונים לחודש הזה</b>אפשר לבחור חודש אחר.</div>'}
          </div>
        </div>
      </section>`;
  });

  // ---------- עוד: קופסאות גדולות ----------
  LazyApp.view('more', (params, h) => {
    const k = P.now();
    const mz = LazyApp.maaser ? LazyApp.maaser.calc(h).toGive : 0;
    const owed = LazyApp.owedOpen ? LazyApp.owedOpen(h) : 0;
    const cats = h.rows.categories || [];
    const today = new Date().toISOString().slice(0, 10);
    const yearly = (h.rows.yearly || []).filter(y => y.when && y.when >= today).sort((a, b) => a.when.localeCompare(b.when));
    const debts = (h.rows.debts || []).filter(x => x.urgency !== 'נסגר');
    const assets = (h.rows.assets || []).reduce((a, x) => a + num(x.value), 0);
    const subs = LazyApp.subs(h).filter(x => (h.settings.sub_marks || {})[x.key] !== 'hide');
    const r = (href, icon, title, sub, val, cls) => `<li><a class="todo__r ${cls || ''}" href="${href}"><i>${h.icon(icon)}</i><span><b>${title}</b><small>${sub}</small></span>${val ? `<em class="ltr">${val}</em>` : ''}${h.icon('back', 'todo__go')}</a></li>`;
    const d = per(h, k);
    const six = last6(h, k).map((x, j) => ({ ...x, on: j === 5 }));
    const budget = cats.filter(c => c.group !== 'הכנסות').reduce((a, c) => a + (num(c.target) || num(c.now)), 0);
    const tile = (href, icon, title, big, sub, word) => `<a class="v2-box" href="${href}"><span class="v2-box__ic">${h.icon(icon)}</span><b class="v2-box__t">${title}</b><b class="v2-box__n ${word ? 'v2-box__n--word' : 'ltr'}">${big}</b><small>${sub}</small></a>`;
    const debtPay = debts.reduce((a, x) => a + num(x.payment) * (x.currency === 'דולר' ? 3.6 : 1), 0);
    const nAssets = (h.rows.assets || []).length;
    return `${h.top('עוד')}
      <div class="v2-boxes v2-boxes--more">
        <a class="v2-box v2-box--big" href="#/x/reports"><span class="v2-box__ic">${h.icon('chart')}</span>
          <b class="v2-box__t">דוחות</b><b class="v2-box__n ltr ${d.left < 0 ? 'neg' : ''}">${sfmt(d.left)}</b><small>${d.left < 0 ? 'החודש במינוס' : 'החודש בפלוס'}: <span class="nw">נכנס ${fmt(d.inc)},</span> <span class="nw">יצא ${fmt(d.exp)}</span></small>
          ${chart(six)}</a>
        ${tile('#/x/budget', 'list', 'התקציב החודשי', budget ? fmt(Math.abs(budget - d.exp)) : 'עוד אין', budget ? (d.exp > budget ? '<em>מעל התקציב</em>' : `נשאר מתוך <span class="nw">${fmt(budget)}</span>`) : 'אפשר להגדיר בלחיצה', !budget)}
        ${tile('#/x/maaser', 'coins', 'מעשר', fmt(Math.abs(mz)), mz > 0.5 ? '<em>נשאר להפריש</em>' : mz < -0.5 ? 'יתרת זכות' : 'הכל מופרש')}
        ${tile('#/x/subs', 'rows', 'תשלומים קבועים', fmt(subs.reduce((a, x) => a + x.month, 0)), 'מנויים וביטוחים, לחודש')}
        ${tile('#/x/summary', 'file', 'סיכום חודשי', esc(P.label(P.shift(k, -1))), 'החודש הקודם במבט אחד', true)}
        ${tile('#/x/owed', 'users', 'חייבים לנו', owed ? fmt(owed) : 'אין', owed ? 'עוד לא חזר אלינו' : 'אין חובות פתוחים', !owed)}
        ${tile('#/t/debts', 'wallet', 'חובות והלוואות', debts.length ? fmt(debtPay) : 'אין', debts.length ? `החזר לחודש, ${debts.length} פתוחים` : 'אין חובות פתוחים', !debts.length)}
        ${tile('#/t/yearly', 'calendar', 'מעגל השנה', yearly[0] ? esc(yearly[0].name || '') : 'אין קרובים', yearly[0] ? `ב-${yearly[0].when.split('-').reverse().map(Number).slice(0, 2).join('/')}` : 'חגים והוצאות שנתיות', true)}
        ${tile('#/t/assets', 'star', 'נכסים וחסכונות', assets ? fmt(assets) : 'עוד אין', nAssets ? `${nAssets} נכסים` : 'אפשר להוסיף בלחיצה', !assets)}
      </div>
      <section class="card todo"><h3>ניהול</h3><ul>${[
        ...(LazyApp.ask ? [r('#/x/ask', 'chat', 'שאלו אותי', 'תשובות על קניות, יתרה ותנועות')] : []),
        r('#/t/categories', 'board', 'קטגוריות', `${cats.length} קטגוריות, עריכה ויעדים`),
        r('#/x/budget-plan', 'edit', 'עדכון התקציב', 'הצעה לפי מה שיוצא באמת'),
        r('#/x/home-edit', 'home', 'סידור מסך הבית', 'מה מוצג ובאיזה סדר'),
        r('#/settings', 'settings', 'הגדרות', 'משפחה, בנק, קו טלפוני, סגנון וסיסמה')
      ].join('')}</ul></section>`;
  });

  document.addEventListener('change', e => { if (e.target.matches('[data-rp-per]')) { ui.per = e.target.value; h0.render(); } });
  document.addEventListener('click', e => { const t = e.target.closest('[data-rp-tab]'); if (t) { ui.tab = t.dataset.rpTab; h0.render(); } });
})();

// ---------- הבנייה החדשה: קופסת דוחות בבית, ומסך הוספת תנועה כמו בסרטון ----------
(function () {
  'use strict';
  if (!LazyApp.v2on) return;
  const P = LazyApp.period;
  const h0 = LazyApp.helpers;
  const esc = s => h0.esc(s);
  const num = v => (isNaN(+v) ? 0 : +v);
  const fmt = n => '\u2066₪ ' + Math.round(n).toLocaleString('en-US') + '\u2069';
  const SHORT = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];

  // קופסת דוחות קטנה במסך הבית: גרף של חצי שנה, ולחיצה פותחת את הדוחות
  LazyApp.v2homeBox = h => {
    const six = Array.from({ length: 6 }, (_, i) => {
      const k = P.shift(P.now(), i - 5);
      let inc = 0, exp = 0;
      for (const r of h.rows.tx || []) if (LazyApp.counted(r) && P.txKey(r) === k) { if (r.kind === 'הכנסה') inc += num(r.amount); else exp += num(r.amount); }
      return { k, inc, exp };
    });
    if (!six.some(s => s.inc || s.exp)) return '';
    const max = Math.max(1, ...six.flatMap(s => [s.inc, s.exp]));
    const prev = six[4], cur = six[5];
    const diff = prev.exp ? Math.round((cur.exp - prev.exp) / prev.exp * 100) : null;
    return `<a class="v2-home" href="#/x/reports">
      <div class="v2-home__txt"><small>דוחות · חצי שנה</small><b>נכנס מול יצא</b>
        <span>${diff === null ? 'לחצו לכל הפרטים' : diff > 0 ? `החודש יצא <em class="neg">${diff}% יותר</em> מהחודש הקודם` : diff < 0 ? `החודש יצא <em class="pos">${-diff}% פחות</em> מהחודש הקודם` : 'החודש יצא כמו בחודש הקודם'}</span></div>
      <div class="v2-chart v2-chart--home"><div class="v2-chart__cols">${six.map((s, i) => `<div class="v2-chart__col${i === 5 ? ' on' : ''}"><div class="v2-chart__bars"><i class="inc" style="height:${Math.round(s.inc / max * 100)}%"></i><i style="height:${Math.round(s.exp / max * 100)}%"></i></div><small>${SHORT[+s.k.split('-')[1] - 1]}</small></div>`).join('')}</div></div>
    </a>`;
  };

  // ---------- תנועה חדשה: סכום גדול, וכפתורים עגולים לבחירה ----------
  const today = () => new Date().toLocaleDateString('sv-SE');
  LazyApp.view('new:tx', (params, h) => {
    const t = h.table('tx');
    const F = id => t.fields.find(f => f.id === id);
    const g = id => params.get(id) || '';
    const kind = g('kind') === 'הכנסה' ? 'הכנסה' : 'הוצאה';
    const cats = h.rows.categories || [];
    // הקטגוריות שהכי משתמשים בהן מופיעות ראשונות
    const used = {};
    for (const r of h.rows.tx || []) if (r.category) used[r.category] = (used[r.category] || 0) + 1;
    const ordered = [...cats].sort((a, b) => (used[b.id] || 0) - (used[a.id] || 0));
    const recent = [...new Set((h.rows.tx || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map(r => String(r.desc || '').trim()).filter(Boolean))].slice(0, 60);
    const pill = (name, v, label, on, extra = '') => `<label class="nx-pill" ${extra}><input type="radio" name="${name}" value="${esc(v)}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
    const whoOpts = F('who').options || ['אני', 'אשתי'];
    const srcOpts = (F('source').options || []).filter(x => !['וואטסאפ', 'טלפון'].includes(x));
    const src = g('source') || 'ידני';
    const rec = g('receipt');
    return `${h.top(kind === 'הכנסה' ? 'הכנסה חדשה' : 'הוצאה חדשה', 'רושמים בכמה לחיצות', '#/t/tx')}
      <form class="nx" data-nx data-kind="${kind}" novalidate>
        <div class="nx-kind">${pill('kind', 'הוצאה', 'הוצאה', kind === 'הוצאה')}${pill('kind', 'הכנסה', 'הכנסה', kind === 'הכנסה')}</div>
        <div class="nx-grid">
          <section class="nx-card nx-card--main">
            <label class="nx-lbl" for="nx-amt">כמה</label>
            <div class="nx-amt"><b>₪</b><input id="nx-amt" name="amount" type="text" inputmode="decimal" dir="ltr" placeholder="0" value="${esc(g('amount'))}" autocomplete="off"></div>
            <label class="nx-lbl" for="nx-desc">על מה</label>
            <input class="nx-in" id="nx-desc" name="desc" list="nx-recent" placeholder="${kind === 'הכנסה' ? 'למשל: משכורת, דמי חנוכה' : 'למשל: שופרסל, חשמל, יש חסד'}" value="${esc(g('desc'))}" autocomplete="off">
            <datalist id="nx-recent">${recent.map(d => `<option value="${esc(d)}">`).join('')}</datalist>
            <label class="nx-lbl" for="nx-date">מתי</label>
            <input class="nx-in" id="nx-date" name="date" type="date" value="${esc((g('date') || today()).slice(0, 10))}">
            <span class="nx-lbl">קטגוריה</span>
            <div class="nx-pills nx-cats">${ordered.map(c => pill('category', c.id, c.name, g('category') === c.id, `data-g="${c.group === 'הכנסות' ? 'הכנסה' : 'הוצאה'}"`)).join('')}</div>
            <p class="nx-hint">לא בטוחים? אפשר לדלג. ננסה לזהות לבד, ואם לא, התנועה תחכה במיון המהיר.</p>
          </section>
          <section class="nx-card">
            <span class="nx-lbl">של מי</span>
            <div class="nx-pills">${whoOpts.map((w, i) => pill('who', w, w, (g('who') || whoOpts[0]) === w)).join('')}</div>
            <span class="nx-lbl">הגיע מ</span>
            <div class="nx-pills">${srcOpts.map(x => pill('source', x, x, src === x)).join('')}</div>
            <span class="nx-lbl">צילום הקבלה</span>
            <div class="photo-in nx-photo">${rec ? `<img src="${esc(rec)}" alt="">` : ''}<label class="nx-drop">${h.icon('camera')}<span>${rec ? 'החלפה' : 'צילום או העלאה'}</span><input type="file" accept="image/*" capture="environment" data-photo="receipt" hidden></label><input type="hidden" name="receipt" value="${esc(rec)}"></div>
            <details class="nx-more"><summary>עוד אפשרויות</summary>
              <span class="nx-lbl">איך לספור</span>
              <div class="nx-pills">${(F('count').options || []).map(x => pill('count', x, x, (g('count') || 'רגיל') === x)).join('')}</div>
              <label class="nx-lbl" for="nx-owed">ממי / בשביל מה (לחייבים לנו)</label>
              <input class="nx-in" id="nx-owed" name="owed_by" value="${esc(g('owed_by'))}">
              <span class="nx-lbl">שייך לחודש</span>
              <div class="nx-pills">${(F('month_shift').options || []).map(x => pill('month_shift', x, x, (g('month_shift') || 'לפי התאריך') === x)).join('')}</div>
            </details>
          </section>
        </div>
        <section class="nx-card nx-notes"><label class="nx-lbl" for="nx-notes">הערות</label><textarea class="nx-in" id="nx-notes" name="notes" rows="2" placeholder="לא חובה">${esc(g('notes'))}</textarea></section>
        <div class="nx-bar"><a class="btn btn--ghost" href="#/t/tx">ביטול</a><button class="btn btn--primary" type="submit">${h.icon('check')}שמירה</button></div>
        <a class="nx-full" href="#/t/tx/new?full=1">לטופס המלא</a>
      </form>`;
  });

  const sync = form => {
    const k = form.querySelector('input[name=kind]:checked')?.value || 'הוצאה';
    form.dataset.kind = k;
    form.querySelectorAll('.nx-cats .nx-pill').forEach(p => {
      const ok = p.dataset.g === k;
      p.hidden = !ok;
      if (!ok) { const i = p.querySelector('input'); if (i.checked) i.checked = false; }
    });
    const top = document.querySelector('.top__title h1');
    if (top) top.textContent = k === 'הכנסה' ? 'הכנסה חדשה' : 'הוצאה חדשה';
    const d = form.querySelector('#nx-desc');
    if (d) d.placeholder = k === 'הכנסה' ? 'למשל: משכורת, דמי חנוכה' : 'למשל: שופרסל, חשמל, יש חסד';
  };
  new MutationObserver(() => { const f = document.querySelector('[data-nx]'); if (f && !f.dataset.ready) { f.dataset.ready = 1; sync(f); setTimeout(() => { const a = f.querySelector('#nx-amt'); if (a && !a.value && innerWidth >= 1000) a.focus(); }, 50); } }).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  document.addEventListener('change', e => { const f = e.target.closest('[data-nx]'); if (f && e.target.name === 'kind') sync(f); });
  document.addEventListener('submit', async e => {
    const form = e.target.closest('[data-nx]');
    if (!form) return;
    e.preventDefault();
    const fd = new FormData(form);
    const v = k => String(fd.get(k) || '').trim();
    const amount = +v('amount').replace(/[^\d.]/g, '');
    if (!amount) { h0.toast('כתבו סכום'); form.querySelector('#nx-amt').focus(); return; }
    if (!v('desc')) { h0.toast('כתבו על מה'); form.querySelector('#nx-desc').focus(); return; }
    const row = { kind: v('kind') || 'הוצאה', amount, desc: v('desc'), date: v('date') || today(), category: v('category'), who: v('who'), source: v('source') || 'ידני', receipt: v('receipt'), notes: v('notes'), count: v('count') || 'רגיל', owed_by: v('owed_by'), month_shift: v('month_shift') || 'לפי התאריך' };
    for (const k of Object.keys(row)) if (row[k] === '') delete row[k];
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      await h0.save('tx', row);
      h0.toast(row.kind === 'הכנסה' ? 'ההכנסה נשמרה' : 'ההוצאה נשמרה');
      location.hash = '#/t/tx';
    } catch (err) { btn.disabled = false; h0.toast(err.message || 'לא הצלחנו לשמור. נסו שוב.'); }
  });
})();

// ---------- מסך קטגוריה: העברה מהירה לקטגוריה אחרת, וחיפוש ----------
document.addEventListener('change', async e => {
  const sel = e.target.closest('[data-catmove]');
  if (!sel || !sel.value) return;
  const h = LazyApp.helpers;
  const r = (h.rows.tx || []).find(x => x.id === sel.dataset.catmove);
  if (!r) return;
  const v = sel.value;
  sel.disabled = true;
  try {
    const before = { ...r };
    if (v === 'skip' || v === 'count') {
      await h.save('tx', { ...r, count: v === 'skip' ? 'לא נספר' : '' });
      h.render();
      h.toast(v === 'skip' ? 'סומן: לא נספר' : 'נספר שוב', async () => { await h.save('tx', before); h.render(); });
      return;
    }
    const to = v === '-' ? '' : v;
    const name = to ? ((h.rows.categories || []).find(c => c.id === to) || {}).name : 'מחכות לקטגוריה';
    await h.save('tx', { ...r, category: to });
    h.render();
    h.toast(`הועבר ל${name}`, async () => { await h.save('tx', before); h.render(); });
  } catch (err) { sel.disabled = false; sel.value = ''; h.toast('ההעברה נכשלה'); }
});
document.addEventListener('input', e => {
  const q = e.target.closest('[data-catq]');
  if (!q) return;
  const v = q.value.trim();
  q.closest('.section').querySelectorAll('.txr-wrap').forEach(w => { w.hidden = v && !w.textContent.includes(v); });
  q.closest('.section').querySelectorAll('.v2-sep').forEach(sp => { let n = sp.nextElementSibling, any = false; while (n && !n.classList.contains('v2-sep')) { if (!n.hidden) any = true; n = n.nextElementSibling; } sp.hidden = !any; });
});

// ---------- הערה קצרה לתנועה (למה / למי), מכרטיס התנועה ----------
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-note-form]');
  if (!f) return;
  e.preventDefault();
  const h = LazyApp.helpers;
  const r = (h.rows.tx || []).find(x => x.id === f.dataset.noteForm);
  if (!r) return;
  const note = String(f.note.value || '').trim().slice(0, 80);
  if (note === (r.note || '')) return;
  try { await h.save('tx', { ...r, note }); h.toast(note ? 'ההערה נשמרה' : 'ההערה נמחקה'); h.render(); }
  catch (err) { h.toast('השמירה נכשלה'); }
});


// ---------- תקציב בלחיצה אחת, וצפי לסוף החודש ----------
(function () {
  'use strict';
  const P = LazyApp.period;
  const num = v => +v || 0;
  const fmt = n => '\u2066₪ ' + Math.round(Math.abs(n)).toLocaleString('en-US') + '\u2069';
  const EXP = ['הוצאות קבועות', 'הוצאות משתנות', 'צריכה שוטפת', 'מעשרות וצדקה'];
  const FIX = ['הוצאות קבועות', 'מעשרות וצדקה'];
  const range = k => { const r = P.range(k); return { from: r.from, to: r.to, dT: Math.round((r.to - r.from) / 864e5) + 1 }; };

  // סכומים לפי חודש ולפי קטגוריה
  function sums(h, keys) {
    const out = {};
    for (const k of keys) out[k] = { inc: {}, exp: {}, I: 0, E: 0, V: 0, big: 0 };
    const grp = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c.group]));
    for (const r of h.rows.tx || []) {
      if (!LazyApp.counted(r)) continue;
      const p = out[P.txKey(r)];
      if (!p) continue;
      const a = num(r.amount), c = r.category || '';
      if (r.kind === 'הכנסה') { p.I += a; if (c) p.inc[c] = (p.inc[c] || 0) + a; }
      else { p.E += a; if (c) p.exp[c] = (p.exp[c] || 0) + a; if (!c || !FIX.includes(grp[c])) { p.V += a; if (a >= 800) p.big += a; } }
    }
    return { out, grp };
  }

  // אותו חישוב כמו במייל (summary.ts, forecastMonth), משנים בשני המקומות: מה שכבר היה, קבועים שעוד לא הגיעו,
  // וקניות ושוטף לפי מה שיצא באמת מאותו יום ועד סוף החודש ב-3 החודשים הקודמים
  LazyApp.forecast = h => {
    const cur = P.now(), prev = [1, 2, 3].map(n => P.shift(cur, -n));
    const { dT, from } = range(cur);
    const dE = Math.min(dT, Math.round((new Date(new Date().toDateString()) - from) / 864e5) + 1);
    const { out, grp } = sums(h, [cur, ...prev]);
    const nm = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c.name]));
    const now = out[cur];
    const missing = (side, ok) => {
      const ids = new Set(prev.flatMap(k => Object.keys(out[k][side])));
      const l = [];
      for (const c of ids) {
        if (!ok(c) || (now[side][c] || 0) > 0) continue;
        const vals = prev.map(k => out[k][side][c] || 0).filter(v => v > 0);
        if (vals.length >= 2) l.push({ id: c, name: nm[c] || '', amount: vals.reduce((a, v) => a + v, 0) / vals.length });
      }
      return l;
    };
    const tail = {};
    for (const k of prev) { const a = P.range(k).from; a.setHours(12); a.setDate(a.getDate() + dE); tail[k] = { n: 0, soft: 0, fix: {}, from: a.toLocaleDateString('sv-SE') }; }
    for (const r of h.rows.tx || []) {
      const t = LazyApp.counted(r) && tail[P.txKey(r)];
      if (!t) continue;
      t.n++;
      const a = num(r.amount), c = r.category || '';
      if (r.kind === 'הכנסה' || String(r.date || r.created_at || '').slice(0, 10) < t.from) continue;
      if (c && FIX.includes(grp[c])) t.fix[c] = (t.fix[c] || 0) + a; else if (a < 800) t.soft += a; // קנייה גדולה חד-פעמית לא נחשבת כהרגל
    }
    const T = prev.filter(k => tail[k].n), avg = v => v.reduce((a, x) => a + x, 0) / Math.max(1, v.length);
    // קבועות שיורדות גם בהמשך החודש (קופת חולים, ביטוח): לא יותר ממה שחסר עד הסכום החודשי הרגיל, כדי לא לספור פעמיים
    const late = [...new Set(T.flatMap(k => Object.keys(tail[k].fix)))].filter(c => T.filter(k => tail[k].fix[c] > 0).length >= 2)
      .map(c => ({ id: c, name: nm[c] || '', amount: Math.min(avg(T.map(k => tail[k].fix[c] || 0)), Math.max(0, avg(T.map(k => out[k].exp[c] || 0)) - (now.exp[c] || 0))) }));
    const incMiss = missing('inc', () => true);
    const fixMiss = [...missing('exp', c => FIX.includes(grp[c])), ...late.filter(x => x.amount >= 1 && (now.exp[x.id] || 0) > 0)];
    const remVar = dT > dE ? avg(T.map(k => tail[k].soft)) : 0;
    const sum = l => l.reduce((a, x) => a + x.amount, 0);
    return { end: now.I + sum(incMiss) - now.E - sum(fixMiss) - remVar, income: now.I, spent: now.E, incMiss, fixMiss, remVar, dE, dT, hasHistory: prev.some(k => out[k].E > 0) };
  };

  // עצות לפי הנתונים. אותו חישוב נמצא גם בשרת (summary.ts, adviceTips): משנים בשני המקומות
  const FIXED = FIX;
  function adviceTips(d, fmt) {
  const left = Math.max(1, d.dT - d.dE), f = d.f, sumA = (l) => l.reduce((a, x) => a + x.amount, 0);
  const tips = [];
  // 1. כמה מותר ביום כדי לא להיכנס למינוס
  const room = f.income + sumA(f.incMiss) - f.spent - sumA(f.fixMiss), pace = f.remVar / left;
  const goal = +d.goal || 0, aim = room > goal ? goal : 0; // אם היעד כבר לא אפשרי, לפחות לא להיכנס למינוס
  if (f.end < goal) tips.push(room > 0
    ? { k: 'day', title: `עד ${fmt(Math.floor((room - aim) / left / 5) * 5)} ליום`, text: `זה מה שאפשר להוציא על קניות ושוטף עד סוף החודש, ${aim ? `כדי לחסוך ${fmt(aim)}` : 'בלי להיכנס למינוס'}. בדרך כלל יוצאים לכם בימים האלה ${fmt(pace)} ליום.` }
    : { k: 'day', title: 'רק מה שהכרחי עד סוף החודש', text: `כבר עכשיו חסרים ${fmt(room)} לחודש הזה. כדאי לדחות לחודש הבא כל קנייה שיכולה לחכות.` });
  // 2. קטגוריות שיצא בהן יותר מהתקציב, או מהרגיל אם אין תקציב
  const over = [];
  for (const c of d.cats) {
    const used = d.now.exp[c.id] || 0;
    if (!used || /מעשר|חומש/.test(c.name)) continue;
    const vals = d.prev.map((p) => p.exp[c.id] || 0).filter((v) => v > 0);
    const avg = vals.length >= 2 ? vals.reduce((a, v) => a + v, 0) / vals.length : 0;
    const budget = +c.target || +c.now || 0, ref = budget || avg, gap = used - ref;
    if (!ref || gap < 100 || gap < ref * 0.1) continue;
    const list = d.tx.filter((r) => r.category === c.id), big = list.reduce((a, r) => (+r.amount > +(a ? a.amount : 0) ? r : a), null);
    over.push({ c, used, ref, gap, budget, list, big });
  }
  over.sort((a, b) => b.gap - a.gap);
  for (const o of over.slice(0, 2)) {
    const than = o.budget ? `התקציב (${fmt(o.ref)})` : `הממוצע (${fmt(o.ref)})`;
    const one = o.list.length > 0 && +o.big.amount >= o.used * 0.6;
    const what = FIXED.includes(o.c.group) ? 'זו הוצאה קבועה. כדאי לבדוק למה היא גדלה, ואם צריך לעדכן את התקציב.'
      : one ? `רוב הסכום הוא קנייה אחת: ${String(o.big.desc || 'בלי שם').slice(0, 30)}, ${fmt(+o.big.amount)}. אם היא חד-פעמית, מספיק לא להוסיף עוד החודש.`
      : `היו ${o.list.length} קניות. כדאי לעצור כאן עד סוף החודש.`;
    const usual = FIXED.includes(o.c.group) ? 0 : d.prev.reduce((a, p) => a + (p.exp[o.c.id] || 0), 0) / d.prev.length * left / d.dT;
    tips.push({ k: 'over', items: usual >= 20 ? [{ id: o.c.id, name: o.c.name, used: o.used, usual }] : [], id: o.c.id, title: `${o.c.name}: ${fmt(o.gap)} יותר`, text: `יצאו ${fmt(o.used)}, מעל ${than}. ${what}` });
  }
  // 3. איפה הכי קל לחסוך: דברים שיכולים לחכות, ושבדרך כלל יוצא עליהם הרבה
  if (f.end < goal) {
    const soft = d.cats.filter((c) => /אוכל בחוץ|פנאי|רכישות קטנות|ביגוד|מאפי|בילוי|מסעד|מתנות/.test(c.name) && !over.slice(0, 2).some((o) => o.c.id === c.id))
      .map((c) => ({ c, more: d.prev.reduce((a, p) => a + (p.exp[c.id] || 0), 0) / d.prev.length - (d.now.exp[c.id] || 0) }))
      .filter((x) => x.more >= 100).sort((a, b) => b.more - a.more).slice(0, 3);
    if (soft.length) tips.push({ k: 'save', items: soft.map((x) => ({ id: x.c.id, name: x.c.name, used: d.now.exp[x.c.id] || 0, usual: x.more })), title: `אפשר לחסוך עד ${fmt(soft.reduce((a, x) => a + x.more, 0))}`, text: `אם דוחים לחודש הבא: ${soft.map((x) => `${x.c.name} (${fmt(x.more)})`).join(', ')}. זה מה שבדרך כלל עוד יוצא עליהם.` });
  }
  // 4. כסף שלא ידוע לאן הלך
  const un = d.tx.filter((r) => !r.category), unSum = un.reduce((a, r) => a + (+r.amount || 0), 0);
  if (un.length && unSum >= 200) tips.push({ k: 'sort', title: un.length === 1 ? 'תנועה אחת בלי קטגוריה' : `${un.length} תנועות בלי קטגוריה`, text: `יצאו בהן ${fmt(unSum)}. כשממיינים אותן רואים לאן הכסף הולך, והעצות כאן מדויקות יותר.` });
  return tips;
  }
  LazyApp.advice = h => {
    const f = LazyApp.forecast(h), cur = P.now(), prev = [1, 2, 3].map(n => P.shift(cur, -n));
    const { out } = sums(h, [cur, ...prev]);
    const tx = (h.rows.tx || []).filter(r => LazyApp.counted(r) && r.kind !== 'הכנסה' && P.txKey(r) === cur);
    return adviceTips({ f, goal: num(h.settings.save_goal), dE: f.dE, dT: f.dT, now: out[cur], prev: prev.map(k => out[k]), tx, cats: (h.rows.categories || []).filter(c => EXP.includes(c.group)) }, fmt);
  };
  LazyApp.adviceBox = h => {
    const f = LazyApp.forecast(h);
    if (!f.hasHistory || f.dE < 3 || f.dT - f.dE < 2) return '';
    const tips = LazyApp.advice(h).filter(t => t.k !== 'sort'); // המיון כבר מופיע ב"דורש טיפול"
    // העצה היומית מחושבת לפי התקציב. אם בבנק אין מספיק עד ההכנסה הבאה, אומרים את זה
    const nd = LazyApp.nextDays(h), dt = tips.find(t => t.k === 'day');
    if (nd && nd.nextInc && dt) { const n = nd.days.findIndex(x => x.at === nd.nextInc.at) + 1; if (nd.start / n < 50) dt.text = `זה לפי התקציב. בפועל יש בבנק ${nd.start < 0 ? 'מינוס ' : ''}${fmt(nd.start)}, וההכנסה הבאה צפויה רק ב-${+nd.nextInc.at.slice(8)}/${+nd.nextInc.at.slice(5, 7)}. עד אז כדאי לדחות כל קנייה שיכולה לחכות.`; }
    if (!tips.length) return '';
    const ic = { day: 'calendar', over: 'alert', save: 'coins', sort: 'list' };
    const href = t => t.k === 'over' ? `#/t/categories/${h.esc(t.id)}` : t.k === 'sort' ? '#/x/sort' : t.k === 'save' ? '#/x/budget' : '';
    const li = t => { const u = href(t), tag = u ? 'a' : 'div'; return `<li><${tag}${u ? ` href="${u}"` : ''} class="adv__t adv__t--${t.k}"><i>${h.icon(ic[t.k])}</i><span><b>${h.esc(t.title)}</b><small>${h.esc(t.text)}</small></span></${tag}></li>`; };
    const rest = tips.slice(2);
    return `<section class="card adv"><h3>מה כדאי לעשות עכשיו</h3><ul>${tips.slice(0, 2).map(li).join('')}</ul>
      ${rest.length ? `<details class="adv__more" data-box="adv"${LazyApp.boxOpen('adv') ? ' open' : ''}><summary>${rest.length === 1 ? 'עוד עצה אחת' : `עוד ${rest.length} עצות`}</summary><ul>${rest.map(li).join('')}</ul></details>` : ''}
      <a class="adv__all" href="#/x/budget-plan">לעדכן את התקציב לפי מה שיוצא באמת</a></section>`;
  };

  LazyApp.forecastBox = h => {
    const f = LazyApp.forecast(h);
    if (!f.hasHistory || f.dE < 3 || f.dT - f.dE < 2) return '';
    const neg = f.end < 0;
    const li = (t, v, sign) => `<li><span>${t}</span><b class="ltr">${sign}${fmt(v)}</b></li>`;
    return `<div class="fc-box">
      <ul class="fc-box__list">
        ${li('נכנס עד עכשיו', f.income, '')}
        ${f.incMiss.map(x => li(`עוד צפוי להיכנס: ${h.esc(x.name)}`, x.amount, '+')).join('')}
        ${li('יצא עד עכשיו', f.spent, '−')}
        ${f.fixMiss.map(x => li(`עוד צפוי לרדת: ${h.esc(x.name)}`, x.amount, '−')).join('')}
        ${li(`קניות ושוטף עד סוף החודש (${f.dT - f.dE} ימים)`, f.remVar, '−')}
      </ul>
      <p class="muted">קניות ושוטף מחושבים לפי מה שיצא באמת באותם ימים ב-3 החודשים הקודמים, בלי קניות גדולות של 800 ₪ ומעלה. זה צפי, לא מספר מדויק.</p></div>`;
  };

  // מסך "תקציב בלחיצה אחת": ממוצע של 3 החודשים הקודמים לכל קטגוריה, מעוגל למעלה ל-50
  LazyApp.view('budget-plan', (params, h) => {
    const cur = P.now(), prev = [1, 2, 3].map(n => P.shift(cur, -n));
    const { out } = sums(h, prev);
    const cats = (h.rows.categories || []).filter(c => EXP.includes(c.group));
    const rows = cats.map(c => {
      const avg = prev.reduce((a, k) => a + (out[k].exp[c.id] || 0), 0) / prev.length;
      const sug = avg > 0 ? Math.ceil(avg / 50) * 50 : 0;
      const have = num(c.target) || num(c.now);
      return { c, avg, sug, have };
    }).filter(x => x.sug || x.have).sort((a, b) => EXP.indexOf(a.c.group) - EXP.indexOf(b.c.group) || b.sug - a.sug);
    const unsorted = prev.reduce((a, k) => a + out[k].E, 0) / prev.length - rows.reduce((a, x) => a + x.avg, 0);
    const total = rows.reduce((a, x) => a + (x.have || x.sug), 0);
    let lastG = '';
    return `${h.top('תקציב בלחיצה אחת', 'לפי הממוצע של 3 החודשים האחרונים', '#/')}
      <form class="card bp" data-bp>
        <p class="bp__lead">חישבתי לכל קטגוריה כמה יצא בממוצע ב-3 החודשים האחרונים, ועיגלתי למעלה. אפשר לשנות כל סכום לפני השמירה.</p>
        <div class="bp__total"><span>סך הכל תקציב לחודש</span><b class="ltr" data-bp-total>${fmt(total)}</b></div>
        ${rows.map(x => { const head = x.c.group !== lastG ? `<h3 class="bp__g">${h.esc(x.c.group)}</h3>` : ''; lastG = x.c.group; return `${head}<label class="bp__row"><span><b>${h.esc(x.c.name)}</b><small>ממוצע: ${fmt(x.avg)}${x.have ? ` · היום: ${fmt(x.have)}` : ''}</small></span><span class="bp__in"><input type="number" inputmode="numeric" min="0" step="50" dir="ltr" name="${h.esc(x.c.id)}" value="${x.have || x.sug}" aria-label="תקציב ל${h.esc(x.c.name)}"><span>₪</span></span></label>`; }).join('')}
        ${unsorted > 100 ? `<p class="bp__note">${h.icon('alert')}<span>עוד בערך ${fmt(unsorted)} בחודש יצאו על תנועות בלי קטגוריה, ולכן הם לא בתקציב. <a href="#/x/sort">למיין אותן</a></span></p>` : ''}
        <button class="btn btn--primary bp__save" type="submit">${h.icon('check')}לשמור את התקציב</button>
      </form>`;
  });
  document.addEventListener('input', e => {
    const f = e.target.closest('[data-bp]');
    if (!f) return;
    const t = [...f.querySelectorAll('input[type=number]')].reduce((a, i) => a + num(i.value), 0);
    f.querySelector('[data-bp-total]').textContent = fmt(t);
  });
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-bp]');
    if (!f) return;
    e.preventDefault();
    const h = LazyApp.helpers;
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const cats = h.rows.categories || [];
      const todo = [...f.querySelectorAll('input[type=number]')].map(i => ({ c: cats.find(c => c.id === i.name), v: Math.max(0, Math.round(num(i.value))) }))
        .filter(x => x.c && x.v !== (num(x.c.target) || num(x.c.now)));
      for (const x of todo) await h.save('categories', { ...x.c, target: x.v });
      h.toast(todo.length ? 'התקציב נשמר' : 'לא היה מה לשנות');
      location.hash = '#/';
    } catch (err) { btn.disabled = false; h.toast('השמירה נכשלה'); }
  });
})();

// ---------- יעד חיסכון, בדיקת העצות, ותשלומים קבועים ----------
(function () {
  'use strict';
  const P = LazyApp.period;
  const num = v => +v || 0;
  const fmt = n => '\u2066₪ ' + Math.round(Math.abs(n)).toLocaleString('en-US') + '\u2069';
  const net = (h, k) => { let n = 0, any = false; for (const r of h.rows.tx || []) if (LazyApp.counted(r) && P.txKey(r) === k) { any = true; n += (r.kind === 'הכנסה' ? 1 : -1) * num(r.amount); } return any ? n : null; };

  // ---- יעד חיסכון ----
  LazyApp.goalBox = h => {
    const goal = num(h.settings.save_goal), cur = P.now();
    const input = `<label class="goal__in"><span>${goal ? 'היעד שלנו לחודש' : 'כמה תרצו שיישאר בסוף כל חודש?'}</span><span><input type="number" inputmode="numeric" min="0" step="50" dir="ltr" data-goal value="${goal || ''}" placeholder="500"><span>₪</span></span></label>`;
    if (!goal) return `<section class="card goal"><h3>יעד חיסכון חודשי</h3>${input}</section>`;
    const f = LazyApp.forecast(h), end = f.hasHistory ? f.end : f.income - f.spent;
    const from = h.settings.save_goal_from || cur, done = [];
    for (let k = from; k < cur; k = P.shift(k, 1)) { const n = net(h, k); if (n !== null) done.push({ k, n }); }
    const total = done.reduce((a, x) => a + x.n, 0), pc = Math.max(0, Math.min(100, Math.round(end / goal * 100)));
    const msg = end >= goal ? 'בקצב הזה תגיעו ליעד' : end > 0 ? `בקצב הזה יחסרו ${fmt(goal - end)} ליעד` : `בקצב הזה החודש ייגמר במינוס של ${fmt(end)}`;
    return `<section class="card goal"><h3>יעד חיסכון חודשי</h3>
      <div class="goal__row"><span>צפוי להישאר החודש</span><b class="ltr">${end < 0 ? '−' : ''}${fmt(end)}</b></div>
      <div class="goal__bar" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100" aria-label="התקדמות ליעד"><i class="${end >= goal ? 'ok' : ''}" style="width:${pc}%"></i></div>
      <p>${msg}</p>
      ${done.length ? `<div class="goal__row"><span>${total >= 0 ? 'חסכתם' : 'חסרו'} מאז שהגדרתם יעד</span><b class="ltr">${total < 0 ? '−' : ''}${fmt(total)}</b></div><ul>${done.slice(-6).reverse().map(x => `<li><span>${h.esc(P.label(x.k))}${x.n >= goal ? ' · הגעתם ליעד' : ''}</span><b class="ltr">${x.n < 0 ? '−' : ''}${fmt(x.n)}</b></li>`).join('')}</ul>` : '<p class="muted">כשהחודש ייגמר, נתחיל לספור כאן כמה חסכתם.</p>'}
      ${input}</section>`;
  };

  // ---- האם העצות עזרו ---- (אותו חישוב בשרת: summary.ts, adviceCheck)
  LazyApp.checkBox = (h, key) => {
    const log = (h.settings.advice_log || {})[key];
    if (!log || !(log.items || []).length) return '';
    const exp = {};
    for (const r of h.rows.tx || []) if (r.kind !== 'הכנסה' && r.category && LazyApp.counted(r) && P.txKey(r) === key) exp[r.category] = (exp[r.category] || 0) + num(r.amount);
    const live = key === P.now();
    const days = Math.round((new Date(new Date().toDateString()) - new Date(log.date + 'T00:00:00')) / 864e5);
    const when = log.date.slice(5).split('-').reverse().map(Number).join('/');
    if (live && days < 3) return `<section class="card fin-card chk"><h3>האם העצות עוזרות?</h3><p>העצות נשמרו ב-${when}. בעוד כמה ימים יופיע כאן כמה הן חסכו.</p></section>`;
    const part = live ? Math.min(1, days / Math.max(1, log.dT - log.dE)) : 1;
    const rows = log.items.map(x => { const after = Math.max(0, (exp[x.id] || 0) - x.used); return { name: x.name, after, usual: x.usual * part, saved: x.usual * part - after }; });
    const total = rows.reduce((a, x) => a + x.saved, 0);
    return `<section class="card fin-card chk"><h3>${live ? 'האם העצות עוזרות?' : 'האם העצות עזרו?'}</h3>
      <p class="chk__sum ${total >= 0 ? 'plus' : 'over'}">${live ? 'עד עכשיו ' : ''}יצאו ${fmt(total)} ${total >= 0 ? 'פחות' : 'יותר'} מהרגיל</p>
      <ul>${rows.map(x => `<li><span><b>${h.esc(x.name)}</b><small>יצאו עוד ${fmt(x.after)}, במקום ${fmt(x.usual)} בדרך כלל</small></span><b class="ltr ${x.saved >= 0 ? 'plus' : 'over'}">${x.saved >= 0 ? '+' : '−'}${fmt(x.saved)}</b></li>`).join('')}</ul>
      <p class="muted">נספר מה-${when}, היום שבו ניתנו העצות, לעומת 3 החודשים שלפני.</p></section>`;
  };

  // ---- תשלומים קבועים ---- אותו בית עסק באותה קטגוריה, לפחות 3 מ-6 החודשים האחרונים, עד פעמיים בחודש, ושעדיין פעיל
  LazyApp.subs = h => {
    const cur = P.now(), keys = [0, 1, 2, 3, 4, 5].map(n => P.shift(cur, -n));
    const cats = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c])), g = {};
    for (const r of h.rows.tx || []) {
      const c = cats[r.category], k = P.txKey(r);
      if (!c || r.kind === 'הכנסה' || !['הוצאות קבועות', 'הוצאות משתנות', 'מעשרות וצדקה'].includes(c.group) || !LazyApp.counted(r) || !keys.includes(k)) continue;
      const name = String(r.desc || '').replace(/\(?תאריך ערך[\s\S]*$/, '').replace(/[\d\/.,\-]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!name) continue;
      const x = g[name + '|' + c.id] || (g[name + '|' + c.id] = { key: name + '|' + c.id, name, c, by: {}, cnt: {}, n: 0, last: r });
      x.by[k] = (x.by[k] || 0) + num(r.amount); x.cnt[k] = (x.cnt[k] || 0) + 1; x.n++;
      if (String(r.date) > String(x.last.date)) x.last = r;
    }
    return Object.values(g).map(x => {
      const act = keys.filter(k => x.by[k]), past = act.filter(k => k !== cur);
      if (act.length < 3 || x.n / act.length > 2.2 || !(x.by[cur] || x.by[keys[1]])) return null;
      const recent = past.slice(0, 3), month = recent.reduce((a, k) => a + x.by[k], 0) / recent.length;
      if (month < 5) return null;
      const pay = /(\d+)\s*מתוך\s*(\d+)/.exec(String(x.last.notes || '')), left = pay ? Math.max(0, pay[2] - pay[1]) : null;
      const now = x.by[cur] || x.by[keys[1]], before = act.slice(1, 4), was = x.by[before[0]], top = Math.max(...before.map(k => x.by[k])); // אותו כלל כמו במייל: priceRises ב-summary.ts
      return { ...x, month, year: left === null ? month * 12 : num(x.last.amount) * Math.min(12, left), left, up: left === null && now >= top * 1.05 && now - top >= 3 && x.cnt[act[0]] <= Math.max(...before.map(k => x.cnt[k])) ? { was, now } : null };
    }).filter(Boolean).sort((a, b) => b.year - a.year);
  };
  LazyApp.view('subs', (params, h) => {
    const marks = h.settings.sub_marks || {}, all = LazyApp.subs(h), list = all.filter(x => marks[x.key] !== 'hide'), hidden = all.length - list.length;
    const sum = (l, f) => l.reduce((a, x) => a + x[f], 0), cut = list.filter(x => marks[x.key] === 'cancel');
    const GR = [['הוצאות קבועות', 'קבועות'], ['הוצאות משתנות', 'חשבונות ותקשורת'], ['מעשרות וצדקה', 'צדקה ותרומות']];
    const MUST = /שכר דירה|משכנתא|מעונות|מטפלת|קופת חולים|חשמל|מים|ארנונה|גז/; // לא מציעים לבטל
    const row = x => `<li class="sub ${marks[x.key] === 'cancel' ? 'on' : ''}"><div class="sub__top"><span><b>${h.esc(/^העברה/.test(x.name) ? x.c.name : x.name)}</b><small>${h.esc(/^העברה/.test(x.name) ? x.name : x.c.name)} · ${fmt(x.month)} לחודש${x.left !== null ? (x.left === 1 ? ' · נשאר תשלום אחד' : x.left === 0 ? ' · התשלומים הסתיימו' : ` · נשארו ${x.left} תשלומים`) : ''}</small></span><span class="sub__yr"><b class="ltr">${fmt(x.year)}</b><small>${x.left === null ? 'לשנה' : 'נשאר לשלם'}</small></span></div>
      ${x.up ? `<p class="sub__up">${h.icon('alert')}<span>עלה לאחרונה מ-${fmt(x.up.was)} ל-${fmt(x.up.now)} לחודש. כדאי לבדוק למה.</span></p>` : ''}
      <div class="sub__act">${MUST.test(x.c.name) ? '' : `<button type="button" class="chip-btn" aria-pressed="${marks[x.key] === 'cancel'}" data-sub="cancel" data-key="${h.esc(x.key)}">${marks[x.key] === 'cancel' ? 'מסומן לבדיקה' : 'לבדוק אם לבטל'}</button>`}<button type="button" class="chip-btn" data-sub="hide" data-key="${h.esc(x.key)}">זה לא קבוע</button></div></li>`;
    return `${h.top('תשלומים קבועים', 'מה שיורד כמעט כל חודש', '#/')}
      <section class="fin-hero"><small>התשלומים הקבועים לשנה</small><b><span class="ltr">${fmt(sum(list, 'year'))}</span></b><p>בערך ${fmt(sum(list, 'month'))} לחודש · ${list.length} תשלומים</p></section>
      ${cut.length ? `<section class="card sub-cut"><b>אם תבטלו את מה שסימנתם, תחסכו ${fmt(sum(cut, 'year'))} בשנה</b><small>הסימון הוא רק תזכורת. את הביטול עושים מול החברה עצמה.</small></section>` : ''}
      ${list.length ? GR.map(([g, t]) => { const l = list.filter(x => x.c.group === g); return l.length ? `<section class="card fin-card"><h3>${t}</h3><ul class="subs">${l.map(row).join('')}</ul></section>` : ''; }).join('') : '<section class="card fin-card"><p>עוד אין מספיק חודשים כדי לזהות תשלומים קבועים.</p></section>'}
      ${hidden ? `<button type="button" class="btn btn--ghost" data-sub="show">להחזיר ${hidden === 1 ? 'תשלום אחד שהוסתר' : hidden + ' תשלומים שהוסתרו'}</button>` : ''}
      <p class="sum-note">מופיע כאן מה שירד לפחות ב-3 מ-6 החודשים האחרונים. הסכום לשנה הוא הערכה, לפי החודשים האחרונים. תשלום בלי קטגוריה לא נכלל.</p>`;
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-sub]');
    if (!b) return;
    const h = LazyApp.helpers, m = { ...(h.settings.sub_marks || {}) }, k = b.dataset.key, v = b.dataset.sub;
    if (v === 'show') { for (const x of Object.keys(m)) if (m[x] === 'hide') delete m[x]; }
    else if (m[k] === v) delete m[k]; else m[k] = v;
    b.disabled = true;
    try { await LazyApp.saveSettings({ sub_marks: m }); const y = window.scrollY; h.render(); requestAnimationFrame(() => window.scrollTo(0, y)); }
    catch (err) { b.disabled = false; h.toast('השמירה נכשלה'); }
  });
  document.addEventListener('change', async e => {
    const el = e.target.closest('[data-goal]');
    if (!el) return;
    const h = LazyApp.helpers, v = Math.max(0, Math.round(num(el.value)));
    try { await LazyApp.saveSettings({ save_goal: v, save_goal_from: v ? (h.settings.save_goal_from || P.now()) : '' }); h.toast(v ? 'היעד נשמר' : 'היעד בוטל'); h.render(); }
    catch (err) { h.toast('השמירה נכשלה'); }
  });
})();

// ---------- הימים הקרובים: כמה צפוי להיות בבנק בכל יום ----------
(function () {
  'use strict';
  const FIX = ['הוצאות קבועות', 'מעשרות וצדקה'];
  const num = v => +v || 0, D = s => new Date(String(s).slice(0, 10) + 'T12:00:00'), iso = d => d.toLocaleDateString('sv-SE');
  const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; }, gap = (a, b) => Math.round((b - a) / 864e5);
  const med = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const name = s => String(s || '').replace(/[\d\-\/.]+/g, ' ').replace(/\s+/g, ' ').trim();
  // o: today, balance (לבדיקה על העבר), days
  LazyApp.nextDays = (h, o = {}) => {
    const b = h.settings.bank_balance, bal = o.balance != null ? o.balance : b && typeof b.amount === 'number' ? b.amount : null;
    if (bal === null) return null;
    const today = D(o.today || iso(new Date())), N = o.days || 28, P = LazyApp.period, tISO = iso(today);
    const cats = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c])), debit = h.settings.debit_cards || [];
    const credit = r => { const n = LazyApp.cardOf(r); return r.source === 'כרטיס אשראי' && !!n && !debit.includes(n); };
    const past = (h.rows.tx || []).filter(r => LazyApp.counted(r) && r.date && r.date.slice(0, 10) <= tISO);
    if (!past.some(r => gap(D(r.date), today) >= 60)) return null; // פחות מחודשיים: אין על מה להתבסס
    const isFix = r => r.kind === 'הכנסה' ? !!r.category : FIX.includes((cats[r.category] || {}).group);
    // מה שחוזר: אותו שם ואותה קטגוריה, לפחות בשניים משלושת החודשים האחרונים
    const g = {};
    for (const r of past) if (isFix(r) && gap(D(r.date), today) <= 100) (g[r.kind + '|' + r.category + '|' + name(r.desc)] ||= []).push(r);
    const ev = [], end = add(today, N);
    for (const l of Object.values(g)) {
      const m = {};
      for (const r of l) { const k = r.date.slice(0, 7); (m[k] ||= { s: 0, top: r }).s += num(r.amount); if (num(r.amount) > num(m[k].top.amount)) m[k].top = r; }
      const ms = Object.keys(m).sort().slice(-3), last = l.reduce((a, r) => r.date > a.date ? r : a);
      if (ms.length < 2 || gap(D(last.date), today) > 45) continue;
      const day = Math.round(med(ms.map(k => D(m[k].top.date).getDate()))), amount = med(ms.map(k => m[k].s));
      for (let i = -1; i < 3; i++) {
        const f = new Date(today.getFullYear(), today.getMonth() + i, 1, 12), dim = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
        let at = new Date(f.getFullYear(), f.getMonth(), Math.min(day, dim), 12);
        if (l.some(r => Math.abs(gap(D(r.date), at)) <= 12)) continue; // כבר היה
        if (at <= today) { if (gap(at, today) > 5) continue; at = add(today, 1); } // מאחר בכמה ימים
        if (at <= end) ev.push({ at: iso(at), inc: last.kind === 'הכנסה', amount, name: (cats[last.category] || {}).name || last.desc, card: credit(last) });
      }
    }
    // קניות ושוטף: לפי אותם ימים בחודש ב-3 החודשים הקודמים, קניות קטנות מ-800 ₪
    const cur = P.key(tISO), r0 = P.range(cur), pos = Math.round((new Date(today.toDateString()) - r0.from) / 864e5), left = Math.round((r0.to - r0.from) / 864e5) - pos;
    const soft = past.filter(r => r.kind !== 'הכנסה' && !isFix(r) && num(r.amount) < 800), prev = [1, 2, 3].map(n => P.range(P.shift(cur, -n))).filter(r => past.some(t => D(t.date) < add(r.from, 3)));
    const seg = (a, z) => { const o = { bank: 0, card: 0 }; if (z <= a || !prev.length) return o; for (const p of prev) for (const r of soft) { const k = gap(new Date(p.from.getTime() + 432e5), D(r.date)); if (k >= a && k < z) o[credit(r) ? 'card' : 'bank'] += num(r.amount); } o.bank /= prev.length * (z - a); o.card /= prev.length * (z - a); return o; };
    const A = seg(pos + 1, pos + 1 + left), B = seg(0, Math.max(1, N - left));
    // משיכות מזומן וקניות של 800 ₪ ומעלה: אין להן יום קבוע, אז הסכום החודשי הרגיל (האמצעי) מתחלק על כל הימים
    const bigs = prev.map(p => past.filter(r => r.kind !== 'הכנסה' && !isFix(r) && num(r.amount) >= 800 && D(r.date) >= p.from && D(r.date) < add(p.to, 1)).reduce((a, r) => a + num(r.amount), 0));
    const big = o.noBig || !bigs.length ? 0 : med(bigs) / 30;
    // חיובי האשראי שכבר ידועים, ומה שעוד צפוי להצטבר עד החיוב
    const up = o.upcoming || Object.values(h.settings.card_upcoming || {}).filter(x => x && x.sum > 0.5).map(x => ({ at: iso(new Date(x.date)), sum: x.sum })).filter(x => x.at > tISO);
    const chargeDay = up.length ? D(up[0].at).getDate() : 0;
    const out = []; let v = bal, pend = 0, firm = bal, pendFix = 0;
    for (let i = 1; i <= N; i++) {
      const d = add(today, i), k = iso(d), s = i <= left ? A : B, day = { at: k, ev: [], soft: s.bank + big };
      const toCard = s.card + ev.filter(e => e.at === k && e.card).reduce((a, e) => a + e.amount, 0);
      if (chargeDay) pendFix += toCard - s.card;
      if (chargeDay) pend += toCard; else day.soft += toCard;
      for (const e of ev) if (e.at === k && !e.card) { day.ev.push(e); v += e.inc ? e.amount : -e.amount; }
      if (chargeDay === d.getDate()) { const known = up.filter(u => u.at === k).reduce((a, u) => a + u.sum, 0), sum = known + pend; pend = 0; if (sum > 0.5) { day.ev.push({ at: k, inc: false, amount: sum, name: 'חיוב האשראי', known }); v -= sum; } }
      v -= day.soft; day.v = v; for (const e of day.ev) firm += e.inc ? e.amount : -(e.known != null ? e.known + pendFix : e.amount); if (chargeDay === d.getDate()) pendFix = 0; day.firm = firm; out.push(day);
    }
    // השפל: לפני יום ההכנסה הגדול הבא. אחריו מתחיל חודש חדש, והצפי כבר פחות מדויק
    const inc = x => x.ev.reduce((a, e) => a + (e.inc ? e.amount : 0), 0), top = out.reduce((a, x) => inc(x) > inc(a) ? x : a), pi = inc(top) ? out.indexOf(top) : N;
    const low = out.slice(0, Math.max(1, pi)).reduce((a, x) => x.v < a.v ? x : a), nextInc = out.find(x => inc(x) > 100);
    return { start: bal, today: tISO, days: out, low, nextInc: nextInc ? { at: nextInc.at, sum: inc(nextInc) } : null };
  };
  // הכרטיס בבית: מתי ההכנסה הבאה, ואיך היתרה צפויה לזוז
  const dm = s => { const [, m, d] = s.split('-'); return +d + '/' + +m; };
  LazyApp.daysCard = h => {
    const x = LazyApp.nextDays(h);
    if (!x) return '';
    const M = v => (v < 0 ? '−' : '') + (h.money(Math.abs(Math.round(v))) || h.money(0)), about = v => M(Math.round(v / 100) * 100);
    const pts = [{ at: x.today, v: x.start, firm: x.start, ev: [] }, ...x.days], n = pts.length - 1;
    const W = 340, H = 200, L = 14, R = 50, T = 14, B = 26, lo = Math.min(0, ...pts.map(p => Math.min(p.v, p.firm))), hi = Math.max(500, ...pts.map(p => Math.max(p.v, p.firm))), pad = (hi - lo) * 0.06;
    const X = i => W - R - i / n * (W - R - L), Y = v => T + (hi + pad - v) / (hi - lo + 2 * pad) * (H - T - B);
    // מדרגות: היתרה משתנה ביום מסוים, לא בהדרגה
    const path = f => pts.map((p, i) => i ? `H${X(i).toFixed(1)}V${Y(p[f]).toFixed(1)}` : `M${X(0).toFixed(1)},${Y(p[f]).toFixed(1)}`).join('');
    const step = [500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find(s => (hi - lo) / s <= 4.5) || 100000, ticks = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
    const li = x.days.indexOf(x.low) + 1, k = v => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US');
    const xs = [0, 7, 14, 21, 28].filter(i => i <= n);
    const svg = `<svg class="ch-svg dc__svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="היתרה הצפויה בבנק ב-${n} הימים הקרובים. הכי נמוך ב-${dm(x.low.at)}">
      ${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" class="${t ? 'ch-grid' : 'dc__zero'}"/><text x="${W - R + 6}" y="${Y(t) + 4}" class="ch-tick" text-anchor="start" direction="ltr">${k(t)}</text>`).join('')}
      <path d="${path('firm')}" class="dc__firm"/><path d="${path('v')}" class="dc__line"/>
      <circle cx="${X(li)}" cy="${Y(x.low.v)}" r="5" class="dc__low${x.low.v < 0 ? ' neg' : ''}"/>
      ${xs.map((i, j) => `<text x="${X(i)}" y="${H - 7}" class="ch-tick" text-anchor="middle">${i ? dm(pts[i].at) : 'היום'}</text>`).join('')}
      ${pts.map((p, i) => `<rect x="${(X(i) - (W - R - L) / n / 2).toFixed(1)}" y="${T}" width="${((W - R - L) / n).toFixed(1)}" height="${H - T - B}" fill="transparent"><title>${dm(p.at)}: בערך ${about(p.v)}${p.ev.map(e => `, ${h.esc(e.name)} ${e.inc ? '+' : '−'}${h.money(Math.round(e.amount))}`).join('')}</title></rect>`).join('')}
    </svg>`;
    const evs = x.days.flatMap(d => d.ev.map(e => ({ ...e, sum: e.known != null ? e.known : e.amount, at: d.at }))).filter(e => e.sum >= 100 || e.known), rowOf = e => `<li><time>${dm(e.at)}</time><span>${h.esc(e.name)}</span><b class="ltr${e.inc ? ' plus' : ''}">${e.inc ? '+' : '−'}${h.money(Math.round(e.sum))}</b></li>`;
    const neg = x.low.v < -50;
    return `<section class="card dc"><h3>הימים הקרובים</h3>
      ${x.nextInc ? `<p class="dc__next">ההכנסה הבאה: <b>${dm(x.nextInc.at)}, בערך ${M(x.nextInc.sum)}</b><br>עד אז יש בבנק <b class="${x.start < 0 ? 'neg' : ''}">${M(x.start)}</b></p>` : ''}
      ${svg}
      <ul class="ch-key"><li><i class="dc__k1"></i>אם מוציאים כרגיל</li><li><i class="dc__k2"></i>רק הקבועים</li></ul>
      <p class="dc__low-t${neg ? ' neg' : ''}">${h.icon(neg ? 'alert' : 'check')}<span>${neg ? `אם מוציאים כרגיל, ב-${dm(x.low.at)} צפוי מינוס של בערך <b>${about(-x.low.v)}</b>` : `הנקודה הכי נמוכה: ${dm(x.low.at)}, בערך <b>${about(x.low.v)}</b>`}</span></p>
      ${evs.length ? `<details class="dc__more" data-box="dc"${LazyApp.boxOpen('dc') ? ' open' : ''}><summary>מה צפוי להיכנס ולרדת</summary><ul class="dc__ev">${evs.map(rowOf).join('')}</ul>
      <p class="muted">לפי הימים והסכומים של החודשים האחרונים. "כרגיל" כולל קניות, מזומן וקניות גדולות לפי הממוצע. זה צפי, לא מספר מדויק.</p></details>` : ''}
    </section>`;
  };

  // החודש בשלוש שורות
  LazyApp.month3 = (h, key, link) => {
    const P = LazyApp.period, M = v => h.money(Math.abs(Math.round(v))) || h.money(0), cats = Object.fromEntries((h.rows.categories || []).map(c => [c.id, c]));
    const data = k => { const o = { i: 0, e: 0, by: {} }; for (const r of h.rows.tx || []) { if (!LazyApp.counted(r) || P.txKey(r) !== k) continue; const a = num(r.amount); if (r.kind === 'הכנסה') o.i += a; else { o.e += a; if (r.category) o.by[r.category] = (o.by[r.category] || 0) + a; } } return o; };
    const a = data(key), was = [1, 2, 3].map(n => data(P.shift(key, -n))).filter(x => x.e > 0);
    if (!a.i && !a.e) return '';
    const net = a.i - a.e, soft = Object.keys(a.by).filter(id => cats[id] && !FIX.includes(cats[id].group));
    const usual = id => was.length ? was.reduce((s, x) => s + (x.by[id] || 0), 0) / was.length : 0;
    const d = soft.map(id => ({ id, v: a.by[id], d: a.by[id] - usual(id) })), up = d.filter(x => x.d >= 100).sort((x, y) => y.d - x.d)[0];
    const down = [...new Set(was.flatMap(x => Object.keys(x.by)))].filter(id => cats[id] && !FIX.includes(cats[id].group)).map(id => ({ id, d: usual(id) - (a.by[id] || 0) })).filter(x => x.d >= 100).sort((x, y) => y.d - x.d)[0];
    const big = soft.sort((x, y) => a.by[y] - a.by[x])[0], nm = id => h.esc(cats[id].name);
    const li = (ic, cls, t, s) => `<li class="${cls}"><i>${h.icon(ic)}</i><span><b>${t}</b><small>${s}</small></span></li>`;
    const pv = was.length ? data(P.shift(key, -1)) : null, dv = pv && pv.e ? a.e - pv.e : null;
    const rows = [!link && dv !== null ? li(dv <= 0 ? 'check' : 'alert', dv <= 0 ? 'ok' : 'bad', Math.abs(dv) < 50 ? 'הוצאתם כמו בחודש הקודם' : `הוצאתם ${M(dv)} ${dv < 0 ? 'פחות' : 'יותר'} מבחודש הקודם`, `${M(a.e)} לעומת ${M(pv.e)}`) : li(net >= 0 ? 'check' : 'alert', net >= 0 ? 'ok' : 'bad', net >= 0 ? `נשארו ${M(net)}` : `יצאו ${M(net)} יותר ממה שנכנס`, `נכנס ${M(a.i)}, יצא ${M(a.e)}`)];
    if (was.length && up) rows.push(li('chart', 'bad', `${nm(up.id)}: ${M(up.d)} יותר מהרגיל`, up.v - up.d < 1 ? `יצאו ${M(up.v)}. בחודשים הקודמים לא יצא על זה כלום` : `יצאו ${M(up.v)}, בדרך כלל ${M(up.v - up.d)}`));
    else if (big) rows.push(li('chart', '', `הכי הרבה: ${nm(big)}`, `יצאו ${M(a.by[big])}`));
    if (was.length && down) rows.push(li('star', 'ok', `${nm(down.id)}: ${M(down.d)} פחות מהרגיל`, a.by[down.id] ? `יצאו ${M(a.by[down.id])}, בדרך כלל ${M(usual(down.id))}` : 'החודש לא יצא על זה כלום'));
    return `<section class="card m3"><h3>${link ? `הסיכום של ${h.esc(P.label(key))}` : 'החודש בשלוש שורות'}</h3><ul>${rows.join('')}</ul>${link ? `<a class="box__all" href="#/x/summary?m=${key}">לסיכום המלא</a>` : ''}</section>`;
  };
})();
