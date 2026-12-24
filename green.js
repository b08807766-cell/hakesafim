(function(){
  'use strict';
  const h=LazyApp.helpers,E=s=>h.esc(s),num=v=>+v||0;
  const S=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I={menu:S('<path d="M4 7h16M4 12h16M4 17h16"/>'),search:S('<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>'),x:S('<path d="M6 6l12 12M18 6L6 18"/>'),bars:S('<path d="M6 19V6M12 19v-9M18 19v-5" stroke-width="3.400"/>')};
  const ic=n=>I[n]||h.icon(n);
  // [קישור, אייקון, שם, מילים נוספות לחיפוש]
  const MAIN=[['#/','home','בית',''],['#/t/tx','wallet','תנועות','הוצאות הכנסות'],['#/x/budget','list','תקציב','יעדים'],['#/x/reports','chart','דוחות','גרפים'],['#/x/summary','file','סיכום חודשי','דוח חודשי'],['#/x/maaser','coins','מעשר','מעשרות צדקה הפרשה']];
  const GROUPS=[['הפיננסים שלנו','box',[['#/t/assets','star','נכסים ושווי נקי','דירה רכב פנסיה חיסכון'],['#/t/insurance','shield','ביטוחים','פוליסה'],['#/t/goals','heart','יעדי חיסכון','מטרה'],['#/t/yearly','candle','קופה לחגים ולאירועים','מעגל השנה פסח פורים'],['#/x/subs','repeat','תשלומים קבועים','מנויים']]],
    ['חובות והלוואות','card',[['#/t/debts','wallet','החובות וההחזרים','הלוואה משכנתא הלוואות'],['#/x/owed','users','חייבים לנו','']]],
    ['כלים','wrench',[['#/x/sim','chart','סימולטור','מה אם תרחיש'],['#/t/reminders','bell','תזכורות',''],['#/x/health','check','בדיקת תקינות',''],['#/x/sort','list','מיון תנועות','בלי קטגוריה'],['#/t/categories','board','קטגוריות',''],['#/x/budget-plan','edit','עדכון התקציב',''],['#/x/home-edit','rows','סידור מסך הבית','']]]];
  const SET=['#/settings','settings','הגדרות','בנק סיסמה משפחה'];
  const ALL=[...MAIN,...GROUPS.flatMap(g=>g[2]),SET];
  const item=(x,n)=>`<a class="gi" href="${x[0]}">${ic(x[1])}<span>${x[2]}</span>${n?`<em>${n}</em>`:''}</a>`;
  const logo=()=>`<div class="glogo"><b>הכספים שלנו</b><i>${I.bars}</i></div>`;
  const shade=document.createElement('div'),menu=document.createElement('aside'),find=document.createElement('section');
  shade.className='gshade';shade.hidden=true;menu.className='gmenu';menu.setAttribute('aria-label','תפריט');find.className='gsearch';find.hidden=true;find.setAttribute('role','dialog');find.setAttribute('aria-label','חיפוש');
  document.body.append(shade,menu,find);
  function drawMenu(){
    const un=(h.rows.tx||[]).filter(r=>!r.category&&LazyApp.counted(r)&&LazyApp.period.txKey(r)===LazyApp.period.now()).length;
    const badge={'#/x/sort':un,'#/x/health':LazyApp.health?LazyApp.health(h).filter(x=>!x.ok).length:0,'#/t/reminders':LazyApp.reminders?LazyApp.reminders.open(h).length:0};
    const open=[...menu.querySelectorAll('details')].map(d=>d.open);
    menu.innerHTML=`<header>${logo()}<button type="button" class="gbtn gx" data-gclose aria-label="סגירה">${I.x}</button></header>
      <button type="button" class="gadd" data-gadd>${ic('plus')}הוספה</button>
      <nav>${MAIN.map(x=>item(x)).join('')}${GROUPS.map((g,i)=>`<details${open[i]?' open':''}><summary class="gi">${ic(g[1])}<span>${g[0]}</span></summary><div class="gsub">${g[2].map(x=>item(x,badge[x[0]])).join('')}</div></details>`).join('')}
      ${item(SET)}<button type="button" class="gi" data-gask>${ic('chat')}<span>העוזר החכם</span></button></nav>`;
    mark();
  }
  function mark(){const at=(location.hash||'#/').split('?')[0];menu.querySelectorAll('a.gi').forEach(a=>{const on=a.getAttribute('href')===at;a.classList.toggle('on',on);if(on){const d=a.closest('details');if(d)d.open=true}})}
  function openMenu(on){if(on)drawMenu();menu.classList.toggle('on',on);shade.hidden=!on}
  // ראש המסך: תפריט, חיפוש ושם
  function deco(){
    const t=document.querySelector('#app .top');menu.hidden=!t; // במסך הכניסה אין תפריט
    if(!t||t.querySelector('[data-gsearch]'))return;
    const home=/^#?\/?$/.test(location.hash.split('?')[0]),back=t.querySelector('.icon-btn');
    t.classList.toggle('top--home',home);
    if(!back)t.insertAdjacentHTML('afterbegin',`<button type="button" class="gbtn" data-gmenu aria-label="תפריט">${I.menu}</button>`);
    const s=`<button type="button" class="gbtn" data-gsearch aria-label="חיפוש">${I.search}</button>`;
    if(home){t.querySelector('[data-gmenu]').insertAdjacentHTML('afterend',s);t.insertAdjacentHTML('beforeend',logo())}else t.insertAdjacentHTML('beforeend',s);
    mark();
  }
  // ---------- חיפוש בכל החודשים, בסכומים ובמסכים ----------
  const norm=s=>String(s||'').toLowerCase().replace(/["'׳״.,\-]/g,' ').replace(/\s+/g,' ').trim();
  function openFind(on,q=''){
    find.hidden=!on;if(!on)return;openMenu(false);
    find.innerHTML=`<form>${I.search}<input type="search" placeholder="חיפוש תנועות ומסכים" aria-label="חיפוש" autocomplete="off" enterkeyhint="search"><button type="button" class="gbtn" style="border:0;background:none" data-gfclose aria-label="סגירה">${I.x}</button></form><div class="gres" aria-live="polite"></div>`;
    const i=find.querySelector('input');i.value=q;i.focus();results(q);
  }
  function results(q){
    const box=find.querySelector('.gres'),w=norm(q).split(' ').filter(Boolean),cats=Object.fromEntries((h.rows.categories||[]).map(c=>[c.id,c.name]));
    if(!w.length){box.innerHTML=`<p>אפשר לכתוב שם של חנות, קטגוריה או סכום. החיפוש עובר על <b>כל החודשים</b>.</p><p>אפשר גם לחפש מסך, למשל <b>מעשר</b>.</p><div class="gchips">${['סופר','חשמל','ביגוד'].map(x=>`<button type="button" data-gq="${x}">${x}</button>`).join('')}</div>`;return}
    const scr=ALL.filter(x=>w.every(y=>norm(x[2]+' '+x[3]).includes(y))).slice(0,4);
    const n=w.length===1&&/^\d+$/.test(w[0])?+w[0]:0;
    const hit=(h.rows.tx||[]).filter(r=>{const t=norm([r.desc,cats[r.category],r.notes||r.note].join(' '));return w.every(y=>t.includes(y))||(n&&Math.floor(num(r.amount))===n)}).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const out=hit.filter(r=>r.kind!=='הכנסה'&&LazyApp.counted(r)),inn=hit.filter(r=>r.kind==='הכנסה'&&LazyApp.counted(r)),sum=l=>h.money(Math.round(l.reduce((a,r)=>a+num(r.amount),0)))||h.money(0);
    let last='';
    const list=hit.slice(0,80).map(r=>{const m=new Date(r.date).toLocaleDateString('he-IL',{month:'long',year:'numeric'}),sep=m!==last?`${last?'</div>':''}<h3>${m}</h3><div class="glist">`:'';last=m;const d=String(r.date).slice(0,10).split('-');return sep+`<a href="#/t/tx/${E(r.id)}">${LazyApp.catIc(cats[r.category],r.kind==='הכנסה')}<span><b>${E(r.desc||cats[r.category]||'תנועה')}</b><small>${+d[2]}/${+d[1]} · ${E(cats[r.category]||'בלי קטגוריה')}</small></span><b class="ltr${r.kind==='הכנסה'?' in':''}">${h.money(num(r.amount))}</b></a>`}).join('')+(last?'</div>':'');
    box.innerHTML=(scr.length?`<h3 style="margin-top:0">מסכים</h3><div class="gchips">${scr.map(x=>`<a href="${x[0]}">${ic(x[1])}${x[2]}</a>`).join('')}</div>`:'')
      +(hit.length?`<div class="gsum" style="margin-top:${scr.length?16:0}px">${out.length?`יצא בסך הכול<b class="ltr" style="text-align:right">${sum(out)}</b>`:''}${inn.length?`${out.length?'נכנס':'נכנס בסך הכול'} <b class="ltr" style="text-align:right">${sum(inn)}</b>`:''}<small>${hit.length===1?'תנועה אחת':hit.length+' תנועות'}, מכל החודשים</small></div>`+list+(hit.length>80?`<p style="margin-top:14px">מוצגות 80 האחרונות מתוך ${hit.length}.</p>`:''):scr.length?'':`<p>לא מצאתי כלום על "${E(q)}". אפשר לנסות מילה קצרה יותר.</p>`);
  }
  document.addEventListener('click',e=>{const t=s=>e.target.closest(s);
    if(t('[data-gmenu]'))openMenu(true);else if(t('[data-gclose]')||t('.gshade'))openMenu(false);
    else if(t('[data-gsearch]'))openFind(true);else if(t('[data-gfclose]'))openFind(false);
    else if(t('[data-gq]')){const q=t('[data-gq]').dataset.gq;find.querySelector('input').value=q;results(q)}
    else if(t('[data-gask]')){openMenu(false);const b=document.querySelector('.ask-fab');if(b&&!b.hidden)b.click();else location.hash='#/x/ask'}
    else if(t('[data-gadd]')){const b=document.querySelector('[data-add]');b?b.click():location.hash='#/t/tx/new'}
    else if(t('.gmenu a,.gsearch a')){openMenu(false);openFind(false)}});
  find.addEventListener('input',e=>results(e.target.value));find.addEventListener('submit',e=>{e.preventDefault();find.querySelector('input').blur()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!find.hidden)openFind(false);else openMenu(false)}if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();openFind(true)}});
  window.addEventListener('hashchange',()=>{openMenu(false);openFind(false);mark()});
  new MutationObserver(deco).observe(document.getElementById('app'),{childList:true});
  LazyApp.green={openMenu,openFind,drawMenu};drawMenu();deco();
})();
