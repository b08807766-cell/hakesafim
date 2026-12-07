// הכספים שלנו: מסך הבית, מסך התקציב החודשי, וסיווג אוטומטי של תנועות.
(function () {
  'use strict';
  const EXP = ['הוצאות קבועות', 'הוצאות משתנות', 'צריכה שוטפת', 'מעשרות וצדקה'];
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const num = v => +v || 0;
  const budgetOf = c => num(c.target) || num(c.now);
  const ym = d => { const x = new Date(d); return isNaN(x) ? '' : `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
  const thisYm = () => ym(new Date());
  const monthLabel = k => { const [y, m] = k.split('-'); return `${MONTHS[+m - 1]} ${y}`; };
  const shiftYm = (k, n) => { const [y, m] = k.split('-').map(Number); return ym(new Date(y, m - 1 + n, 1)); };
  const daysTo = iso => Math.round((new Date(String(iso).slice(0, 10) + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5);
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

  function monthData(h, key) {
    const cats = h.rows.categories || [];
    const tx = (h.rows.tx || []).filter(r => ym(r.date || r.created_at) === key);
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
    return `<div class="bar"><i class="${p > 100 ? 'over' : p >= 80 ? 'warn' : ''}" style="width:${Math.min(100, p)}%"></i></div>`;
  };

  // ---------- מסך הבית ----------
  LazyApp.view('home', (params, h) => {
    const key = thisYm();
    const d = monthData(h, key);
    const now = new Date();
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft = lastDay - now.getDate();
    const left = d.budget - d.spent;
    const hour = now.getHours();
    const hello = hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב';
    const owner = h.settings.owner || BLUEPRINT.owner || '';

    // קטגוריות לפי אחוז ניצול (קודם מה שקרוב לתקרה)
    const rows = d.expCats
      .filter(c => budgetOf(c) > 0 && (['צריכה שוטפת', 'הוצאות משתנות'].includes(c.group) || (d.spentBy[c.id] || 0) > budgetOf(c)))
      .map(c => ({ c, used: d.spentBy[c.id] || 0, b: budgetOf(c) }))
      .sort((a, b) => b.used / b.b - a.used / a.b)
      .slice(0, 6);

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
    const warnHtml = warn.map(({ c, used, b }) => `<a class="alert-line ${used > b ? 'over' : 'warn'}" href="#/t/categories/${h.esc(c.id)}">${h.icon('chart')}<span><b>${h.esc(c.name)}:</b> ${used > b
      ? `חרגתם מהתקציב ב-${h.money(used - b)}`
      : used >= b ? 'הגעתם לתקרת התקציב החודש' : `הגעתם ל-${pct(used, b)}% מהתקציב, נשארו ${h.money(b - used)}`}</span></a>`).join('');

    const net = d.earned - d.spent;
    return `${h.top(h.settings.name || BLUEPRINT.name)}
      <div class="greet"><h1>${h.esc(hello)}${owner ? ', ' + h.esc(owner) : ''}</h1><p>${h.esc(now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div>

      <section class="fin-hero" aria-label="נשאר להוציא החודש">
        <small>${left >= 0 ? 'נשאר להוציא החודש' : 'חרגנו מהתקציב החודש ב'}</small>
        <b><span class="ltr">${h.money(Math.abs(left)) || h.money(0)}</span></b>
        ${bar(d.spent, d.budget)}
        <p>הוצאתם ${h.money(d.spent) || h.money(0)} מתוך ${h.money(d.budget) || h.money(0)} · עוד ${daysLeft} ימים לסוף ${MONTHS[now.getMonth()]}</p>
      </section>

      ${warnHtml}
      ${d.unsorted ? `<a class="alert-line" href="#/t/tx">${h.icon('clock')}${d.unsorted} ${d.unsorted === 1 ? 'תנועה מחכה' : 'תנועות מחכות'} לקטגוריה</a>` : ''}

      <div class="quick">
        <a class="chip-btn" href="#/t/tx/new?kind=${encodeURIComponent('הוצאה')}">${h.icon('plus')}הוצאה</a>
        <a class="chip-btn" href="#/t/tx/new?kind=${encodeURIComponent('הכנסה')}">${h.icon('plus')}הכנסה</a>
        <a class="chip-btn" href="#/t/yearly/new">${h.icon('plus')}הוצאה שנתית</a>
        <a class="chip-btn" href="#/t/debts/new">${h.icon('plus')}חוב</a>
      </div>

      <section class="card fin-card"><h3>הכנסות מול הוצאות החודש</h3>
        <div class="io">
          <div class="in"><small>נכנס</small><b class="ltr">${h.money(d.earned) || h.money(0)}</b></div>
          <div class="out"><small>יצא</small><b class="ltr">${h.money(d.spent) || h.money(0)}</b></div>
          <div class="net ${net < 0 ? 'minus' : 'plus'}"><small>${net < 0 ? 'במינוס החודש' : 'בפלוס החודש'}</small><b class="ltr">${h.money(Math.abs(net)) || h.money(0)}</b></div>
        </div>
        <div class="fin-split"><span>הכנסה צפויה לחודש: ${h.money(d.plannedIncome) || h.money(0)}</span><span>תקציב הוצאות: ${h.money(d.budget) || h.money(0)}</span></div>
      </section>

      <section class="card fin-card"><h3>כמה נשאר בכל קטגוריה <a href="#/x/budget">הכל</a></h3>
        ${rows.length ? rows.map(({ c, used, b }) => `<a class="budget-row" href="#/t/categories/${h.esc(c.id)}">
          <div class="top-line"><b>${h.esc(c.name)}</b><span class="${used > b ? 'over' : ''}">${used > b ? `חריגה של ${h.money(used - b)}` : `נשארו ${h.money(b - used)}`}</span></div>
          ${bar(used, b)}
        </a>`).join('') : `<div class="empty"><b>עוד אין תקציב</b>מגדירים יעד לכל קטגוריה, ופה רואים כמה נשאר.<div class="btn-row"><a class="btn btn--primary" href="#/t/categories">לקטגוריות</a></div></div>`}
      </section>

      <section class="card fin-card"><h3>חגים והוצאות שנתיות שמגיעות <a href="#/t/yearly">הכל</a></h3>
        ${upc.length ? upc.map(y => {
          const dd = daysTo(y.when);
          const months = Math.max(1, Math.ceil(dd / 30));
          const amt = num(y.target) || num(y.expected);
          return `<a class="upc" href="#/t/yearly/${h.esc(y.id)}">
            <span class="when">${dd <= 45 ? `<b>${dd}</b><small>ימים</small>` : `<b>${months}</b><small>חודשים</small>`}</span>
            <span class="main"><b>${h.esc(y.name)}</b><small>${h.esc(y.season || '')}${y.season ? ' · ' : ''}${h.esc(h.relDay(y.when))}</small></span>
            <span class="amt">${amt ? `<b class="ltr">${h.money(amt)}</b><small>${h.money(Math.ceil(amt / months))} בחודש</small>` : '<small>חסר סכום</small>'}</span>
          </a>`;
        }).join('') : `<div class="empty"><b>אין חגים בשנה הקרובה</b>מוסיפים הוצאות שנתיות, ופה רואים כמה לשים בצד כל חודש.</div>`}
      </section>

      <a class="fab" href="#/t/tx/new">${h.icon('plus')}תנועה חדשה</a>`;
  });

  // ---------- תקציב חודשי (כמו "תמונת מצב חודשית" באקסל) ----------
  LazyApp.view('budget', (params, h) => {
    const key = /^\d{4}-\d{2}$/.test(params.get('m') || '') ? params.get('m') : thisYm();
    const d = monthData(h, key);
    const groupTable = (title, cats, actualBy) => {
      if (!cats.length) return '';
      const s = { now: 0, target: 0, act: 0 };
      const body = cats.map(c => {
        const act = actualBy[c.id] || 0;
        s.now += num(c.now); s.target += num(c.target); s.act += act;
        const b = budgetOf(c);
        return `<tr><td><a href="#/t/categories/${h.esc(c.id)}">${h.esc(c.name)}</a></td><td class="n">${h.money(c.now) || '–'}</td><td class="n">${h.money(c.target) || '–'}</td><td class="n" style="${b && act > b ? 'color:var(--c-red);font-weight:800' : ''}">${h.money(act) || '–'}</td></tr>`;
      }).join('');
      return `<section class="card fin-card"><h3>${h.esc(title)}</h3>
        <table class="grp-table"><thead><tr><th>פירוט</th><th class="n">היום</th><th class="n">היעד</th><th class="n">בפועל</th></tr></thead>
        <tbody>${body}<tr class="sum"><td>סה"כ</td><td class="n">${h.money(s.now) || '–'}</td><td class="n">${h.money(s.target) || '–'}</td><td class="n">${h.money(s.act) || '–'}</td></tr></tbody></table></section>`;
    };
    const sumNow = list => list.reduce((a, c) => a + num(c.now), 0);
    const sumTarget = list => list.reduce((a, c) => a + budgetOf(c), 0);
    const incNow = sumNow(d.incCats) + d.yearlyInc / 12, incTarget = sumTarget(d.incCats) + d.yearlyInc / 12;
    const expNow = sumNow(d.expCats) + d.yearlyExp / 12, expTarget = sumTarget(d.expCats) + d.yearlyExp / 12;
    const line = (label, a, b, strong) => `<tr class="${strong ? 'sum' : ''}"><td>${label}</td><td class="n">${h.money(a) || h.money(0)}</td><td class="n">${h.money(b) || h.money(0)}</td></tr>`;
    return `${h.top('תקציב חודשי', monthLabel(key))}
      <div class="month-pick">
        <a class="btn btn--ghost btn--sm" href="#/x/budget?m=${shiftYm(key, -1)}">החודש הקודם</a>
        <b>${monthLabel(key)}</b>
        <a class="btn btn--ghost btn--sm" href="#/x/budget?m=${shiftYm(key, 1)}">החודש הבא</a>
      </div>
      ${groupTable('הכנסות', d.incCats, d.earnedBy)}
      ${EXP.map(g => groupTable(g, d.expCats.filter(c => c.group === g), d.spentBy)).join('')}
      <section class="card fin-card"><h3>סיכום חודשי</h3>
        <table class="grp-table"><thead><tr><th></th><th class="n">היום</th><th class="n">היעד שלנו</th></tr></thead><tbody>
          ${line('הכנסות לחודש (כולל שנתיות)', incNow, incTarget)}
          ${line('הוצאות לחודש (כולל שנתיות)', expNow, expTarget)}
          ${line('הפרש חודשי', incNow - expNow, incTarget - expTarget, true)}
          ${line('החזרי חובות לחודש', d.debtsMonthly, d.debtsMonthly)}
          ${line('הפרש כולל החזרי חובות', incNow - expNow - d.debtsMonthly, incTarget - expTarget - d.debtsMonthly, true)}
        </tbody></table>
        <div class="fin-split"><span>בפועל החודש: נכנס ${h.money(d.earned) || h.money(0)}, יצא ${h.money(d.spent) || h.money(0)}</span></div>
      </section>
      <div class="btn-row"><a class="btn btn--ghost" href="#/t/categories">${h.icon('edit')}עריכת קטגוריות ויעדים</a></div>`;
  });

  // ---------- סיווג אוטומטי ----------
  // תנועה בלי קטגוריה: מחפשים מילה מתוך "מילים לזיהוי" שמופיעה בתיאור.
  // תנועה שסיווגתם ידנית: התיאור נוסף למילים של הקטגוריה, כדי שבפעם הבאה זה יקרה לבד.
  const words = c => String(c.keywords || '').split(/[,،\n]/).map(w => w.trim()).filter(Boolean);
  function guess(desc, cats) {
    const t = String(desc || '');
    let best = null, len = 0;
    for (const c of cats) for (const w of words(c)) if (w.length > len && t.includes(w)) { best = c; len = w.length; }
    return best;
  }
  LazyApp.beforeSave = async (tableId, row, old, h) => {
    if (tableId !== 'tx') return row;
    const cats = h.rows.categories || [];
    if (!row.category && row.desc) {
      const pool = cats.filter(c => (row.kind === 'הכנסה') === (c.group === 'הכנסות'));
      const c = guess(row.desc, pool);
      if (c) row.category = c.id;
    } else if (row.category && row.desc && (!old || old.category !== row.category)) {
      const c = cats.find(x => x.id === row.category);
      const key = String(row.desc).trim().split(/\s+/).slice(0, 2).join(' ');
      if (c && key.length >= 3 && guess(row.desc, [c]) !== c) {
        await h.save('categories', { ...c, keywords: [...words(c), key].join(', ') });
      }
    }
    return row;
  };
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
      <section class="card set"><h3>הבוט בוואטסאפ</h3>
        <p class="muted">הבוט עונה רק למספרים שכאן. כל מספר אחר נחסם.</p>
        <div class="f"><label for="wa1">המספר שלך</label><input id="wa1" data-wa="0" type="tel" inputmode="tel" dir="ltr" value="${esc(local(phones[0]))}" placeholder="050-0000000"></div>
        <div class="f"><label for="wa2">המספר של אשתך</label><input id="wa2" data-wa="1" type="tel" inputmode="tel" dir="ltr" value="${esc(local(phones[1]))}" placeholder="050-0000000"></div>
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
      const mk = dateOf(r).slice(0, 7) || '—';
      let m = months[months.length - 1];
      if (!m || m.key !== mk) months.push(m = { key: mk, inc: 0, exp: 0, days: [] });
      const inc = r.kind === 'הכנסה';
      if (inc) m.inc += +r.amount || 0; else m.exp += +r.amount || 0;
      let d = m.days[m.days.length - 1];
      if (!d || d.key !== dateOf(r)) m.days.push(d = { key: dateOf(r), rows: [] });
      d.rows.push(r);
    }
    const row = r => {
      const inc = r.kind === 'הכנסה';
      const cat = cats[r.category] || '';
      const text = [r.desc, cat, r.notes, r.account].filter(Boolean).join(' ').toLowerCase();
      return `<a class="txr ${inc ? 'inc' : 'exp'}" href="#/t/tx/${h.esc(r.id)}" data-k="${inc ? 'הכנסה' : 'הוצאה'}" data-t="${h.esc(text)}">
        <span class="txr__ic">${h.icon(inc ? 'coins' : 'wallet')}</span>
        <span class="txr__main"><b>${h.esc(r.desc || 'בלי תיאור')}</b><small>${cat ? h.esc(cat) : '<em>מחכה לקטגוריה</em>'}${r.source ? ' · ' + h.esc(r.source) : ''}</small></span>
        <span class="txr__amt ltr">${inc ? '+' : '−'}${fmt(+r.amount || 0)}</span></a>`;
    };
    const body = months.map(m => {
      const [y, mm] = m.key.split('-');
      return `<section class="txm" data-m>
        <header class="txm__head"><h2>${MONTHS[+mm - 1] || ''} ${y || ''}</h2>
          <div class="txm__sum"><span class="inc ltr">+${fmt(m.inc)}</span><span class="exp ltr">−${fmt(m.exp)}</span></div></header>
        ${m.days.map(d => `<div class="txd" data-d><div class="txd__head">${h.esc(dayLabel(d.key))}</div>${d.rows.map(row).join('')}</div>`).join('')}
      </section>`;
    }).join('');
    const nInc = all.filter(r => r.kind === 'הכנסה').length;
    return `${h.top('תנועות', `${all.length} תנועות`)}
      <div class="search">${h.icon('search')}<input type="search" data-tx-q value="${h.esc(ui.q)}" placeholder="חיפוש: סופר, חשמל, שם החנות..." aria-label="חיפוש"></div>
      <div class="chips tx-chips">
        <button class="chip-btn ${ui.f === '' ? 'on' : ''}" data-tx-f="">הכל <em>${all.length}</em></button>
        <button class="chip-btn ${ui.f === 'הוצאה' ? 'on' : ''}" data-tx-f="הוצאה">הוצאות <em>${all.length - nInc}</em></button>
        <button class="chip-btn ${ui.f === 'הכנסה' ? 'on' : ''}" data-tx-f="הכנסה">הכנסות <em>${nInc}</em></button>
      </div>
      <div class="txlist" data-txlist>${body || '<div class="empty"><b>עוד אין תנועות</b>הן יגיעו מהבנק כל בוקר, או שמוסיפים ידנית.</div>'}</div>
      <div class="empty" data-tx-none hidden><b>לא נמצא</b>נסו מילה אחרת.</div>
      <a class="fab" href="#/t/tx/new">${h.icon('plus')}תנועה חדשה</a>`;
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
