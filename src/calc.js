/* الحسابات. كل رقم يُشتق من الحركات نفسها، وما نعتمد على رصيد مخزّن. */
let _c = { v: -1 };
function memo(key, fn) { if (_c.v !== ver) _c = { v: ver }; if (!(key in _c)) _c[key] = fn(); return _c[key]; }

const isBonus = r => n0(r.price) === 0;
const rowTotal = r => (r.price === '' || r.qty === '') ? '' : n0(r.qty) * n0(r.price);
function calc(rows, disc) {
  let total = 0, qty = 0;
  rows.forEach(r => { total += n0(rowTotal(r)); qty += n0(r.qty) + n0(r.bonus); });
  const d = n0(disc); return { total, qty, disc: d, after: total - d };
}
const docNet = v => calc(v.rows, v.discount).after;
const sgn = v => v.type === 'Return' ? -1 : 1;
const at = x => (x.date || '0000-00-00') + ' ' + (x.time || '00:00');

/* كشف الحساب: رصيد سابق، بعدها كل الحركات حسب التاريخ والوقت، مو حسب رقم الفاتورة */
function ledger(k, id, o) {
  const P = PARTY[k], p = getParty(k, id), ex = o && o.exclude, add = o && o.add;
  const L = [];
  const own = memo('own' + k, () => { const m = new Map(), put = t => (v, i) => { if (!m.has(v[P.id])) m.set(v[P.id], []); m.get(v[P.id]).push({ t, x: v, i }); }; db[P.docs].forEach(put('doc')); db[P.pays].forEach(put('pay')); return m; });
  (own.get(id) || []).forEach(e => { if (e.x.id !== ex) L.push(e); });
  if (add) L.push({ t: 'doc', x: add, i: 1e9 });
  L.sort((a, b) => at(a.x) < at(b.x) ? -1 : at(a.x) > at(b.x) ? 1 : a.t !== b.t ? (a.t === 'doc' ? -1 : 1) : (+a.x.no || 0) - (+b.x.no || 0) || a.i - b.i);
  let bal = p ? n0(p.opening) : 0; const rows = [];
  if (bal) rows.push({ t: 'open', debit: bal > 0 ? bal : 0, credit: bal < 0 ? -bal : 0, bal });
  L.forEach(e => {
    let debit = 0, credit = 0, cash = false;
    if (e.t === 'pay') credit = n0(e.x.amount);
    else { const a = docNet(e.x); cash = e.x.pay !== 'Postponed'; if (!cash) { if (sgn(e.x) > 0) debit = a; else credit = a; } }
    bal += debit - credit; rows.push({ t: e.t, x: e.x, debit, credit, bal, cash });
  });
  return { rows, bal };
}
const balance = (k, id) => memo('b' + k + id, () => ledger(k, id).bal);
/* رصيد الحساب مباشرة بعد هذه الفاتورة */
function balanceAt(k, doc, exclude) {
  const saved = !exclude && memo('L' + k + doc[PARTY[k].id], () => new Map(ledger(k, doc[PARTY[k].id]).rows.map(r => [r.x, r.bal])));
  if (saved && saved.has(doc)) return saved.get(doc);
  const L = ledger(k, doc[PARTY[k].id], { exclude: exclude || doc.id, add: doc });
  const r = L.rows.find(r => r.x === doc); return r ? r.bal : L.bal;
}
/* التسديدات تغطي الأقدم أولاً، والباقي ينحسب عمره */
function aging(k, id) {
  return memo('a' + k + id, () => {
    const term = n0(db.settings.termDays) || 45, L = ledger(k, id).rows, debts = []; let credit = 0;
    L.forEach(r => { if (r.debit > 0) debts.push({ left: r.debit, x: r.x, date: r.x ? r.x.date : '' }); credit += r.credit; });
    for (const d of debts) { const u = Math.min(credit, d.left); d.left -= u; credit -= u; }
    let overdue = 0, old = 0, oldest = null; const open = debts.filter(d => d.left > 0.5);
    open.forEach(d => { if (!d.x) { old += d.left; return; } const late = daysBetween(addDays(d.date, term), today()); d.late = late; if (late > 0) { overdue += d.left; if (oldest === null || late > oldest) oldest = late; } });
    return { open, overdue, old, days: oldest || 0 };
  });
}

