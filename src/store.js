/* التخزين والترحيل. المفتاح نفسه من أول نسخة، والتغييرات إضافة حقول فقط. */
const KEY = 'sumer_invoice_db_v1';
const KEY_BEFORE = 'sumer_backup_before_v2';     // نسخة ما قبل هذا التحديث، تنكتب مرة وحدة
const KEY_RESTORE = 'sumer_backup_before_restore';
const KEY_DRAFT = 'sumer_draft_v2';
const DEF_SETTINGS = {
  en1: 'SUMER', en2: 'Drug Store', ar1: 'مذخر سومر', ar2: 'للأدوية والمستلزمات الطبية', phone: '07706179139', cashier: 'مذخر سومر', start: 1, cur: 'ID',
  n1: '** التسديد خلال مدة اقصاها 45 يوم من تاريخ الفاتورة', n2: '** المباع لا يسترجع بعد 10 أيام من تاريخ الفاتورة',
  logoEn: '', logoMid: '', logoAr: '', termDays: 45, activeDays: 90, lastBackup: ''
};
const LISTS = ['invoices', 'customers', 'payments', 'items', 'suppliers', 'purchases', 'supplierPayments', 'expenses'];
let db, lastRaw = null, backupFailed = false, ver = 0;

const stampOf = id => { const m = /^(?:inv|p)(\d{13})$/.exec(id || ''); return m ? +m[1] : 0; };

/* يكمل النواقص بدون ما يمس الموجود. ينفذ بكل تحميل حتى يلحق أي تعديل من نسخة قديمة مفتوحة. */
function repair(d) {
  let changed = false; const ch = () => { changed = true; };
  LISTS.forEach(k => { if (!Array.isArray(d[k])) { d[k] = []; ch(); } });
  const st = d.settings || {}; d.settings = Object.assign({}, DEF_SETTINGS, st);
  if (d.schema !== 2) { d.schema = 2; ch(); }

  const parties = (list, docs, pays, idField, nameField, pre) => {
    const byId = new Map(), byName = new Map();
    list.forEach(c => { if (!c.id) { c.id = uid(pre); ch(); } if (c.opening === undefined) { c.opening = 0; ch(); } byId.set(c.id, c); if (!byName.has(oldNorm(c.name))) byName.set(oldNorm(c.name), c); });
    [...docs, ...pays].forEach(x => {
      let c = byId.get(x[idField]);
      if (!c) {
        c = byName.get(oldNorm(x[nameField]));
        if (!c) { c = { id: uid(pre), name: x[nameField] || 'بدون اسم', phone: '', opening: 0 }; list.push(c); byId.set(c.id, c); byName.set(oldNorm(c.name), c); }
        x[idField] = c.id; ch();
      }
      if (x[nameField] !== c.name) { x[nameField] = c.name; ch(); }
    });
  };
  parties(d.customers, d.invoices, d.payments, 'customerId', 'customer', 'c');
  parties(d.suppliers, d.purchases, d.supplierPayments, 'supplierId', 'supplier', 's');

  const itById = new Map(), itByName = new Map();
  d.items.forEach(i => { if (!i.id) { i.id = uid('i'); ch(); } if (!Array.isArray(i.costLog)) { i.costLog = []; ch(); } itById.set(i.id, i); if (!itByName.has(oldNorm(i.name))) itByName.set(oldNorm(i.name), i); });
  [...d.invoices, ...d.purchases].forEach(v => (v.rows || (v.rows = [])).forEach(r => {
    if (!r.item || itById.has(r.itemId)) return;
    let it = itByName.get(oldNorm(r.item));
    if (!it) { it = { id: uid('i'), name: r.item, company: r.company || '', price: '', costLog: [] }; d.items.push(it); itById.set(it.id, it); itByName.set(oldNorm(it.name), it); }
    if (it.price === '' && r.price !== '' && d.invoices.indexOf(v) >= 0) it.price = r.price;
    r.itemId = it.id; ch();
  }));

  const pay = (list) => {
    let max = list.reduce((m, p) => Math.max(m, +p.no || 0), 0);
    list.forEach(p => {
      if (!p.no) { p.no = ++max; ch(); }
      if (!p.time) { const t = stampOf(p.id), dt = t ? new Date(t) : null; p.time = dt && isoDate(dt) === p.date ? pad(dt.getHours()) + ':' + pad(dt.getMinutes()) : '23:59'; ch(); }
    });
  };
  pay(d.payments); pay(d.supplierPayments);
  return changed;
}

function emptyDb() { return { settings: Object.assign({}, DEF_SETTINGS), invoices: [], customers: [], payments: [], items: [], suppliers: [], purchases: [], supplierPayments: [], expenses: [], schema: 2 }; }
const readRaw = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };

function loadDb() {
  const raw = readRaw(); lastRaw = raw; ver++;
  if (!raw) { db = emptyDb(); return; }
  let d;
  try { d = JSON.parse(raw); } catch (e) {
    // ما نكتب فوق بيانات ما انقرأت
    try { localStorage.setItem(KEY + '_unreadable', raw); } catch (_) { }
    throw new Error('ملف البيانات المحفوظ ما ينقرأ. لا تمسح بيانات المتصفح، وتواصل مع المبرمج.');
  }
  if (d.schema !== 2) {
    let has = null; try { has = localStorage.getItem(KEY_BEFORE); } catch (e) { }
    if (!has) {
      try { localStorage.setItem(KEY_BEFORE, raw); } catch (e) {
        try { const s = JSON.parse(raw); s.settings = Object.assign({}, s.settings, { logoEn: '', logoMid: '', logoAr: '' }); localStorage.setItem(KEY_BEFORE, JSON.stringify(s)); } catch (_) { backupFailed = true; }
      }
    }
  }
  db = d;
  if (repair(db) && !backupFailed) persist();
}

function persist() {
  const s = JSON.stringify(db);
  try { localStorage.setItem(KEY, s); lastRaw = s; ver++; return true; }
  catch (e) {
    if (lastRaw) { db = JSON.parse(lastRaw); repair(db); } ver++;
    say('ما انحفظ', 'ذاكرة المتصفح ممتلئة. التعديل الأخير ما انحفظ، وبياناتك السابقة سليمة. صغّر صور الشعار من الإعدادات وجرب مرة ثانية.');
    return false;
  }
}
/* إذا نافذة ثانية غيرت البيانات نقرأ الأحدث قبل أي حفظ، حتى ما تمسح وحدة شغل الثانية */
function sync() { if (readRaw() !== lastRaw) { loadDb(); return true; } return false; }
function mutate(fn) { sync(); if (fn(db) === false) return false; return persist(); }

/* إيجاد أو إضافة */
const PARTY = {
  c: { list: 'customers', docs: 'invoices', pays: 'payments', id: 'customerId', name: 'customer', one: 'زبون', the: 'الزبون', pre: 'c' },
  s: { list: 'suppliers', docs: 'purchases', pays: 'supplierPayments', id: 'supplierId', name: 'supplier', one: 'مجهز', the: 'المجهز', pre: 's' }
};
const getParty = (k, id) => db[PARTY[k].list].find(x => x.id === id);
const findParty = (k, name) => { const L = db[PARTY[k].list]; return L.find(x => oldNorm(x.name) === oldNorm(name)) || L.find(x => normName(x.name) === normName(name)); };
function ensureParty(k, name) { let p = findParty(k, name); if (!p) { p = { id: uid(PARTY[k].pre), name: name.trim().replace(/\s+/g, ' '), phone: '', opening: 0 }; db[PARTY[k].list].push(p); } return p; }
const getItem = id => db.items.find(x => x.id === id);
const findItem = name => db.items.find(x => oldNorm(x.name) === oldNorm(name)) || db.items.find(x => normName(x.name) === normName(name));
function ensureItem(name, company) { let i = findItem(name); if (!i) { i = { id: uid('i'), name: name.trim().replace(/\s+/g, ' '), company: company || '', price: '', costLog: [] }; db.items.push(i); } return i; }
const nextNo = (list, start) => Math.max(list.reduce((m, x) => Math.max(m, +x.no || 0), 0) + 1, +start || 1);

function renameParty(k, id, name) { const P = PARTY[k], p = getParty(k, id); p.name = name; [...db[P.docs], ...db[P.pays]].forEach(x => { if (x[P.id] === id) x[P.name] = name; }); }
function mergeParty(k, from, to) {
  const P = PARTY[k], a = getParty(k, from), b = getParty(k, to); if (!a || !b || a === b) return false;
  [...db[P.docs], ...db[P.pays]].forEach(x => { if (x[P.id] === from) { x[P.id] = to; x[P.name] = b.name; } });
  b.opening = n0(b.opening) + n0(a.opening); if (!b.phone) b.phone = a.phone || '';
  db[P.list] = db[P.list].filter(x => x !== a);
}
function mergeItem(from, to) {
  const a = getItem(from), b = getItem(to); if (!a || !b || a === b) return false;
  const sa = stockOf(a.id), sb = stockOf(b.id);
  [...db.invoices, ...db.purchases].forEach(v => v.rows.forEach(r => { if (r.itemId === from) r.itemId = to; }));
  b.costLog = [...b.costLog, ...a.costLog].sort((x, y) => x.date < y.date ? -1 : 1);
  if (!b.company) b.company = a.company; if (b.price === '') b.price = a.price;
  if (sa !== null || sb !== null) b.stockBase = { qty: (sa || 0) + (sb || 0), date: today(), time: nowTime() };
  db.items = db.items.filter(x => x !== a);
}
