// הפיננסים שלנו (שווי נקי, ביטוחים, יעדי חיסכון, קופה לחגים) והכלים (סימולטור, תזכורות, בדיקת תקינות)
(function(){
  'use strict';
  const h0=LazyApp.helpers,P=LazyApp.period,num=v=>{const n=+v;return isFinite(n)?n:0},E=s=>h0.esc(s);
  const m=v=>`<span class="ltr">${v<-0.5?'−':''}${h0.money(Math.round(Math.abs(v)))||h0.money(0)}</span>`;
  const ic=(n,bad)=>`<i class="tl__ic${bad?' bad':''}">${h0.icon(n)}</i>`;
  const row=(i,t,s,v,href,bad)=>{const g=href?'a':'div';return`<${g} class="tl__r"${href?` href="${href}"`:''}>${ic(i,bad)}<span><b>${t}</b>${s?`<small>${s}</small>`:''}</span>${v!=null?`<b>${v}</b>`:''}</${g}>`};
  const btn=(t,href)=>`<a class="tl__btn" href="${href}">${h0.icon('plus')}${t}</a>`;
  const page=(t,s,b)=>`${h0.top(t,s)}<div class="tl">${b}</div>`;
  const card=(t,b)=>b?`<section class="card">${t?`<h3>${t}</h3>`:''}${b}</section>`:'';
  const hero=(a,b,c,d='')=>`<section class="tl__hero"><small>${a}</small><b>${b}</b>${c?`<small>${c}</small>`:''}${d}</section>`;
  const two=(a,b,c,d)=>`<div class="tl__two"><div><small>${a}</small><b>${b}</b></div><div><small>${c}</small><b>${d}</b></div></div>`;
  // תאריכים כטקסט, בלי תלות בשעה
  const today=()=>new Date().toLocaleDateString('sv-SE'),day=s=>String(s||'').slice(0,10);
  const plus=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*864e5).toISOString().slice(0,10),gap=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
  const addM=(s,n)=>{const[y,mo,d]=s.split('-').map(Number),l=new Date(Date.UTC(y,mo-1+n+1,0)).getUTCDate();return new Date(Date.UTC(y,mo-1+n,Math.min(d,l))).toISOString().slice(0,10)};
  const dm=s=>{const[y,mo,d]=s.split('-');return`${+d}/${+mo}`+(y===today().slice(0,4)?'':`/${y}`)};
  const months=(a,b)=>Math.max(1,Math.round(gap(a,b)/30.44));
  const inM=n=>n===1?'בעוד חודש':n===2?'בעוד חודשיים':`בעוד ${n} חודשים`;
  const inD=n=>n===0?'היום':n===1?'מחר':n===2?'מחרתיים':n<45?`בעוד ${n} ימים`:inM(Math.round(n/30.44));

  // ---------- נכסים ושווי נקי ----------
  const A_IC={'דירה':'home','רכב':'bag','קרן השתלמות':'star','גמל / פנסיה':'shield','חיסכון בגמ"ח':'heart','עו"ש בזכות':'card','מישהו חייב לנו':'users'};
  LazyApp.debtLeft=x=>(num(x.payment)>0&&num(x.left)>0?num(x.payment)*num(x.left):num(x.original))*(x.currency==='דולר'?3.6:1);
  LazyApp.view('list:assets',(p,h)=>{
    const b=h.settings.bank_balance,bank=b&&typeof b.amount==='number'?b.amount:null,a=h.rows.assets||[],d=(h.rows.debts||[]).filter(x=>x.urgency!=='נסגר');
    const has=a.reduce((s,x)=>s+num(x.value),0)+Math.max(0,bank||0),owe=d.reduce((s,x)=>s+LazyApp.debtLeft(x),0)+Math.max(0,-(bank||0));
    return page('נכסים ושווי נקי','כל מה שיש, פחות כל מה שחייבים',`${hero(a.length||d.length?'השווי הנקי שלכם':'עד עכשיו רשום רק מה שבבנק',m(has-owe),'',two('יש לנו',m(has),'חייבים',m(owe)))}
      ${card('מה יש לנו',(bank!==null?row('card','בבנק',bank<0?'במינוס, ולכן נספר כחוב':'מתעדכן לבד מהבנק',m(bank)):'')+a.slice().sort((x,y)=>num(y.value)-num(x.value)).map(x=>row(A_IC[x.type]||'star',E(x.name),[x.type,x.updated?`עודכן ב-${dm(day(x.updated))}`:''].filter(Boolean).map(E).join(', '),num(x.value)?m(num(x.value)):'חסר סכום',`#/t/assets/${E(x.id)}`)).join('')+(a.length?'':'<p style="margin-top:10px">כדאי להוסיף דירה, רכב, קרן השתלמות, פנסיה או חיסכון בגמ"ח. הערכה בערך מספיקה.</p>'))}
      ${btn('הוספת נכס','#/t/assets/new')}
      ${card('מה חייבים',d.map(x=>row('wallet',E(x.lender),num(x.left)?`נשארו ${num(x.left)} תשלומים`:E(x.kindOf||''),LazyApp.debtLeft(x)?m(LazyApp.debtLeft(x)):'חסר סכום',`#/t/debts/${E(x.id)}`)).join('')||'<p>לא רשומים חובות.</p>')}
      ${btn('הוספת חוב או הלוואה','#/t/debts/new')}`)});

  // ---------- ביטוחים: נמצאים לבד לפי מה שיורד, ואפשר להוסיף ידנית ----------
  const yearNext=(d,t)=>{let n=d,i=0;while(n<t&&i<80)n=addM(d,12*++i);return n};
  LazyApp.insure=h=>{
    const ids=new Set((h.rows.categories||[]).filter(c=>/ביטוח/.test(c.name)).map(c=>c.id)),marks=h.settings.sub_marks||{};
    const subs=LazyApp.subs(h).filter(x=>ids.has(x.c.id)&&marks[x.key]!=='hide'),used=new Set();
    const list=(h.rows.insurance||[]).map(r=>{const s=r.bank&&subs.find(x=>x.name===r.bank&&!used.has(x.key));if(s)used.add(s.key);return{r,name:r.name,month:s?s.month:num(r.monthly),s}});
    return list.concat(subs.filter(x=>!used.has(x.key)).map(s=>({name:s.name,month:s.month,s})));
  };
  // מה ששולם בפועל בחודש הנוכחי: כל מה שבקטגוריית ביטוח, וגם ביטוח שנרשם ידנית לפי השם שלו בבנק
  LazyApp.insurePaid=h=>{
    const ids=new Set((h.rows.categories||[]).filter(c=>/ביטוח/.test(c.name)).map(c=>c.id)),bank=(h.rows.insurance||[]).map(r=>String(r.bank||'').trim()).filter(b=>b.length>2),k=P.now(),t=today();
    const of=key=>(h.rows.tx||[]).filter(r=>r.kind!=='הכנסה'&&LazyApp.counted(r)&&P.txKey(r)===key&&day(r.date)<=t&&(ids.has(r.category)||bank.some(b=>String(r.desc||'').includes(b)))),rows=of(k).sort((a,b)=>day(b.date).localeCompare(day(a.date)));
    const wait=LazyApp.insure(h).filter(x=>x.s&&!x.s.by[k]);
    return{rows,prev:of(P.shift(k,-1)).reduce((a,r)=>a+num(r.amount),0),sum:rows.reduce((a,r)=>a+num(r.amount),0),wait,waitSum:wait.reduce((a,x)=>a+x.month,0),from:P.range(k).from.toLocaleDateString('sv-SE')};
  };
  LazyApp.view('list:insurance',(p,h)=>{
    const l=LazyApp.insure(h).sort((a,b)=>b.month-a.month),mon=l.reduce((a,x)=>a+x.month,0),t=today(),pd=LazyApp.insurePaid(h);
    return page('ביטוחים','מה משלמים, ומתי מתחדש',`${hero('סה"כ שילמתם החודש',m(pd.sum),`מ-${dm(pd.from)} עד היום${pd.waitSum>0.5?`. עוד צפוי לרדת: ${m(pd.waitSum)}`:''}`,two('בחודש הקודם',m(pd.prev),'בשנה, בערך',m(mon*12)))}
      ${card('מה ירד החודש',pd.rows.map(r=>row('check',E(r.desc||'ביטוח'),`ב-${dm(day(r.date))}`,m(num(r.amount)),`#/t/tx/${E(r.id)}`)).join('')+pd.wait.map(x=>row('calendar',E(x.name),`עוד לא ירד. בפעם הקודמת ירד ב-${dm(day(x.s.last.date))}`,m(x.month))).join('')||'<p>עוד לא ירד החודש תשלום על ביטוח.</p>')}
      ${card('הביטוחים שלנו',l.map(x=>{if(!x.r)return row('shield',E(x.name),'נמצא לבד. ללחוץ כדי להוסיף סוג ותאריך חידוש',m(x.month),`#/t/insurance/new?name=${encodeURIComponent(x.name)}&bank=${encodeURIComponent(x.name)}&monthly=${Math.round(x.month)}`);
        const n=x.r.renew?yearNext(day(x.r.renew),t):'';return row('shield',E(x.name),[E(x.r.kind||''),n?`מתחדש ב-${dm(n)}, ${inD(gap(t,n))}`:'חסר תאריך חידוש'].filter(Boolean).join('<br>'),x.month?m(x.month):null,`#/t/insurance/${E(x.r.id)}`)}).join('')||'<p>עוד לא נמצאו ביטוחים. אפשר להוסיף בלחיצה.</p>')}
      ${btn('הוספת ביטוח','#/t/insurance/new')}
      ${card('תזכורת לפני חידוש','<p>ממלאים מתי הביטוח מתחדש, וחודש לפני כן מגיע מייל, כדי שיהיה זמן להשוות מחירים.</p>')}`)});

  // ---------- יעדי חיסכון ----------
  const goalOf=x=>{const left=Math.max(0,num(x.target)-num(x.saved)),t=today(),by=day(x.by);return{left,late:left>0&&by&&by<=t,per:left&&by&&by>t?left/months(t,by):0}};
  LazyApp.goalOf=goalOf;LazyApp.yearNext=yearNext;LazyApp.eventPer=x=>Math.max(0,(num(x.target)||num(x.expected))-num(x.saved))/months(today(),day(x.when));
  LazyApp.view('list:goals',(p,h)=>{
    const g=(h.rows.goals||[]).map(x=>({x,...goalOf(x)})).sort((a,b)=>(!a.left)-(!b.left)||String(a.x.by||'9').localeCompare(String(b.x.by||'9'))),per=g.reduce((a,x)=>a+x.per,0);
    return page('יעדי חיסכון','על מה חוסכים, וכמה לשים בצד',`${g.length?hero(per?'לשים בצד כל חודש':'חסכתם עד עכשיו',m(per||g.reduce((a,y)=>a+num(y.x.saved),0)),'לכל היעדים ביחד'):card('על מה תרצו לחסוך?','<p>רושמים מטרה, סכום ותאריך, ורואים כמה לשים בצד כל חודש.</p>')}
      ${card('',g.map(({x,left,late,per})=>`<div class="tl__w"><a class="tl__r" href="#/t/goals/${E(x.id)}">${ic(left?'star':'check')}<span><b>${E(x.name)}</b><em class="tl__bar"><i style="width:${num(x.target)?Math.min(100,Math.max(0,num(x.saved)/num(x.target)*100)):0}%"></i></em><small>יש ${m(num(x.saved))} מתוך ${m(num(x.target))}</small><small>${!left?'הגעתם ליעד':late?`<span class="red">התאריך עבר, חסרים ${m(left)}</span>`:per?`עד ${dm(day(x.by))}, ${m(per)} בחודש`:'בלי תאריך יעד'}</small></span></a>${left?`<form class="tl__in" data-tladd="${E(x.id)}"><input inputmode="decimal" autocomplete="off" placeholder="שמנו בצד עוד" aria-label="כמה שמנו בצד: ${E(x.name)}"><button>להוסיף</button></form>`:''}</div>`).join(''))}
      ${btn('יעד חדש','#/t/goals/new')}
      <div class="tl__chips">${['קרן חירום','חתונה','בר מצווה','מוצר לבית'].map(n=>`<a href="#/t/goals/new?name=${encodeURIComponent(n)}">${n}</a>`).join('')}</div>`)});

  // ---------- קופה לחגים ולאירועים ----------
  // השנה הבאה: בחגים לפי התאריך העברי, ובשאר לפי הלועזי
  const heb=s=>{const o={};for(const x of new Intl.DateTimeFormat('en-u-ca-hebrew',{day:'numeric',month:'long',timeZone:'UTC'}).formatToParts(new Date(s+'T00:00:00Z')))o[x.type]=x.value;return o};
  LazyApp.nextYearOf=(s,season)=>{
    if(['קיץ','חורף','כל השנה'].includes(season))return addM(s,12);
    try{const a=heb(s),am=a.month.replace(/ I{1,2}$/,'');let one='';for(let i=345;i<=390;i++){const d=plus(s,i),b=heb(d);if(b.day===a.day&&b.month.replace(/ I{1,2}$/,'')===am){if(b.month==='Adar I'){one=d;continue}return d}}return one||addM(s,12)}catch{return addM(s,12)}};
  const amt=x=>num(x.target)||num(x.expected);
  LazyApp.view('list:yearly',(p,h)=>{
    const t=today(),all=h.rows.yearly||[],out=all.filter(x=>x.kind!=='הכנסה'),inn=all.filter(x=>x.kind==='הכנסה');
    const nxt=out.filter(x=>x.when&&day(x.when)>=t).sort((a,b)=>a.when.localeCompare(b.when)),past=out.filter(x=>x.when&&day(x.when)<t),nod=out.filter(x=>!x.when);
    const per=x=>Math.max(0,amt(x)-num(x.saved))/months(t,day(x.when)),sum=nxt.reduce((a,x)=>a+per(x),0),miss=nxt.filter(x=>!amt(x)).length;
    const one=x=>`<div class="tl__w"><a class="tl__r" href="#/t/yearly/${E(x.id)}">${ic('candle')}<span><b>${E(x.name)}</b><small>${dm(day(x.when))}, ${inD(gap(t,day(x.when)))}</small>${amt(x)?`<small>${per(x)>0.5?`${m(per(x))} בחודש`:'הכול כבר בצד'}${num(x.saved)?`, כבר בצד ${m(num(x.saved))}`:''}</small>`:''}</span>${amt(x)?`<b>${m(amt(x))}</b>`:''}</a>${amt(x)?'':`<form class="tl__in" data-tlamt="${E(x.id)}"><input inputmode="decimal" autocomplete="off" placeholder="כמה זה עולה בערך?" aria-label="כמה עולה: ${E(x.name)}"><button>שמירה</button></form>`}</div>`;
    return page('קופה לחגים ולאירועים','שהכסף כבר יחכה כשהחג מגיע',`${hero('להפריש כל חודש',m(sum),miss?(miss===1?'לאירוע אחד עוד חסר סכום':`ל-${miss} אירועים עוד חסר סכום`):nxt.length?'וכל האירועים מכוסים בזמן':'עוד אין אירועים קרובים')}
      ${card('מה מגיע',nxt.map(one).join(''))}${btn('הוספת אירוע','#/t/yearly/new')}
      ${card('כבר עברו',past.map(x=>`<div class="tl__w">${row('check',E(x.name),`היה ב-${dm(day(x.when))}`,amt(x)?m(amt(x)):null,`#/t/yearly/${E(x.id)}`)}<div class="tl__in"><button type="button" data-tlnext="${E(x.id)}">להעביר לשנה הבאה</button></div></div>`).join(''))}
      ${card('בלי תאריך',nod.map(x=>row('calendar',E(x.name),'ללחוץ כדי להוסיף מתי זה',amt(x)?m(amt(x)):null,`#/t/yearly/${E(x.id)}/edit`)).join(''))}
      ${card('הכנסות פעם בשנה',inn.map(x=>row('coins',E(x.name),x.when?dm(day(x.when)):'',amt(x)?m(amt(x)):null,`#/t/yearly/${E(x.id)}`)).join(''))}`)});

  // ---------- סימולטור: רק מחשב, לא שומר כלום ----------
  const st={once:0,add:0,inc:0,cut:{}};
  function base(h){
    const c=Object.fromEntries((h.rows.categories||[]).map(x=>[x.id,x])),tx=(h.rows.tx||[]).filter(LazyApp.counted),have=new Set(tx.map(r=>P.txKey(r)));
    const ks=[1,2,3].map(n=>P.shift(P.now(),-n)).filter(k=>have.has(k)),n=ks.length,by={};let i=0,o=0;
    if(!n)return null;
    for(const r of tx){if(!ks.includes(P.txKey(r)))continue;const a=num(r.amount)/n;if(r.kind==='הכנסה')i+=a;else{o+=a;const x=c[r.category];if(x&&!['הוצאות קבועות','מעשרות וצדקה'].includes(x.group))by[x.id]=(by[x.id]||0)+a}}
    return{i,o,n,top:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([id,s])=>({id,s,n:c[id].name}))};
  }
  const neg=v=>v<-0.5?' class="neg"':'';
  function out(b){const cut=b.top.reduce((a,x)=>a+x.s*(st.cut[x.id]||0)/100,0),was=b.i-b.o,now=was+st.inc-st.add+cut,y=now*12-st.once,ch=st.once||st.add||st.inc||cut;
    return`<small>בסוף חודש רגיל ${now<0?'יחסר':'יישאר'}</small><b${neg(now)}>${m(now)}</b><small>${ch?`במקום ${m(was)} היום`:'מזיזים פס, ורואים מה משתנה'}</small>${two('אחרי שנה',`<span${neg(y)}>${m(y)}</span>`,'בלי השינוי',`<span${neg(was)}>${m(was*12)}</span>`)}`}
  const pct=v=>v?`פחות ${v}%`:'כרגיל';
  const rng=(k,t,max,step,v,f)=>`<label><span>${t}<b data-simv="${E(k)}">${f(v)}</b></span><input type="range" min="0" max="${max}" step="${step}" value="${v}" data-sim="${E(k)}"></label>`;
  LazyApp.view('sim',(p,h)=>{const b=base(h);
    if(!b)return page('סימולטור','מה יקרה אם',card('עוד אין מספיק נתונים','<p>הסימולטור עובד לפי חודש שלם אחד לפחות.</p>'));
    return page('סימולטור','מה יקרה אם. שום דבר לא נשמר',`<section class="tl__hero sim__o" data-simo aria-live="polite">${out(b)}</section>
      <section class="card sim"><h3>מה אם נוסיף?</h3>${rng('once','קנייה גדולה פעם אחת',20000,100,st.once,m)}${rng('add','הוצאה חדשה כל חודש',3000,50,st.add,m)}${rng('inc','הכנסה חדשה כל חודש',5000,100,st.inc,m)}</section>
      ${b.top.length?`<section class="card sim"><h3>מה אם נצמצם?</h3>${b.top.map(x=>rng('c:'+x.id,`${E(x.n)}, ${m(x.s)}`,50,5,st.cut[x.id]||0,pct)).join('')}</section>`:''}
      <button type="button" class="tl__btn" data-simreset>להתחיל מחדש</button>
      <p><small>לפי ${b.n===1?'החודש האחרון':`הממוצע של ${b.n} החודשים האחרונים`}: נכנס ${m(b.i)}, יצא ${m(b.o)}. זו הערכה, לא הבטחה.</small></p>`)});

  // ---------- תזכורות ---------- (אותו חישוב בשרת: _shared/reminders.ts. משנים בשני המקומות)
  const STEP={'כל שבוע':(s,n)=>plus(s,7*n),'כל חודש':addM,'כל חודשיים':(s,n)=>addM(s,2*n),'כל שנה':(s,n)=>addM(s,12*n)};
  const occ=(r,from)=>{const s=day(r.date),f=STEP[r.repeat];if(!s||s>=from)return s;if(!f)return'';for(let i=1;i<3000;i++){const d=f(s,i);if(d>=from)return d}return''};
  // הגיע הזמן: מועד מהשבוע האחרון שעוד לא סומן "סיימתי"
  const due=(r,t)=>{let d=occ(r,plus(t,-7)),n;while(d&&d<=t&&(n=occ(r,plus(d,1)))&&n<=t&&n!==d)d=n;const c=day(r.created_at);return d&&d<=t&&!(String(r.done||'')>=d)&&!(c&&d<c)?d:''};
  LazyApp.reminders={occ,due,open:h=>(h.rows.reminders||[]).map(r=>({r,at:due(r,today())})).filter(x=>x.at)};
  LazyApp.view('list:reminders',(p,h)=>{
    const t=today(),now=LazyApp.reminders.open(h),nx=(h.rows.reminders||[]).map(r=>({r,at:occ(r,plus(t,1))})).filter(x=>x.at).sort((a,b)=>a.at.localeCompare(b.at)),old=(h.rows.reminders||[]).filter(r=>!now.some(x=>x.r===r)&&!nx.some(x=>x.r===r)),f1=addM(t.slice(0,8)+'01',1);
    const q=(n,rep)=>`<a href="#/t/reminders/new?name=${encodeURIComponent(n)}&repeat=${encodeURIComponent(rep)}&date=${f1}">${n}</a>`;
    return page('תזכורות','מגיעות למייל, ומופיעות גם בבית',`${card('עכשיו',now.map(({r,at})=>`<div class="tl__w">${row('bell',E(r.name),at===t?'היום':`היה ב-${dm(at)}`,null,`#/t/reminders/${E(r.id)}`,1)}<div class="tl__in"><button type="button" data-tldone="${E(r.id)}" data-at="${at}">סיימתי</button></div></div>`).join(''))}
      ${card('הקרובות',nx.map(({r,at})=>row('bell',E(r.name),`${E(r.repeat||'פעם אחת')}, ${inD(gap(t,at))}`,dm(at),`#/t/reminders/${E(r.id)}`)).join('')||(now.length?'':'<p>עוד אין תזכורות. אפשר להוסיף בלחיצה.</p>'))}
      ${btn('תזכורת חדשה',`#/t/reminders/new?date=${plus(t,1)}&repeat=${encodeURIComponent('פעם אחת')}`)}
      ${card('הצעות מוכנות',`<div class="tl__chips">${q('חשבון חשמל','כל חודשיים')}${q('ארנונה','כל חודשיים')}${q('ועד בית','כל חודש')}${q('טסט לרכב','כל שנה')}</div>`)}
      ${card('כבר עברו',old.slice(0,10).map(r=>row('check',E(r.name),r.date?dm(day(r.date)):'',null,`#/t/reminders/${E(r.id)}`)).join(''))}
      <p><small>המייל יוצא בעדכון הבנק הבא באותו יום. אם המחשב היה כבוי, הוא יוצא כשהמחשב נדלק.</small></p>`)});

  // ---------- בדיקת תקינות ----------
  LazyApp.health=h=>{
    const L=[],add=(ok,t,sub,href)=>L.push({ok:!!ok,t,sub,href}),tx=h.rows.tx||[],b=h.settings.bank_balance;
    if(b&&b.at){const hr=(Date.now()-new Date(b.at))/36e5,ago=hr<1?'לפני פחות משעה':hr<2?'לפני שעה':hr<24?`לפני ${Math.floor(hr)} שעות`:hr<48?'לפני יום':`לפני ${Math.floor(hr/24)} ימים`;add(hr<72,hr<72?'הבנק מתעדכן':'הבנק לא התעדכן',`עודכן ${ago}${hr<72?'':'. כדאי לבדוק שהמחשב דולק ומחובר'}`)}
    const bk=h.settings.backup;if(bk&&bk.at){const n=Math.max(0,gap(new Date(bk.at).toLocaleDateString('sv-SE'),today()));add(n<=14,n<=14?'יש גיבוי מעודכן':'הגיבוי ישן',`נשמר במחשב ${n===0?'היום':n===1?'אתמול':`לפני ${n} ימים`}, ${num(bk.count).toLocaleString('en-US')} רשומות${n<=14?'':'. כדאי לבדוק שהמחשב דולק ומחובר'}`)}
    const ks=[P.now(),P.shift(P.now(),-1)],un=tx.filter(r=>!r.category&&LazyApp.counted(r)&&ks.includes(P.txKey(r))).length;
    add(!un,un?(un===1?'תנועה אחת בלי קטגוריה':`${un} תנועות בלי קטגוריה`):'התנועות ממוינות',un?'מהחודש ומהחודש הקודם':'החודש והחודש הקודם','#/x/sort');
    // כפילות = רישום ידני, ותנועה מהבנק או מהכרטיס באותו סכום ובהפרש של עד יומיים. שתי תנועות מהבנק הן תמיד נפרדות
    const auto={};for(const r of tx)if(r.ext_id)(auto[r.kind+num(r.amount)]=auto[r.kind+num(r.amount)]||[]).push(r);
    const dup=tx.filter(r=>!r.ext_id&&num(r.amount)>0&&LazyApp.counted(r)&&(auto[r.kind+num(r.amount)]||[]).some(x=>LazyApp.counted(x)&&Math.abs(gap(day(r.date),day(x.date)))<=2));
    add(!dup.length,dup.length?(dup.length===1?'תנועה אחת שאולי נרשמה פעמיים':`${dup.length} תנועות שאולי נרשמו פעמיים`):'אין תנועות כפולות',dup.length?`${E(dup[0].desc||'')} ${m(num(dup[0].amount))}, גם ידנית וגם מהבנק`:'מה שרשמתם ביד לא חוזר בבנק',dup.length?`#/t/tx/${E(dup[0].id)}`:'');
    const set=new Set(tx.map(r=>P.txKey(r)).filter(k=>/^\d{4}-\d\d$/.test(k))),first=[...set].sort()[0];let miss=0;for(let k=first,i=0;k&&k<P.now()&&i<240;k=P.shift(k,1),i++)if(!set.has(k))miss++;
    if(first)add(!miss,miss?(miss===1?'חודש אחד בלי תנועות':`${miss} חודשים בלי תנועות`):'אין חודשים חסרים',`יש נתונים מ-${+first.split('-')[1]}/${first.split('-')[0]}`);
    const y=(h.rows.yearly||[]).filter(x=>x.kind!=='הכנסה'&&x.when&&day(x.when)>=today()&&!amt(x)).length;
    if((h.rows.yearly||[]).length)add(!y,y?(y===1?'לאירוע אחד חסר סכום':`ל-${y} אירועים חסר סכום`):'לכל האירועים יש סכום',y?'בלי סכום אי אפשר לחשב כמה להפריש':'הקופה לחגים מחושבת','#/t/yearly');
    return L};
  // הבנק או כרטיס לא נותנים להיכנס. אותן הודעות כמו login.ts בשרת
  LazyApp.loginText=x=>{const n=x.label+(x.num?` ${x.num}`:''),d=dm(new Date(x.at).toLocaleDateString('sv-SE'));
    return x.kind==='stale'?{title:`${n} לא מתעדכן`,sub:`מאז ${d} אין חיבור. הניסיונות נמשכים`}:{title:`${n}: הסיסמה ${x.kind==='blocked'?'נחסמה':'נדחתה'}`,sub:`לא מתעדכן מאז ${d}. צריך סיסמה חדשה`}};
  LazyApp.view('login',(p,h)=>{const l=h.settings.login_issues||[],b=h.settings.bank_balance,fix=l.filter(x=>x.kind!=='stale');
    return page('חיבור לבנק ולכרטיסים','האם הנתונים מתעדכנים',`${hero(l.length?'צריך טיפול':'הכול מחובר',l.length?(l.length===1?'חיבור אחד':`${l.length} חיבורים`):'אין מה לתקן',b&&b.at?`היתרה בבנק נכונה ל-${dm(new Date(b.at).toLocaleDateString('sv-SE'))}`:'')}
      ${card('מה קרה',l.map(x=>{const t=LazyApp.loginText(x);return row('alert',h.esc(t.title),t.sub,null,null,1)}).join(''))}
      ${fix.length?card('מה עושים',row('shield','מחדשים את הסיסמה',`באתר של ${[...new Set(fix.map(x=>h.esc(x.label)))].join(' ושל ')}, ונכנסים איתה פעם אחת`)+row('edit','מקלידים אותה בכספת','במחשב פותחים את Claude וכותבים: תפתח את הכספת')+row('check','העדכון חוזר לבד','בעדכון הבא, עד 3 שעות')):''}`)});
  LazyApp.view('health',(p,h)=>{const L=LazyApp.health(h),bad=L.filter(x=>!x.ok);
    return page('בדיקת תקינות','האם הכול מעודכן ומסודר',`${hero(bad.length?'כדאי לטפל':'הכול תקין',bad.length?(bad.length===1?'דבר אחד':`${bad.length} דברים`):'אין מה לתקן',`מתוך ${L.length} בדיקות`)}
      ${card('לטיפול',bad.map(x=>row('alert',x.t,x.sub,null,x.href,1)).join(''))}${card('תקין',L.filter(x=>x.ok).map(x=>row('check',x.t,x.sub)).join(''))}`)});

  // ---------- פעולות ----------
  const again=()=>{const y=scrollY;h0.render();requestAnimationFrame(()=>scrollTo(0,y))};
  let busy=false;
  async function put(t,id,fn,msg){
    const r=(h0.rows[t]||[]).find(x=>x.id===id);if(!r||busy)return;busy=true;
    try{await h0.save(t,{...r,...fn(r)});again();setTimeout(()=>h0.toast(msg),30)}catch{h0.toast('השמירה נכשלה. אפשר לנסות שוב')}finally{busy=false}
  }
  document.addEventListener('submit',e=>{const a=e.target.closest('[data-tladd]'),b=e.target.closest('[data-tlamt]');if(!a&&!b)return;e.preventDefault();
    const v=+String(e.target.querySelector('input').value).replace(/[^\d.]/g,'');if(!(v>0)){h0.toast('צריך לכתוב סכום');return}
    if(a)put('goals',a.dataset.tladd,r=>({saved:Math.round((num(r.saved)+v)*100)/100}),'נוסף ליעד');else put('yearly',b.dataset.tlamt,()=>({expected:v}),'הסכום נשמר')});
  document.addEventListener('click',e=>{const t=s=>e.target.closest(s);let x;
    if(x=t('[data-tldone]'))put('reminders',x.dataset.tldone,()=>({done:x.dataset.at}),'סומן שסיימתם');
    else if(x=t('[data-tlnext]')){const id=x.dataset.tlnext,r=(h0.rows.yearly||[]).find(y=>y.id===id);if(!r)return;let d=day(r.when),i=0;while(d<today()&&i++<30)d=LazyApp.nextYearOf(d,r.season);put('yearly',id,()=>({when:d,saved:''}),`הועבר ל-${dm(d)}`)}
    else if(t('[data-simreset]')){Object.assign(st,{once:0,add:0,inc:0,cut:{}});again()}});
  document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.sim;if(!k)return;const v=+e.target.value,c=k.startsWith('c:');if(c)st.cut[k.slice(2)]=v;else st[k]=v;
    e.target.closest('label').querySelector('[data-simv]').innerHTML=c?pct(v):m(v);const b=base(h0);if(b)document.querySelector('[data-simo]').innerHTML=out(b)});
})();