/* ---------- الكلفة ---------- */
/* سعر شراء القطعة = صافي القائمة على (العدد + البونص). نأخذ آخر سعر قبل تاريخ البيع، وإذا ماكو فأول سعر معروف */
function costMap() {
  return memo('cost', () => {
    const m = new Map(), put = (id, e) => { if (!m.has(id)) m.set(id, []); m.get(id).push(e); };
    db.items.forEach(i => i.costLog.forEach(c => put(i.id, { at: c.date + ' ' + (c.time || '00:00'), cost: n0(c.cost), man: true })));
    db.purchases.forEach(v => {
      if (sgn(v) < 0) return; const c = calc(v.rows, v.discount), f = c.total ? c.after / c.total : 1, by = {};
      v.rows.forEach(r => { if (!r.itemId) return; const o = by[r.itemId] || (by[r.itemId] = { q: 0, t: 0 }); o.q += n0(r.qty) + n0(r.bonus); o.t += n0(rowTotal(r)) * f; });
      Object.keys(by).forEach(id => { if (by[id].q > 0 && by[id].t > 0) put(id, { at: at(v), cost: by[id].t / by[id].q }); });
    });
    m.forEach(a => a.sort((x, y) => x.at < y.at ? -1 : x.at > y.at ? 1 : 0)); return m;
  });
}
function costAt(id, when) { const a = costMap().get(id); if (!a || !a.length) return null; let r = a[0]; for (const e of a) { if (e.at <= when) r = e; else break; } return r.cost; }
const costNow = id => costAt(id, '9999');

/* ---------- المخزون: يبدأ من الجرد، أو من أول قائمة شراء ---------- */
function stockMap() {
  return memo('stock', () => {
    const base = new Map(), q = new Map();
    db.items.forEach(i => { if (i.stockBase) base.set(i.id, { at: at(i.stockBase), qty: n0(i.stockBase.qty), count: true }); });
    db.purchases.forEach(v => v.rows.forEach(r => { if (!r.itemId) return; const b = base.get(r.itemId); if (!b) base.set(r.itemId, { at: at(v), qty: 0 }); else if (!b.count && at(v) < b.at) b.at = at(v); }));
    base.forEach((b, id) => q.set(id, b.qty));
    const mv = (list, dir) => list.forEach(v => v.rows.forEach(r => { const b = base.get(r.itemId); if (!b) return; const t = at(v); if (b.count ? t <= b.at : t < b.at) return; q.set(r.itemId, q.get(r.itemId) + dir * sgn(v) * (n0(r.qty) + n0(r.bonus))); }));
    mv(db.purchases, 1); mv(db.invoices, -1); return q;
  });
}
const stockOf = id => { const m = stockMap(); return m.has(id) ? m.get(id) : null; };

/* ---------- المبيعات والأرباح ---------- */
/* كل سطر بيع: صافي بعد توزيع الخصم، كلفته تشمل البونص، والإرجاع بالسالب */
function saleLines() {
  return memo('lines', () => {
    const out = [];
    db.invoices.forEach(v => {
      const c = calc(v.rows, v.discount), f = c.total ? c.after / c.total : 1, s = sgn(v);
      v.rows.forEach(r => {
        const q = n0(r.qty), cost = r.itemId ? costAt(r.itemId, at(v)) : null, bonus = isBonus(r);
        out.push({ v, r, itemId: r.itemId, date: v.date, cust: v.customerId, net: s * n0(rowTotal(r)) * f, qty: bonus ? 0 : s * q, bonus: bonus ? s * q : 0, cost: cost === null ? null : s * q * cost });
      });
    });
    return out;
  });
}
const inRange = (d, a, b) => (!a || d >= a) && (!b || d <= b);
function sumLines(lines) {
  const o = { sales: 0, known: 0, cogs: 0, profit: 0, qty: 0, bonus: 0, bonusCost: 0, missing: 0 };
  lines.forEach(l => { o.sales += l.net; o.qty += l.qty; o.bonus += l.bonus; if (l.cost === null) { if (l.net || l.bonus) o.missing++; } else { o.known += l.net; o.cogs += l.cost; if (l.bonus) o.bonusCost += l.cost; } });
  o.profit = o.known - o.cogs; o.margin = o.known ? o.profit / o.known : null; o.cover = o.sales ? o.known / o.sales : (o.missing ? 0 : 1); return o;
}
function groupLines(lines, key) { const m = new Map(); lines.forEach(l => { const k = l[key]; if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(l); }); return [...m].map(([id, L]) => Object.assign({ id }, sumLines(L))); }

