// מבנה האפליקציה: הכספים שלנו (ניהול כספי הבית לפי האקסל של מסילה)
const EXP = ['הוצאות קבועות', 'הוצאות משתנות', 'צריכה שוטפת', 'מעשרות וצדקה'];

window.BLUEPRINT = {
  id: 'family-finance',
  name: 'הכספים שלנו',
  purpose: 'יודעים כל יום כמה נשאר להוציא החודש, מה נכנס ומה יצא, ואיזה חג מתקרב. קבלות נשלחות בוואטסאפ, והבנק מתעדכן לבד כל בוקר.',
  owner: '',
  style: 'mint-finance',
  styleOptions: ['mint-finance', 'noir', 'clean-pro'],
  styleAccents: { 'clean-pro': '#0FA3B8', 'bold-dark': '#0BB8F4' },
  brand: { accent: '', logo: '' },
  navTables: 1,
  cloudSeed: ['categories', 'yearly'],
  extraNav: [{ view: 'budget', label: 'תקציב', icon: 'list' }, { view: 'reports', label: 'דוחות', icon: 'chart' }, { view: 'maaser', label: 'מעשר', icon: 'coins' }],

  roles: [
    { id: 'owner', label: 'מנהל', can: 'רואה ועורך הכל, מחבר את הבנק ואת הבוט' },
    { id: 'member', label: 'בן או בת משפחה', can: 'רואה ועורך הכל, ושולח קבלות לבוט מהמספר שלו' }
  ],

  tables: [
    {
      id: 'tx', label: 'תנועות', item: 'תנועה', gender: 'f', icon: 'wallet',
      title: 'desc', subtitle: 'category', status: 'kind', date: 'date', money: 'amount',
      fields: [
        { id: 'desc', label: 'תיאור / בית עסק', type: 'text', required: true },
        { id: 'note', label: 'הערה (למה / למי)', type: 'text' },
        { id: 'amount', label: 'סכום', type: 'money', required: true },
        { id: 'kind', label: 'סוג', type: 'status', options: [
          { v: 'הוצאה', color: 'orange' }, { v: 'הכנסה', color: 'green' }
        ] },
        { id: 'category', label: 'קטגוריה', type: 'relation', table: 'categories' },
        { id: 'count', label: 'איך לספור', type: 'select', options: ['רגיל', 'לא נספר', 'חייבים לנו', 'החזר שקיבלנו'] },
        { id: 'owed_by', label: 'ממי / בשביל מה (לחייבים לנו)', type: 'text' },
        { id: 'month_shift', label: 'שייך לחודש', type: 'select', options: ['לפי התאריך', 'לחודש הבא', 'לחודש הקודם'] },
        { id: 'date', label: 'תאריך', type: 'date', required: true },
        { id: 'source', label: 'הגיע מ', type: 'select', options: ['וואטסאפ', 'בנק', 'כרטיס אשראי', 'צילום קבלה', 'טלפון', 'ידני'] },
        { id: 'who', label: 'מי', type: 'select', options: ['אני', 'אשתי'] },
        { id: 'receipt', label: 'צילום קבלה', type: 'photo' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'yearly', label: 'מעגל השנה', item: 'הוצאה שנתית', gender: 'f', icon: 'calendar',
      title: 'name', subtitle: 'season', status: 'kind', date: 'when', money: 'expected',
      fields: [
        { id: 'name', label: 'מה', type: 'text', required: true },
        { id: 'kind', label: 'סוג', type: 'status', options: [
          { v: 'הוצאה', color: 'orange' }, { v: 'הכנסה', color: 'green' }
        ] },
        { id: 'season', label: 'תקופה', type: 'select', options: ['תשרי', 'חנוכה', 'ט"ו בשבט', 'פורים', 'פסח', 'ל"ג בעומר', 'שבועות', 'קיץ', 'חורף', 'כל השנה'] },
        { id: 'when', label: 'מתי בערך', type: 'date' },
        { id: 'expected', label: 'סכום צפוי', type: 'money' },
        { id: 'target', label: 'היעד שלנו', type: 'money' },
        { id: 'saved', label: 'כבר שמנו בצד', type: 'money' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'categories', label: 'קטגוריות ותקציב', item: 'קטגוריה', gender: 'f', icon: 'list',
      title: 'name', subtitle: 'group', money: 'target',
      fields: [
        { id: 'name', label: 'שם הקטגוריה', type: 'text', required: true },
        { id: 'group', label: 'קבוצה', type: 'select', required: true, options: ['הכנסות', ...EXP] },
        { id: 'now', label: 'הסכום היום (לחודש)', type: 'money' },
        { id: 'target', label: 'היעד החדש שלנו', type: 'money' },
        { id: 'priority', label: 'סדר עדיפות', type: 'select', options: ['גבוה', 'בינוני', 'נמוך'] },
        { id: 'keywords', label: 'מילים לזיהוי אוטומטי', type: 'text' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'debts', label: 'חובות והלוואות', item: 'חוב', gender: 'm', icon: 'file',
      title: 'lender', subtitle: 'kindOf', status: 'urgency', date: 'due', money: 'payment',
      fields: [
        { id: 'lender', label: 'שם הגמ"ח / בנק / חברת אשראי', type: 'text', required: true },
        { id: 'kindOf', label: 'סוג', type: 'select', options: ['גמ"ח', 'הלוואה בבנק', 'כרטיס אשראי', 'שיקים דחויים', 'פיגור בתשלום', 'אחר'] },
        { id: 'original', label: 'סכום ההלוואה המקורי', type: 'money' },
        { id: 'payment', label: 'כל תשלום (לחודש)', type: 'money' },
        { id: 'left', label: 'תשלומים שנותרו', type: 'number' },
        { id: 'currency', label: 'מטבע', type: 'select', options: ['שקל', 'דולר'] },
        { id: 'due', label: 'מועד פירעון', type: 'date' },
        { id: 'urgency', label: 'רמת דחיפות', type: 'status', options: [
          { v: 'דחוף', color: 'red' }, { v: 'רגיל', color: 'yellow' }, { v: 'נסגר', color: 'green', done: true }
        ] },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'assets', label: 'נכסים וחסכונות', item: 'נכס', gender: 'm', icon: 'star',
      title: 'name', subtitle: 'type', money: 'value', date: 'updated',
      fields: [
        { id: 'name', label: 'שם', type: 'text', required: true },
        { id: 'type', label: 'סוג', type: 'select', options: ['דירה', 'קרן השתלמות', 'גמל / פנסיה', 'חיסכון בגמ"ח', 'עו"ש בזכות', 'רכב', 'מישהו חייב לנו', 'אחר'] },
        { id: 'value', label: 'שווי היום', type: 'money' },
        { id: 'updated', label: 'עודכן בתאריך', type: 'date' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'goals', label: 'יעדי חיסכון', item: 'יעד', gender: 'm', icon: 'star',
      title: 'name', date: 'by', money: 'target',
      fields: [
        { id: 'name', label: 'על מה חוסכים', type: 'text', required: true },
        { id: 'target', label: 'כמה צריך', type: 'money', required: true },
        { id: 'saved', label: 'כמה כבר יש', type: 'money' },
        { id: 'by', label: 'עד מתי', type: 'date' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'insurance', label: 'ביטוחים', item: 'ביטוח', gender: 'm', icon: 'shield',
      title: 'name', subtitle: 'kind', date: 'renew', money: 'monthly',
      fields: [
        { id: 'name', label: 'שם הביטוח או החברה', type: 'text', required: true },
        { id: 'kind', label: 'סוג', type: 'select', options: ['בריאות', 'חיים', 'רכב', 'דירה', 'משכנתא', 'תאונות אישיות', 'אחר'] },
        { id: 'monthly', label: 'כמה משלמים בחודש', type: 'money' },
        { id: 'renew', label: 'מתי מתחדש', type: 'date' },
        { id: 'bank', label: 'השם כמו שהוא מופיע בבנק', type: 'text' },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    },
    {
      id: 'reminders', label: 'תזכורות', item: 'תזכורת', gender: 'f', icon: 'bell',
      title: 'name', subtitle: 'repeat', date: 'date',
      fields: [
        { id: 'name', label: 'מה להזכיר', type: 'text', required: true },
        { id: 'date', label: 'מתי', type: 'date', required: true },
        { id: 'repeat', label: 'כל כמה זמן', type: 'select', options: ['פעם אחת', 'כל שבוע', 'כל חודש', 'כל חודשיים', 'כל שנה'] },
        { id: 'notes', label: 'הערות', type: 'longtext' }
      ]
    }
  ],

  dashboard: {
    kpis: [
      { label: 'הוצאות החודש', table: 'tx', sum: 'amount', where: { kind: 'הוצאה' }, period: 'month' },
      { label: 'הכנסות החודש', table: 'tx', sum: 'amount', where: { kind: 'הכנסה' }, period: 'month' }
    ],
    upcoming: { table: 'yearly', field: 'when', days: 120 }
  },

  automations: [
    { label: 'בוט בוואטסאפ: שולחים צילום קבלה או כותבים "סופר 250", והתנועה נכנסת לאפליקציה מסווגת. עונה רק לשני המספרים שלכם', status: 'בהמשך' },
    { label: 'חיבור לבנק פאגי, לישראכרט ולוויזה: כל בוקר המחשב מושך את התנועות החדשות. הסיסמה נשמרת מוצפנת רק במחשב שלך', status: 'בהמשך' },
    { label: 'סיווג אוטומטי: "שופרסל" הולך לסופר, "חברת חשמל" לחשמל. האפליקציה לומדת מכל תיקון שלכם', status: 'פעיל' },
    { label: 'התראה בוואטסאפ כשקטגוריה מגיעה ל-80% מהתקציב של החודש', status: 'בהמשך' },
    { label: 'תזכורת חודש לפני כל חג: כמה צריך לשים בצד', status: 'בהמשך' },
    { label: 'ייבוא קובץ תנועות מהבנק או מהאשראי בגרירה, למקרה שהחיבור האוטומטי לא עבד', status: 'בהמשך' }
  ],

  screensNote: 'כמה נשאר להוציא החודש · הכנסות מול הוצאות · כמה נשאר בכל קטגוריה · חגים והוצאות שנתיות שמגיעות, וכמה לשים בצד כל חודש',
  extraScreens: [
    { label: 'תקציב חודשי', desc: 'כמו "תמונת מצב חודשית" באקסל: לכל קטגוריה הסכום היום, היעד ומה יצא בפועל, וסיכום עם החזרי חובות והוצאות שנתיות. אפשר לדפדף בין חודשים' }
  ],
  securityTitle: 'בוט, בנק ואבטחה',
  securityNotes: [
    { t: 'הסיסמה של הבנק לא יוצאת מהמחשב שלך', d: 'היא נשמרת מוצפנת בכספת של Windows. החיבור לבנק רץ מהמחשב שלך, ושולח לאפליקציה רק סכום, תאריך ושם בית העסק.' },
    { t: 'הבוט עונה רק לכם', d: 'כל הודעה ממספר שאינו שלך או של אשתך נזרקת בלי תשובה.' },
    { t: 'הנתונים פרטיים', d: 'כניסה לאפליקציה רק עם המייל שלכם. צילומי הקבלות נשמרים בתיקייה סגורה, ולא בקישור פתוח.' },
    { t: 'שירותים חינמיים', d: 'האפליקציה, השמירה בענן והבוט חינמיים. צריך רק כרטיס סים זול למספר של הבוט.' }
  ],

  publicForms: [],

  samples: {
    categories: [
      // הכנסות (מהאקסל)
      { id: 'c-inc1', name: 'משכורת שלי', group: 'הכנסות' },
      { id: 'c-inc2', name: 'הכנסה נוספת', group: 'הכנסות' },
      { id: 'c-inc3', name: 'מלגה', group: 'הכנסות' },
      { id: 'c-inc4', name: 'משכורת אשתי', group: 'הכנסות' },
      { id: 'c-inc5', name: 'קצבת ילדים', group: 'הכנסות', keywords: 'ביטוח לאומי' },
      { id: 'c-inc6', name: 'סיוע בשכר דירה', group: 'הכנסות' },
      // הוצאות קבועות
      { id: 'c-rent', name: 'שכר דירה / משכנתא', group: 'הוצאות קבועות', priority: 'גבוה' },
      { id: 'c-ins', name: 'ביטוחים', group: 'הוצאות קבועות', keywords: 'הראל, מגדל, כלל, הפניקס, מנורה' },
      { id: 'c-kupa', name: 'קופת חולים', group: 'הוצאות קבועות', keywords: 'מאוחדת, כללית, מכבי, לאומית' },
      { id: 'c-daycare', name: 'מטפלת / מעונות', group: 'הוצאות קבועות' },
      { id: 'c-subs', name: 'מנויים', group: 'הוצאות קבועות', keywords: 'פנגו, מקווה' },
      // הוצאות משתנות
      { id: 'c-cell', name: 'תקשורת נייד', group: 'הוצאות משתנות', keywords: 'פרטנר, סלקום, פלאפון, גולן, 019' },
      { id: 'c-net', name: 'תקשורת מחשבים', group: 'הוצאות משתנות', keywords: 'בזק, הוט, נטוויז\'ן' },
      { id: 'c-gas', name: 'גז', group: 'הוצאות משתנות', keywords: 'אמישראגז, פזגז, סופרגז' },
      { id: 'c-water', name: 'מים', group: 'הוצאות משתנות', keywords: 'מי ' },
      { id: 'c-elec', name: 'חשמל', group: 'הוצאות משתנות', keywords: 'חברת החשמל, חברת חשמל' },
      // צריכה שוטפת
      { id: 'c-super', name: 'קניות מרוכזות - סופר', group: 'צריכה שוטפת', keywords: 'שופרסל, רמי לוי, אושר עד, יוחננוף, ויקטורי, סופר' },
      { id: 'c-out', name: 'אוכל בחוץ', group: 'צריכה שוטפת', keywords: 'פיצה, מסעדה, קפה' },
      { id: 'c-small', name: 'רכישות קטנות', group: 'צריכה שוטפת' },
      { id: 'c-clothes', name: 'ביגוד והנעלה', group: 'צריכה שוטפת' },
      { id: 'c-cash', name: 'מזומן ללא מעקב', group: 'צריכה שוטפת', keywords: 'משיכת מזומן, כספומט' },
      // מעשרות וצדקה
      { id: 'c-maaser', name: 'מעשר / חומש', group: 'מעשרות וצדקה' },
      { id: 'c-arevim', name: 'ערבים', group: 'מעשרות וצדקה' }
    ],
    tx: [
      { id: 't1', desc: 'שופרסל דיל', amount: 412, kind: 'הוצאה', category: 'c-super', date: '-1d', source: 'וואטסאפ', who: 'אשתי' },
      { id: 't2', desc: 'רמי לוי', amount: 538, kind: 'הוצאה', category: 'c-super', date: '-1d', source: 'כרטיס אשראי', who: 'אני' },
      { id: 't3', desc: 'חברת החשמל', amount: 268, kind: 'הוצאה', category: 'c-elec', date: 'today', source: 'בנק' },
      { id: 't4', desc: 'פיצה בעיר', amount: 96, kind: 'הוצאה', category: 'c-out', date: 'today', source: 'וואטסאפ', who: 'אני' },
      { id: 't5', desc: 'שכר דירה', amount: 4700, kind: 'הוצאה', category: 'c-rent', date: '-1d', source: 'בנק' },
      { id: 't6', desc: 'משכורת', amount: 5600, kind: 'הכנסה', category: 'c-inc4', date: '-1d', source: 'בנק' },
      { id: 't7', desc: 'נעליים לילדים', amount: 389, kind: 'הוצאה', category: 'c-clothes', date: '-1d', source: 'וואטסאפ', who: 'אשתי' },
      { id: 't8', desc: 'העברה בביט', amount: 150, kind: 'הוצאה', date: 'today', source: 'בנק' }
    ],
    yearly: [
      { id: 'y1', name: 'דמי חנוכה ומסיבות', kind: 'הוצאה', season: 'חנוכה', when: '+12d' },
      { id: 'y2', name: 'תחפושות ומשלוחי מנות', kind: 'הוצאה', season: 'פורים', when: '+100d' },
      { id: 'y3', name: 'אוכל, ביגוד ונקיון לפסח', kind: 'הוצאה', season: 'פסח', when: '+130d' },
      { id: 'y4', name: 'ביטוח רכב ודירה', kind: 'הוצאה', season: 'כל השנה' },
      { id: 'y5', name: 'קייטנות וחופשת הקיץ', kind: 'הוצאה', season: 'קיץ', when: '+230d' },
      { id: 'y6', name: 'ביגוד חורף', kind: 'הוצאה', season: 'חורף', when: '+330d' },
      { id: 'y7', name: 'מקומות בבית הכנסת, ארבעת המינים וסוכה', kind: 'הוצאה', season: 'תשרי', when: '+290d' },
      { id: 'y8', name: 'משכורת 13 / הבראה', kind: 'הכנסה', season: 'קיץ' }
    ],
    debts: [],
    assets: []
  }
};