function stats(a, b) {
  const L = saleLines().filter(l => inRange(l.date, a, b)), s = sumLines(L), inv = db.invoices.filter(v => inRange(v.date, a, b)), pur = db.purchases.filter(v => inRange(v.date, a, b));
  const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
  const sales = inv.filter(v => sgn(v) > 0), rets = inv.filter(v => sgn(v) < 0);
  s.gross = sum(sales, docNet); s.returns = sum(rets, docNet); s.sales = s.gross - s.returns; s.count = sales.length; s.retCount = rets.length;
  s.discounts = sum(sales, v => n0(v.discount)); s.avg = s.count ? s.gross / s.count : 0;
  s.expenses = sum(db.expenses.filter(e => inRange(e.date, a, b)), e => n0(e.amount)); s.net = s.profit - s.expenses;
  s.purchases = sum(pur, v => sgn(v) * docNet(v));
  s.cashSales = sum(inv.filter(v => v.pay !== 'Postponed'), v => sgn(v) * docNet(v)); s.creditSales = s.sales - s.cashSales;
  s.collected = sum(db.payments.filter(p => inRange(p.date, a, b)), p => n0(p.amount));
  s.cashPurch = sum(pur.filter(v => v.pay !== 'Postponed'), v => sgn(v) * docNet(v));
  s.paidSup = sum(db.supplierPayments.filter(p => inRange(p.date, a, b)), p => n0(p.amount));
  s.cashIn = s.cashSales + s.collected; s.cashOut = s.cashPurch + s.paidSup + s.expenses; s.lines = L;
  return s;
}
function totals(k) { let owed = 0, credit = 0, overdue = 0; db[PARTY[k].list].forEach(p => { const b = balance(k, p.id); if (b > 0) owed += b; else credit -= b; overdue += aging(k, p.id).overdue; }); return { owed, credit, overdue }; }
function partyInfo(k, id) {
  return memo('i' + k + id, () => {
    const P = PARTY[k], docs = db[P.docs].filter(v => v[P.id] === id), pays = db[P.pays].filter(v => v[P.id] === id);
    const gross = docs.reduce((t, v) => t + (sgn(v) > 0 ? docNet(v) : 0), 0), ret = docs.reduce((t, v) => t + (sgn(v) < 0 ? docNet(v) : 0), 0);
    const last = docs.reduce((m, v) => v.date > m ? v.date : m, ''), lastPay = pays.reduce((m, v) => v.date > m ? v.date : m, '');
    const a = aging(k, id), bal = balance(k, id);
    return { docs, pays, count: docs.length, gross, ret, sales: gross - ret, paid: pays.reduce((t, p) => t + n0(p.amount), 0), last, lastPay, bal, overdue: a.overdue, days: a.days, old: a.old, active: Math.abs(bal) > 0.5 || (last && daysBetween(last, today()) <= (n0(db.settings.activeDays) || 90)) };
  });
}
function itemInfo(id) {
  const m = memo('items', () => new Map(groupLines(saleLines(), 'itemId').map(g => [g.id, g]))), g = m.get(id) || sumLines([]), i = getItem(id), cost = costNow(id), price = n0(i.price);
  return Object.assign({}, g, { cost, price, unit: cost === null || !price ? null : price - cost, unitMargin: cost === null || !price ? null : (price - cost) / price, stock: stockOf(id) });
}

/* ---------- تدقيق ---------- */
function audit() {
  return memo('audit', () => {
    const dup = list => { const m = new Map(); list.forEach(x => { const k = looseName(x.name); if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m.values()].filter(a => a.length > 1); };
    const stale = [];
    db.invoices.forEach(v => { if (v.balance == null) return; const b = balanceAt('c', v); if (Math.abs(b - v.balance) > 0.5) stale.push({ v, now: b }); });
    const pays = new Map(); db.payments.forEach(p => { const k = p.customerId + '|' + p.date + '|' + n0(p.amount); if (!pays.has(k)) pays.set(k, []); pays.get(k).push(p); });
    return { customers: dup(db.customers), suppliers: dup(db.suppliers), items: dup(db.items), stale,
      zero: db.invoices.filter(v => v.rows.some((r, i) => isBonus(r) && n0(r.qty) > 0 && !v.rows.some(q => q !== r && q.itemId === r.itemId && !isBonus(q)))),
      disc: db.invoices.filter(v => { const c = calc(v.rows, v.discount); return c.disc > c.total; }),
      pays: [...pays.values()].filter(a => a.length > 1), noCost: db.items.filter(i => costNow(i.id) === null) };
  });
}
