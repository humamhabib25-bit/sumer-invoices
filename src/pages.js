/* الأقسام */
const link = (k, id, name) => `<a href="#${k === 'c' ? 'customer' : 'supplier'}/${id}">${esc(name)}</a>`;
const docTags = v => [sgn(v) < 0 ? 'إرجاع' : '', v.pay === 'Postponed' ? 'آجل' : 'نقدي'].filter(Boolean).join('، ');
const byNew = (a, b) => at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : (+b.no || 0) - (+a.no || 0);
const sumBy = (L, f) => L.reduce((t, x) => t + f(x), 0);
const match = (q, ...v) => { q = normName(q).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660); return !q || v.some(x => normName(x).includes(q)); };

/* ---------- الرئيسية ---------- */
PAGES.home = () => {
  const t = today(), m = t.slice(0, 7), d = stats(t, t), s = stats(m + '-01', addMonth(m)), C = totals('c'), S = totals('s'), A = audit(), warn = [];
  const issues = A.customers.length + A.items.length + A.suppliers.length + A.stale.length + A.zero.length + A.disc.length + A.pays.length, last = db.settings.lastBackup;
  if (backupFailed) warn.push(['ذاكرة المتصفح ممتلئة، فما انحفظت نسخة تلقائية من بياناتك قبل التحديث. نزّل نسخة احتياطية قبل ما تكمل.', btn('تنزيل نسخة', 'backup', '', 'sm')]);
  else if (db.invoices.length && (!last || daysBetween(last, t) >= 7)) warn.push([last ? 'آخر نسخة احتياطية قبل ' + daysBetween(last, t) + ' يوم.' : 'ما مأخوذة نسخة احتياطية لحد الآن. البيانات محفوظة بهذا الجهاز فقط.', btn('تنزيل نسخة', 'backup', '', 'sm')]);
  if (issues) warn.push(['اكو ' + issues + ' ملاحظة بالحسابات تحتاج مراجعة، مثل أسماء مكررة أو أرصدة انطبعت غلط.', btn('مراجعة', 'go', 'check', 'sm')]);
  if (A.noCost.length) warn.push([A.noCost.length + ' مادة بدون سعر شراء، وما تنحسب أرباحها لحد ما تكتبه.', btn('كتابة الأسعار', 'go', 'costs', 'sm')]);
  const late = db.customers.map(c => ({ c, i: partyInfo('c', c.id) })).filter(x => x.i.overdue > 0.5).sort((a, b) => b.i.overdue - a.i.overdue);
  return {
    title: 'الرئيسية', actions: btn('تسجيل تسديد', 'pay', 'c') + `<a class="b main" href="#sale" style="line-height:26px">فاتورة بيع</a>`,
    html: (warn.length ? `<div class="warns">${warn.map(w => `<div class="warn"><p>${w[0]}</p>${w[1]}</div>`).join('')}</div>` : '')
      + facts([['مبيعات اليوم', money(d.sales)], ['مبيعات الشهر', money(s.sales)], ['ربح الشهر الصافي', money(s.net), cls(-s.net)], ['ديون الزبائن', money(C.owed)], ['ديون علينا', money(S.owed)]])
      + `<div class="two">${sec('ديون متأخرة', table([{ t: 'الزبون', m: 'title', v: x => esc(x.c.name) }, { t: 'التأخير', v: x => x.i.days + ' يوم' }, { t: 'المتأخر', n: 1, m: 'amt', v: x => `<span class="due">${money(x.i.overdue)}</span>` }], late.slice(0, 6), { go: x => 'customer/' + x.c.id, empty: 'ما اكو ديون متأخرة.' }), late.length ? `<a href="#customers" data-act="lateAll">كل المتأخرين (${late.length})</a>` : '')}
      ${sec('آخر الفواتير', table([{ t: 'الزبون', m: 'title', v: v => esc(v.customer) }, { t: 'رقم', v: v => v.no }, { t: 'التاريخ', v: v => dateSlash(v.date) }, { t: 'المبلغ', n: 1, m: 'amt', v: v => money(sgn(v) * docNet(v)) }], db.invoices.slice().sort(byNew).slice(0, 6), { go: v => 'invoice/' + v.id, empty: 'ما اكو فواتير لحد الآن.' }), '<a href="#invoices">كل الفواتير</a>')}</div>`,
    pdf: () => { F.stats.per = 'month'; statsPdf(); }
  };
};
ACT.lateAll = () => { F.customers.show = 'late'; go('customers'); };

/* ---------- فواتير البيع والشراء ---------- */
const docsOf = k => { const P = PARTY[k], f = F[P.docs], [a, b] = range(f); return db[P.docs].filter(v => inRange(v.date, a, b) && match(f.q, v.no, v[P.name], v.note, ...(f.q ? v.rows.map(r => r.item) : [])) && (!f.kind || (f.kind === 'ret' ? sgn(v) < 0 : sgn(v) > 0 && (v.pay === 'Postponed') === (f.kind === 'post')))).sort(byNew); };
PAGES.invoices = () => ({
  title: 'فواتير البيع', actions: '<a class="b main" href="#sale" style="line-height:26px">فاتورة جديدة</a>',
  html: `<div class="bar">${searchBox('invoices', 'رقم الفاتورة أو الزبون أو المادة')}${periodBar('invoices')}</div><div class="bar">${seg('invoices', 'kind', [['', 'الكل'], ['post', 'آجل'], ['cash', 'نقدي'], ['ret', 'إرجاع']])}</div><div id="list"></div>`,
  list: () => { const L = docsOf('c'); return table([{ t: 'رقم', v: v => v.no }, { t: 'الزبون', m: 'title', v: v => esc(v.customer) }, { t: 'التاريخ', v: v => dateSlash(v.date) }, { t: 'النوع', v: docTags }, { t: 'المبلغ', n: 1, m: 'amt', v: v => money(sgn(v) * docNet(v)) }, { t: 'الرصيد بعدها', n: 1, v: v => money(balanceAt('c', v)) }], L, { go: v => 'invoice/' + v.id, limit: 150, foot: ['', 'العدد ' + L.length, '', '', money(sumBy(L, v => sgn(v) * docNet(v))), ''], empty: db.invoices.length ? '' : 'ما اكو فواتير لحد الآن. ابدأ من «فاتورة جديدة».' }); },
  pdf: () => { const L = docsOf('c'), n = sumBy(L, v => sgn(v) * docNet(v)), cash = sumBy(L.filter(v => v.pay !== 'Postponed'), v => sgn(v) * docNet(v)); output('فواتير البيع', reportPages({ title: 'فواتير البيع', sub: rangeText(F.invoices), info: [['عدد الفواتير', L.length], ['المجموع', money(n)], ['آجل', money(n - cash)], ['نقدي', money(cash)]], tables: [{ cols: [{ t: 'رقم', w: 14 }, { t: 'التاريخ', w: 20 }, { t: 'الزبون', w: 50 }, { t: 'النوع', w: 20 }, { t: 'المبلغ', w: 26, n: 1 }, { t: 'الرصيد بعدها', w: 28, n: 1 }], rows: L.map(v => [v.no, dateSlash(v.date), v.customer, docTags(v), money(sgn(v) * docNet(v)), money(balanceAt('c', v))]), total: ['', '', 'المجموع', '', money(n), ''] }] })); }
});
PAGES.invoice = id => {
  const v = db.invoices.find(x => x.id === id); if (!v) return null; const L = sumLines(saleLines().filter(l => l.v === v)), c = calc(v.rows, v.discount);
  return {
    title: 'فاتورة ' + v.no, back: ['invoices', 'فواتير البيع'], actions: btn('حذف', 'delDoc', 'c:' + id, 'del') + `<a class="b" href="#sale/${id}" style="line-height:26px">تعديل</a>`,
    html: facts([['الزبون', link('c', v.customerId, v.customer)], ['الصافي', money(sgn(v) * c.after)], ['الرصيد بعد الفاتورة', money(balanceAt('c', v))], ['الربح', L.missing ? '<small>ناقص سعر شراء ' + L.missing + ' سطر</small>' : money(L.profit), cls(-L.profit)]]) + '<div class="paper" id="paper"></div>',
    after: () => invoicePages(v).then(a => { const p = $('paper'); if (p && route.id === id) a.forEach(x => p.appendChild(x)); }), pdf: () => output('فاتورة ' + v.no + ' ' + v.customer, invoicePages(v))
  };
};
ACT.delDoc = arg => { const [k, id] = arg.split(':'), P = PARTY[k], v = db[P.docs].find(x => x.id === id); confirmBox(k === 'c' ? 'حذف الفاتورة ' + v.no : 'حذف قائمة الشراء', `راح تنحذف نهائياً، ومبلغها ${money(docNet(v))} ينشال من حساب ${esc(v[P.name])}.`, 'حذف نهائي', () => { if (mutate(() => { db[P.docs] = db[P.docs].filter(x => x.id !== id); })) { go(P.docs); say2('انحذفت'); } }); };

PAGES.purchases = () => ({
  title: 'قوائم الشراء', actions: '<a class="b main" href="#buy" style="line-height:26px">قائمة شراء جديدة</a>', html: `<div class="bar">${searchBox('purchases', 'المجهز أو المادة أو رقم القائمة')}${periodBar('purchases')}</div><div id="list"></div>`,
  list: () => { const L = docsOf('s'); return table([{ t: 'المجهز', m: 'title', v: v => esc(v.supplier) }, { t: 'رقم القائمة', v: v => esc(v.no || '—') }, { t: 'التاريخ', v: v => dateSlash(v.date) }, { t: 'النوع', v: docTags }, { t: 'المواد', v: v => v.rows.length }, { t: 'المبلغ', n: 1, m: 'amt', v: v => money(sgn(v) * docNet(v)) }], L, { go: v => 'purchase/' + v.id, limit: 150, foot: ['العدد ' + L.length, '', '', '', '', money(sumBy(L, v => sgn(v) * docNet(v)))], empty: db.purchases.length ? '' : 'سجل بضاعتك الداخلة من هنا. منها ينحسب سعر الشراء والمخزون ودين المجهز.' }); },
  pdf: () => { const L = docsOf('s'), n = sumBy(L, v => sgn(v) * docNet(v)); output('قوائم الشراء', reportPages({ title: 'قوائم الشراء', sub: rangeText(F.purchases), info: [['عدد القوائم', L.length], ['المجموع', money(n)]], tables: [{ cols: [{ t: 'التاريخ', w: 20 }, { t: 'المجهز', w: 50 }, { t: 'رقم القائمة', w: 24 }, { t: 'النوع', w: 20 }, { t: 'المبلغ', w: 28, n: 1 }], rows: L.map(v => [dateSlash(v.date), v.supplier, v.no || '', docTags(v), money(sgn(v) * docNet(v))]), total: ['', 'المجموع', '', '', money(n)] }] })); }
});
PAGES.purchase = id => {
  const v = db.purchases.find(x => x.id === id); if (!v) return null; const c = calc(v.rows, v.discount), f = c.total ? c.after / c.total : 1, unit = r => n0(rowTotal(r)) * f / ((n0(r.qty) + n0(r.bonus)) || 1);
  const cols = [{ t: 'المادة', m: 'title', v: r => esc(r.item) }, { t: 'الشركة', v: r => esc(r.company) }, { t: 'العدد', n: 1, v: r => fmt(r.qty) }, { t: 'البونص', n: 1, v: r => fmt(r.bonus) }, { t: 'سعر الشراء', n: 1, v: r => fmt(r.price) }, { t: 'كلفة القطعة', n: 1, v: r => fmt(unit(r)) }, { t: 'المجموع', n: 1, m: 'amt', v: r => money(rowTotal(r)) }];
  return {
    title: 'قائمة شراء ' + (v.no || ''), back: ['purchases', 'قوائم الشراء'], actions: btn('حذف', 'delDoc', 's:' + id, 'del') + `<a class="b" href="#buy/${id}" style="line-height:26px">تعديل</a>`,
    html: facts([['المجهز', link('s', v.supplierId, v.supplier)], ['التاريخ', dateSlash(v.date) + ` <small>${docTags(v)}</small>`], ['الصافي', money(sgn(v) * c.after) + (c.disc ? ` <small>خصم ${money(c.disc)}</small>` : '')], ['المطلوب منا بعدها', money(balanceAt('s', v))]]) + table(cols, v.rows) + (v.note ? `<p class="note">${esc(v.note)}</p>` : ''),
    pdf: () => output('قائمة شراء ' + v.supplier + ' ' + v.date, reportPages({ title: 'قائمة شراء', sub: (v.no ? 'رقم ' + v.no + '   ' : '') + dateSlash(v.date), info: [['المجهز', v.supplier], ['الصافي', money(sgn(v) * c.after)], ['الخصم', money(c.disc)], ['المطلوب بعدها', money(balanceAt('s', v))]], tables: [{ cols: [{ t: 'المادة', w: 52 }, { t: 'الشركة', w: 24 }, { t: 'العدد', w: 14, n: 1 }, { t: 'البونص', w: 14, n: 1 }, { t: 'السعر', w: 20, n: 1 }, { t: 'كلفة القطعة', w: 22, n: 1 }, { t: 'المجموع', w: 26, n: 1 }], rows: v.rows.map(r => [r.item, r.company, fmt(r.qty), fmt(r.bonus), fmt(r.price), fmt(unit(r)), money(rowTotal(r))]), total: ['المجموع', '', '', '', '', '', money(c.total)] }], note: v.note }))
  };
};

/* ---------- الزبائن والمجهزين ---------- */
const partyRows = k => { const f = F[PARTY[k].list]; return db[PARTY[k].list].map(p => ({ p, i: partyInfo(k, p.id) })).filter(x => match(f.q, x.p.name, x.p.phone) && (f.show === 'all' || (f.show === 'active' ? x.i.active : f.show === 'debt' ? x.i.bal > 0.5 : x.i.overdue > 0.5))).sort((a, b) => f.show === 'late' ? b.i.overdue - a.i.overdue : b.i.bal - a.i.bal || a.p.name.localeCompare(b.p.name, 'ar')); };
function partiesPage(k) {
  const c = k === 'c', P = PARTY[k], f = F[P.list], w = c ? ['الدين الحالي', 'المبيعات', 'المسدد', 'آخر فاتورة'] : ['المطلوب منا', 'المشتريات', 'المدفوع', 'آخر شراء'];
  const T = () => { const L = partyRows(k); return { L, bal: sumBy(L, x => x.i.bal), sales: sumBy(L, x => x.i.sales), paid: sumBy(L, x => x.i.paid), late: sumBy(L, x => x.i.overdue) }; };
  return {
    title: c ? 'الزبائن' : 'المجهزين', actions: btn(c ? 'إضافة زبون' : 'إضافة مجهز', 'party', k + ':', 'main'),
    html: `<div class="bar">${searchBox(P.list, 'الاسم أو الهاتف')}</div><div class="bar">${seg(P.list, 'show', c ? [['active', 'المتعامل وياهم حالياً'], ['debt', 'عليهم دين'], ['late', 'متأخرين'], ['all', 'الكل']] : [['all', 'الكل'], ['debt', 'إلهم مطلوب']])}</div><div id="list"></div>`,
    list: () => { const t = T(); return table([{ t: 'الاسم', m: 'title', v: x => esc(x.p.name) }, { t: 'الهاتف', v: x => esc(x.p.phone) }, { t: w[3], v: x => dateSlash(x.i.last) }, { t: w[1], n: 1, v: x => money(x.i.sales) }, { t: w[2], n: 1, v: x => money(x.i.paid) }, ...(c ? [{ t: 'المتأخر', n: 1, v: x => x.i.overdue > 0.5 ? `<span class="due">${money(x.i.overdue)}</span>` : '' }] : []), { t: w[0], n: 1, m: 'amt', v: x => money(x.i.bal) }], t.L, { go: x => (c ? 'customer/' : 'supplier/') + x.p.id, foot: ['العدد ' + t.L.length, '', '', money(t.sales), money(t.paid), ...(c ? [money(t.late)] : []), money(t.bal)], empty: db[P.list].length ? 'ما اكو نتائج بهذا الاختيار.' : 'ما اكو أسماء لحد الآن. تنضاف تلقائياً ويا أول فاتورة.' }) + (f.show === 'active' && c ? `<p class="note">الحاليين: عليهم رصيد، أو اشتروا خلال آخر ${n0(db.settings.activeDays) || 90} يوم.</p>` : ''); },
    pdf: () => { const t = T(), name = c ? { active: 'الزبائن الحاليين', debt: 'ديون الزبائن', late: 'الديون المتأخرة', all: 'كل الزبائن' }[f.show] : 'المجهزين'; output(name, reportPages({ title: name, sub: dateSlash(today()), info: [['العدد', t.L.length], [w[1], money(t.sales)], [w[2], money(t.paid)], [w[0], money(t.bal)]], tables: [{ cols: [{ t: 'الاسم', w: 46 }, { t: 'الهاتف', w: 24 }, { t: w[3], w: 20 }, { t: w[1], w: 25, n: 1 }, { t: w[2], w: 25, n: 1 }, ...(c ? [{ t: 'المتأخر', w: 22, n: 1 }] : []), { t: w[0], w: 25, n: 1 }], rows: t.L.map(x => [x.p.name, x.p.phone, dateSlash(x.i.last), money(x.i.sales), money(x.i.paid), ...(c ? [x.i.overdue > 0.5 ? money(x.i.overdue) : ''] : []), money(x.i.bal)]), total: ['المجموع', '', '', money(t.sales), money(t.paid), ...(c ? [money(t.late)] : []), money(t.bal)] }] })); }
  };
}
PAGES.customers = () => partiesPage('c'); PAGES.suppliers = () => partiesPage('s');
/* كشف حساب ضمن فترة: ما قبلها ينجمع برصيد مدوّر */
function statement(k, id) {
  const [a, b] = range(F.party), all = ledger(k, id).rows; let open = null; const rows = [];
  all.forEach(r => { if (r.t === 'open') { if (a) open = r.bal; else rows.push(r); return; } if (a && r.x.date < a) { open = r.bal; return; } if (b && r.x.date > b) return; rows.push(r); });
  if (a && open !== null && open) rows.unshift({ t: 'open', debit: 0, credit: 0, bal: open, moved: true });
  return { rows, debit: sumBy(rows, r => r.debit), credit: sumBy(rows, r => r.credit), bal: rows.length ? rows[rows.length - 1].bal : open || 0 };
}
const rowName = (k, r) => r.t === 'open' ? (r.moved ? 'رصيد مدوّر' : 'رصيد سابق') : r.t === 'pay' ? (k === 'c' ? 'تسديد، وصل ' : 'دفع، وصل ') + r.x.no : (k === 'c' ? (sgn(r.x) < 0 ? 'إرجاع ' : 'فاتورة ') : (sgn(r.x) < 0 ? 'إرجاع ' : 'قائمة شراء ')) + nz(r.x.no) + (r.cash ? ' (نقدي ' + money(docNet(r.x)) + ')' : '');
function partyPage(k, id) {
  const p = getParty(k, id); if (!p) return null; const c = k === 'c', i = partyInfo(k, id), pr = c ? sumLines(saleLines().filter(l => l.cust === id)) : null;
  const top = c ? groupLines(saleLines().filter(l => l.cust === id), 'itemId').sort((a, b) => b.sales - a.sales).slice(0, 8) : [];
  return {
    title: p.name, back: c ? ['customers', 'الزبائن'] : ['suppliers', 'المجهزين'], actions: btn('تعديل', 'party', k + ':' + id) + btn(c ? 'تسجيل تسديد' : 'تسجيل دفع', 'pay', k + ':' + id, 'main'),
    html: facts([[c ? 'الدين الحالي' : 'المطلوب منا', money(i.bal), cls(i.bal)], [c ? 'مجموع المبيعات' : 'مجموع المشتريات', money(i.sales) + (i.ret ? ` <small>بعد إرجاع ${money(i.ret)}</small>` : '')], [c ? 'المسدد' : 'المدفوع', money(i.paid)], ['المتأخر', money(i.overdue) + (i.days ? ` <small>${i.days} يوم</small>` : ''), i.overdue > 0.5 ? 'due' : ''], c ? ['الربح منه', pr.missing && !pr.known ? '<small>ناقص أسعار الشراء</small>' : money(pr.profit) + (pr.missing ? ' <small>تقريبي</small>' : ''), cls(-pr.profit)] : null])
      + `<p class="note">${[p.phone ? `هاتف <a href="tel:${esc(p.phone)}"><bdi dir="ltr">${esc(p.phone)}</bdi></a>` : '', i.count + ' ' + (c ? 'فاتورة' : 'قائمة'), i.last ? 'آخرها ' + dateSlash(i.last) : '', i.lastPay ? 'آخر تسديد ' + dateSlash(i.lastPay) : 'ما مسجل أي تسديد', p.note ? esc(p.note) : ''].filter(Boolean).join('، ')}</p>`
      + sec('كشف الحساب', `<div class="bar">${periodBar('party')}</div><div id="list"></div>`) + (top.length ? sec('أكثر المواد اللي يشتريها', table([{ t: 'المادة', m: 'title', v: g => esc(getItem(g.id).name) }, { t: 'العدد', n: 1, v: g => fmt(g.qty) }, { t: 'البونص', n: 1, v: g => fmt(g.bonus) }, { t: 'المبلغ', n: 1, m: 'amt', v: g => money(g.sales) }], top, { go: g => 'item/' + g.id })) : ''),
    list: () => { const s = statement(k, id); return table([{ t: 'التاريخ', v: r => r.x ? dateSlash(r.x.date) : '' }, { t: 'الحركة', m: 'title', v: r => esc(rowName(k, r)) }, { t: c ? 'عليه' : 'إله', n: 1, v: r => r.debit ? money(r.debit) : '' }, { t: c ? 'سدد' : 'دفعنا', n: 1, v: r => r.credit ? money(r.credit) : '' }, { t: 'الرصيد', n: 1, m: 'amt', v: r => money(r.bal) }], s.rows, { go: r => r.t === 'doc' ? (c ? 'invoice/' : 'purchase/') + r.x.id : '', foot: ['', 'المجموع', money(s.debit), money(s.credit), money(s.bal)], empty: 'ما اكو حركات بهذه الفترة.' }); },
    pdf: () => { const s = statement(k, id); output('كشف حساب ' + p.name, reportPages({ title: 'كشف حساب', sub: rangeText(F.party), info: [[c ? 'الزبون' : 'المجهز', p.name], ['الهاتف', p.phone || '—'], ['الرصيد الحالي', money(i.bal)], ['المتأخر', money(i.overdue)]], tables: [{ cols: [{ t: 'التاريخ', w: 20 }, { t: 'الحركة', w: 56 }, { t: c ? 'عليه' : 'إله', w: 26, n: 1 }, { t: c ? 'سدد' : 'دفعنا', w: 26, n: 1 }, { t: 'الرصيد', w: 28, n: 1 }], rows: s.rows.map(r => [r.x ? dateSlash(r.x.date) : '', rowName(k, r), r.debit ? money(r.debit) : '', r.credit ? money(r.credit) : '', money(r.bal)]), total: ['', 'المجموع', money(s.debit), money(s.credit), money(s.bal)] }] })); }
  };
}
PAGES.customer = id => partyPage('c', id); PAGES.supplier = id => partyPage('s', id);
const val = n => { const e = $('sheet').querySelector(`[name="${n}"]`); return e.type === 'checkbox' ? e.checked : e.value; };
const fi = (n, l, v, o) => { o = o || {}; return `<label class="fld ${o.c || ''}"><span>${l}</span><input name="${n}" type="${o.t || 'text'}" ${o.num ? 'inputmode="decimal" data-num' : ''} value="${esc(o.num && v !== '' ? fmt(v) : v)}" ${o.x || ''}>${o.h ? `<p class="hint">${o.h}</p>` : ''}</label>`; };
ACT.party = arg => {
  const [k, id] = arg.split(':'), P = PARTY[k], p = id ? getParty(k, id) : { name: '', phone: '', opening: '', note: '' }, used = id && partyInfo(k, id).count + partyInfo(k, id).pays.length;
  sheet(id ? 'تعديل ' + p.name : 'إضافة ' + P.one, `<div class="form">${fi('name', 'الاسم', p.name, { c: 'w4', x: 'autofocus' })}${fi('phone', 'الهاتف', nz(p.phone), { t: 'tel' })}${fi('opening', 'الرصيد السابق قبل النظام', p.opening || '', { num: 1 })}${fi('note', 'ملاحظة أو عنوان', nz(p.note), { c: 'w4' })}</div>`, {
    extra: id ? (used ? btn('دمج ويا اسم ثاني', 'merge', k + ':' + id) : btn('حذف', 'delParty', k + ':' + id, 'del')) : '',
    submit: () => {
      const name = val('name').trim().replace(/\s+/g, ' '), op = num(val('opening')); if (!name) return sheetErr('اكتب الاسم.'); if (op !== '' && isNaN(op)) return sheetErr('الرصيد السابق لازم يكون رقم.');
      sync(); const same = db[P.list].find(x => normName(x.name) === normName(name) && x.id !== id); if (same) return sheetErr('الاسم موجود: ' + same.name + '. استخدم الدمج إذا نفسه.');
      const phone = val('phone').trim(), note = val('note').trim(); let nid = id;
      if (mutate(() => { let q = id && getParty(k, id); if (!q) { q = { id: uid(P.pre), name }; db[P.list].push(q); nid = q.id; } if (q.name !== name) renameParty(k, q.id, name); q.name = name; q.phone = phone; q.note = note; q.opening = op || 0; })) { closeSheet(); id ? render(true) : go((k === 'c' ? 'customer/' : 'supplier/') + nid); say2('انحفظ'); }
    }
  });
};
ACT.delParty = arg => { const [k, id] = arg.split(':'), P = PARTY[k]; confirmBox('حذف ' + getParty(k, id).name, 'ما عنده أي فاتورة أو تسديد. راح ينحذف نهائياً.', 'حذف', () => { if (mutate(() => { db[P.list] = db[P.list].filter(x => x.id !== id); })) go(P.list); }); };
ACT.merge = arg => {
  const [k, id, to] = arg.split(':'), it = k === 'i', g = x => it ? getItem(x) : getParty(k, x), a = g(id), fin = b => {
    const m = it ? `كل حركات «${esc(a.name)}» تنتقل إلى «${esc(b.name)}» والاسم الأول ينشال.` : `فواتير وتسديدات «${esc(a.name)}» تنتقل إلى «${esc(b.name)}». الرصيد بعد الدمج: <b>${money(balance(k, a.id) + balance(k, b.id))}</b>.`;
    confirmBox('دمج نهائي', m, 'دمج', () => { if (mutate(() => it ? mergeItem(a.id, b.id) : mergeParty(k, a.id, b.id))) { say2('تم الدمج'); route.p === 'check' ? render(true) : go((it ? 'item/' : k === 'c' ? 'customer/' : 'supplier/') + b.id); } });
  };
  if (to) return fin(g(to));
  sheet('دمج ' + a.name, `<p>اختار الاسم اللي يبقى:</p>${combo(k, '', 'name="to"')}`, { ok: 'متابعة', submit: () => { const b = it ? findItem(val('to')) : findParty(k, val('to')); if (!b || b.id === a.id) return sheetErr('اختار اسم ثاني من القائمة.'); fin(b); } });
};

/* ---------- المواد ---------- */
const itemRows = () => db.items.map(i => ({ i, s: itemInfo(i.id) })).filter(x => match(F.items.q, x.i.name, x.i.company) && ({ all: 1, nocost: x.s.cost === null, low: x.s.stock !== null && x.s.stock <= n0(x.i.min), loss: x.s.unit !== null && x.s.unit < 0 || x.s.profit < -0.5 })[F.items.show]).sort((a, b) => a.i.name.localeCompare(b.i.name));
PAGES.items = () => ({
  title: 'المواد والأسعار', actions: btn('إضافة مادة', 'item', '', 'main'), html: `<div class="bar">${searchBox('items', 'اسم المادة أو الشركة')}</div><div class="bar">${seg('items', 'show', [['all', 'الكل'], ['low', 'كمية قليلة'], ['loss', 'خسرانة'], ['nocost', 'بدون سعر شراء']])}${audit().noCost.length ? btn('كتابة أسعار الشراء', 'go', 'costs') : ''}</div><div id="list"></div>`,
  list: () => { const L = itemRows(); return table([{ t: 'المادة', m: 'title', v: x => esc(x.i.name) + `<small>${esc(x.i.company)}</small>` }, { t: 'سعر الشراء', n: 1, v: x => x.s.cost === null ? '—' : fmt(x.s.cost) }, { t: 'سعر البيع', n: 1, v: x => fmt(x.i.price) }, { t: 'ربح القطعة', n: 1, v: x => x.s.unit === null ? '—' : `<span class="${cls(-x.s.unit)}">${fmt(x.s.unit)}</span> <small>${pct(x.s.unitMargin)}</small>` }, { t: 'المباع', n: 1, v: x => fmt(x.s.qty) + (x.s.bonus ? ` <small>+${fmt(x.s.bonus)} بونص</small>` : '') }, { t: 'الموجود', n: 1, v: x => x.s.stock === null ? '—' : `<span class="${x.s.stock <= n0(x.i.min) ? 'due' : ''}">${fmt(x.s.stock)}</span>` }, { t: 'مجموع الربح', n: 1, m: 'amt', v: x => x.s.missing && !x.s.known ? '—' : money(x.s.profit) }], L, { go: x => 'item/' + x.i.id, limit: 200, foot: ['العدد ' + L.length, '', '', '', '', '', money(sumBy(L, x => x.s.profit))], empty: db.items.length ? '' : 'تنضاف المواد تلقائياً من فواتير البيع والشراء.' }); },
  pdf: () => { const L = itemRows(); output('المواد والأسعار', reportPages({ title: 'المواد والأسعار', sub: dateSlash(today()), info: [['عدد المواد', L.length], ['قيمة المخزون بالكلفة', money(sumBy(L, x => Math.max(0, x.s.stock || 0) * (x.s.cost || 0)))], ['مجموع الربح', money(sumBy(L, x => x.s.profit))]], tables: [{ cols: [{ t: 'المادة', w: 48 }, { t: 'الشركة', w: 24 }, { t: 'الشراء', w: 18, n: 1 }, { t: 'البيع', w: 18, n: 1 }, { t: 'ربح القطعة', w: 20, n: 1 }, { t: 'الهامش', w: 14, n: 1 }, { t: 'المباع', w: 14, n: 1 }, { t: 'البونص', w: 14, n: 1 }, { t: 'الموجود', w: 15, n: 1 }, { t: 'الربح', w: 24, n: 1 }], rows: L.map(x => [x.i.name, x.i.company, x.s.cost === null ? '—' : fmt(x.s.cost), fmt(x.i.price), x.s.unit === null ? '—' : fmt(x.s.unit), pct(x.s.unitMargin), fmt(x.s.qty), fmt(x.s.bonus), x.s.stock === null ? '—' : fmt(x.s.stock), x.s.missing && !x.s.known ? '—' : money(x.s.profit)]) }], note: 'الربح محسوب بعد طرح كلفة البونص والخصم.' })); }
});
PAGES.item = id => {
  const i = getItem(id); if (!i) return null; const s = itemInfo(id), mv = [];
  db.purchases.forEach(v => v.rows.forEach(r => { if (r.itemId === id) mv.push({ v, r, k: 's' }); })); db.invoices.forEach(v => v.rows.forEach(r => { if (r.itemId === id) mv.push({ v, r, k: 'c' }); })); mv.sort((a, b) => byNew(a.v, b.v));
  const nm = m => (m.k === 's' ? (sgn(m.v) < 0 ? 'إرجاع إلى ' : 'شراء من ') + m.v.supplier : (sgn(m.v) < 0 ? 'إرجاع من ' : isBonus(m.r) ? 'بونص إلى ' : 'بيع إلى ') + m.v.customer), q = m => (m.k === 's' ? 1 : -1) * sgn(m.v) * (n0(m.r.qty) + n0(m.r.bonus)), sign = n => (n > 0 ? '+' : '') + fmt(n);
  const T = [['سعر الشراء', s.cost === null ? '—' : fmt(s.cost)], ['سعر البيع', fmt(i.price) || '—'], ['ربح القطعة', s.unit === null ? '—' : fmt(s.unit) + '  ' + pct(s.unitMargin)], ['الموجود', s.stock === null ? '—' : fmt(s.stock)]];
  return {
    title: i.name, back: ['items', 'المواد والأسعار'], actions: btn('تعديل', 'item', id, 'main'),
    html: facts([[T[0][0], T[0][1]], [T[1][0], T[1][1]], [T[2][0], s.unit === null ? '—' : `${fmt(s.unit)} <small>${pct(s.unitMargin)}</small>`, s.unit === null ? '' : cls(-s.unit)], ['الموجود', T[3][1], s.stock !== null && s.stock <= n0(i.min) ? 'due' : ''], ['مجموع الربح', s.missing && !s.known ? '—' : money(s.profit), cls(-s.profit)]])
      + `<p class="note">${[i.company ? 'الشركة ' + esc(i.company) : '', 'انباع ' + fmt(s.qty) + ' بمبلغ ' + money(s.sales), s.bonus ? 'بونص ' + fmt(s.bonus) : '', s.stock === null ? 'المخزون ما ينحسب لحد ما تسجل قائمة شراء أو تكتب الموجود من «تعديل»' : ''].filter(Boolean).join('، ')}.</p>`
      + sec('حركة المادة', table([{ t: 'التاريخ', v: m => dateSlash(m.v.date) }, { t: 'الحركة', m: 'title', v: m => esc(nm(m)) }, { t: 'السعر', n: 1, v: m => isBonus(m.r) ? '' : fmt(m.r.price) }, { t: 'العدد', n: 1, m: 'amt', v: m => sign(q(m)) }], mv, { go: m => (m.k === 's' ? 'purchase/' : 'invoice/') + m.v.id, limit: 100 })),
    pdf: () => output('حركة ' + i.name, reportPages({ title: 'حركة مادة', sub: i.name + (i.company ? ' / ' + i.company : ''), info: [...T, ['العدد المباع', fmt(s.qty)], ['البونص', fmt(s.bonus)], ['مبلغ المبيعات', money(s.sales)], ['مجموع الربح', money(s.profit)]], tables: [{ cols: [{ t: 'التاريخ', w: 20 }, { t: 'الحركة', w: 70 }, { t: 'السعر', w: 24, n: 1 }, { t: 'العدد', w: 20, n: 1 }], rows: mv.map(m => [dateSlash(m.v.date), nm(m), isBonus(m.r) ? '' : fmt(m.r.price), sign(q(m))]) }] }))
  };
};
ACT.item = id => {
  const i = id ? getItem(id) : { name: '', company: '', price: '', min: '' }, cost = id ? costNow(id) : null, st = id ? stockOf(id) : null, used = id && (db.invoices.some(v => v.rows.some(r => r.itemId === id)) || db.purchases.some(v => v.rows.some(r => r.itemId === id)));
  const c0 = cost === null ? '' : Math.round(cost * 100) / 100, s0 = st === null ? '' : st;
  sheet(id ? 'تعديل المادة' : 'إضافة مادة', `<div class="form">${fi('name', 'اسم المادة', i.name, { c: 'w4', x: 'autofocus' })}${fi('co', 'الشركة', nz(i.company))}${fi('price', 'سعر البيع', i.price, { num: 1 })}${fi('cost', 'سعر الشراء للقطعة', c0, { num: 1, h: 'يتحدث وحده من قوائم الشراء' })}${fi('stock', 'الموجود هسه (جرد)', s0, { num: 1, h: 'غيّره إذا العدد الفعلي مختلف' })}${fi('min', 'نبهني إذا نزل عن', nz(i.min), { num: 1 })}${id && i.costLog.length ? '<label class="chk w4"><input type="checkbox" name="retro"><span>طبّق سعر الشراء الجديد على المبيعات السابقة أيضاً</span></label>' : ''}</div>`, {
    extra: id ? (used ? btn('دمج ويا مادة ثانية', 'merge', 'i:' + id) : btn('حذف', 'delItem', id, 'del')) : '',
    submit: () => {
      const name = val('name').trim().replace(/\s+/g, ' '), co = val('co').trim(), price = num(val('price')), c = num(val('cost')), s = num(val('stock')), mn = num(val('min')), retro = id && i.costLog.length && val('retro');
      if (!name) return sheetErr('اكتب اسم المادة.'); if ([price, c, mn].some(x => x !== '' && (isNaN(x) || x < 0)) || (s !== '' && isNaN(s))) return sheetErr('اكو رقم غير صحيح.');
      sync(); if (db.items.some(x => x.id !== id && normName(x.name) === normName(name))) return sheetErr('المادة موجودة بنفس الاسم.'); let nid = id;
      if (mutate(() => { let x = id && getItem(id); if (!x) { x = { id: uid('i'), costLog: [] }; db.items.push(x); nid = x.id; } Object.assign(x, { name, company: co, price, min: mn }); if (c !== '' && (c !== c0 || retro)) setCost(x, c, retro); if (s !== '' && s !== s0) x.stockBase = { qty: s, date: today(), time: nowTime() }; })) { closeSheet(); id ? render(true) : go('item/' + nid); say2('انحفظ'); }
    }
  });
};
function setCost(x, c, all) { const e = { cost: c, date: today(), time: nowTime() }; if (all) x.costLog = x.costLog.map(o => Object.assign({}, o, { cost: c })); x.costLog = x.costLog.filter(o => o.date !== e.date); x.costLog.push(e); }
ACT.delItem = id => confirmBox('حذف ' + getItem(id).name, 'ما مستخدمة بأي فاتورة. راح تنحذف نهائياً.', 'حذف', () => { if (mutate(() => { db.items = db.items.filter(x => x.id !== id); })) go('items'); });
PAGES.costs = () => {
  const L = audit().noCost; return {
    title: 'كتابة أسعار الشراء', back: ['items', 'المواد والأسعار'], actions: L.length ? btn('حفظ الأسعار', 'saveCosts', '', 'main') : '',
    html: `<p class="note">اكتب سعر شراء القطعة لكل مادة. السعر ينحسب على المبيعات السابقة حتى تطلع أرباحها. المادة اللي ما تعرف سعرها اتركها فارغة.</p>` + table([{ t: 'المادة', m: 'title', v: i => esc(i.name) + `<small>${esc(i.company)}</small>` }, { t: 'سعر البيع', n: 1, v: i => fmt(i.price) }, { t: 'سعر الشراء', m: 'amt', v: i => `<input type="text" inputmode="decimal" data-num data-cost="${i.id}" style="width:130px" aria-label="سعر شراء ${esc(i.name)}">` }], L, { empty: 'كل المواد إلها سعر شراء.' })
  };
};
ACT.saveCosts = () => { const E = [...document.querySelectorAll('[data-cost]')].filter(e => e.value.trim()), bad = E.find(e => isNaN(num(e.value)) || num(e.value) < 0); if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); return say2('اكو سعر غير صحيح'); } if (!E.length) return say2('ما مكتوب أي سعر'); const V = E.map(e => [e.dataset.cost, num(e.value)]); if (mutate(() => V.forEach(([id, c]) => { const x = getItem(id); if (x) setCost(x, c); }))) { say2('انحفظ ' + V.length + ' سعر'); render(); } };

/* ---------- التسديدات ---------- */
const allPays = () => [...db.payments.map(p => ({ id: 'c:' + p.id, p, k: 'c', name: p.customer })), ...db.supplierPayments.map(p => ({ id: 's:' + p.id, p, k: 's', name: p.supplier }))];
const payRows = () => { const f = F.payments, [a, b] = range(f); return allPays().filter(x => (!f.k || x.k === f.k) && inRange(x.p.date, a, b) && match(f.q, x.name, x.p.no, x.p.note)).sort((a, b) => byNew(a.p, b.p)); };
PAGES.payments = () => ({
  title: 'التسديدات', actions: btn('دفع لمجهز', 'pay', 's') + btn('قبض من زبون', 'pay', 'c', 'main'), html: `<div class="bar">${searchBox('payments', 'الاسم أو رقم الوصل')}${periodBar('payments')}</div><div class="bar">${seg('payments', 'k', [['', 'الكل'], ['c', 'قبض من الزبائن'], ['s', 'دفع للمجهزين']])}</div><div id="list"></div>`,
  list: () => { const L = payRows(), i = sumBy(L.filter(x => x.k === 'c'), x => n0(x.p.amount)), o = sumBy(L.filter(x => x.k === 's'), x => n0(x.p.amount)); return facts([['قبضنا', money(i), 'ok'], ['دفعنا', money(o)], ['الفرق', money(i - o), cls(o - i)]]) + table([{ t: 'الاسم', m: 'title', v: x => esc(x.name) }, { t: 'النوع', v: x => x.k === 'c' ? 'قبض' : 'دفع' }, { t: 'الوصل', v: x => x.p.no }, { t: 'التاريخ', v: x => dateSlash(x.p.date) }, { t: 'ملاحظة', v: x => esc(x.p.note) }, { t: 'المبلغ', n: 1, m: 'amt', v: x => `<span class="${x.k === 'c' ? 'ok' : ''}">${money(x.p.amount)}</span>` }], L, { act: 'payView', limit: 200, empty: 'ما اكو تسديدات بهذه الفترة.' }); },
  pdf: () => { const L = payRows(), i = sumBy(L.filter(x => x.k === 'c'), x => n0(x.p.amount)), o = sumBy(L.filter(x => x.k === 's'), x => n0(x.p.amount)); output('التسديدات', reportPages({ title: 'التسديدات', sub: rangeText(F.payments), info: [['العدد', L.length], ['قبضنا', money(i)], ['دفعنا', money(o)], ['الفرق', money(i - o)]], tables: [{ cols: [{ t: 'التاريخ', w: 20 }, { t: 'النوع', w: 12 }, { t: 'الوصل', w: 14 }, { t: 'الاسم', w: 50 }, { t: 'ملاحظة', w: 44 }, { t: 'المبلغ', w: 26, n: 1 }], rows: L.map(x => [dateSlash(x.p.date), x.k === 'c' ? 'قبض' : 'دفع', x.p.no, x.name, nz(x.p.note), money(x.p.amount)]) }] })); }
});
ACT.payView = arg => { const [k, id] = arg.split(':'), p = db[PARTY[k].pays].find(x => x.id === id); sheet((k === 'c' ? 'وصل قبض ' : 'وصل دفع ') + p.no, facts([[PARTY[k].the, link(k, p[PARTY[k].id], p[PARTY[k].name])], ['المبلغ', money(p.amount)], ['التاريخ', dateSlash(p.date)]]) + (p.note ? `<p>${esc(p.note)}</p>` : '') + `<div class="outs">${btn('وصل PDF', 'payPdf', arg, 'main')}${btn('تعديل', 'pay', k + '::' + id)}${btn('حذف', 'delPay', arg, 'del')}</div>`, { foot: false }); };
ACT.payPdf = arg => { const [k, id] = arg.split(':'), p = db[PARTY[k].pays].find(x => x.id === id); output((k === 'c' ? 'وصل قبض ' : 'وصل دفع ') + p.no + ' ' + p[PARTY[k].name], receiptPages(k, p)); };
ACT.delPay = arg => { const [k, id] = arg.split(':'), P = PARTY[k], p = db[P.pays].find(x => x.id === id); confirmBox('حذف التسديد', `المبلغ ${money(p.amount)} راح يرجع على حساب ${esc(p[P.name])}.`, 'حذف', () => { if (mutate(() => { db[P.pays] = db[P.pays].filter(x => x.id !== id); })) { render(true); say2('انحذف'); } }); };
ACT.pay = arg => {
  const [k, pid, id] = arg.split(':'), P = PARTY[k], old = id ? db[P.pays].find(x => x.id === id) : null, name = old ? old[P.name] : pid ? getParty(k, pid).name : '', base = q => ledger(k, q.id, { exclude: id }).bal;
  const show = () => { const q = findParty(k, val('party')), a = num(val('amt')), h = $('payHint'); if (!val('party').trim()) { h.innerHTML = ''; return; } if (!q) { h.textContent = 'الاسم ما موجود.'; return; } const b = base(q); h.innerHTML = `${k === 'c' ? 'الدين الحالي' : 'المطلوب منا'} <b>${money(b)}</b>${a ? `، ويبقى <b>${money(b - n0(a))}</b>` : ''} ${b > 0 ? btn('كامل المبلغ', 'payAll', b, 'sm') : ''}`; };
  sheet(old ? 'تعديل وصل ' + old.no : k === 'c' ? 'قبض من زبون' : 'دفع لمجهز', `<div class="form"><label class="fld w4"><span>${P.the}</span>${combo(k, name, 'name="party"' + (name ? '' : ' autofocus'))}</label><div class="hint w4" id="payHint"></div>${fi('amt', 'المبلغ', old ? old.amount : '', { num: 1, x: name ? 'autofocus' : '' })}${fi('date', 'التاريخ', old ? old.date : today(), { t: 'date' })}${fi('note', 'ملاحظة', old ? nz(old.note) : '', { c: 'w4' })}</div>`, {
    after: () => { show(); $('sheet').querySelector('form').addEventListener('input', show); },
    submit: () => {
      sync(); const nm = val('party').trim(), q = findParty(k, nm), a = num(val('amt')), date = val('date'), note = val('note').trim();
      if (!nm) return sheetErr('اختار ' + P.the + '.'); if (!q) return sheetErr('ما اكو ' + P.one + ' بهذا الاسم. اختاره من القائمة، أو ضيفه من قسم ' + (k === 'c' ? 'الزبائن' : 'المجهزين') + '.'); if (!a || isNaN(a) || a < 0) return sheetErr('اكتب مبلغ صحيح.'); if (!date) return sheetErr('حدد التاريخ.');
      const doIt = () => { let v; if (mutate(() => { const L = db[P.pays]; v = old ? L.find(x => x.id === id) : { id: uid('r'), no: nextNo(L), time: nowTime() }; if (!v) return false; v[P.id] = q.id; v[P.name] = q.name; v.amount = a; v.date = date; v.note = note; if (!old) L.push(v); })) { closeSheet(); render(true); ACT.payView(k + ':' + v.id); say2('انحفظ التسديد'); } };
      const b = base(q); if (a > b + 0.5) return confirmBox('المبلغ أكثر من الدين', `${k === 'c' ? 'دين' : 'المطلوب لـ'} ${esc(q.name)} هو ${money(b)}، والمبلغ المكتوب ${money(a)}. إذا كملت، يصير ${money(a - b)} رصيد ${k === 'c' ? 'إله' : 'إلنا'}.`, 'تسجيل المبلغ', doIt, 1); doIt();
    }
  });
};
ACT.payAll = b => { const e = $('sheet').querySelector('[name=amt]'); e.value = fmt(b); e.dispatchEvent(new Event('input', { bubbles: true })); };

/* ---------- المصاريف ---------- */
const expRows = () => { const f = F.expenses, [a, b] = range(f); return db.expenses.filter(e => inRange(e.date, a, b) && match(f.q, e.cat, e.note)).sort(byNew); };
const expCats = L => { const m = {}; L.forEach(e => { m[e.cat] = (m[e.cat] || 0) + n0(e.amount); }); return Object.keys(m).map(c => [c, m[c]]).sort((a, b) => b[1] - a[1]); };
PAGES.expenses = () => ({
  title: 'المصاريف', actions: btn('إضافة مصروف', 'expense', '', 'main'), html: `<p class="note">الرواتب والإيجار والنقل والمواد التالفة. تنطرح من الربح بصفحة الإحصائيات. شراء البضاعة ما ينكتب هنا، مكانه قوائم الشراء.</p><div class="bar">${searchBox('expenses', 'النوع أو الملاحظة')}${periodBar('expenses')}</div><div id="list"></div>`,
  list: () => { const L = expRows(); return table([{ t: 'النوع', m: 'title', v: e => esc(e.cat) }, { t: 'التاريخ', v: e => dateSlash(e.date) }, { t: 'ملاحظة', v: e => esc(e.note) }, { t: 'المبلغ', n: 1, m: 'amt', v: e => money(e.amount) }], L, { act: 'expense', foot: ['المجموع', '', '', money(sumBy(L, e => n0(e.amount)))], empty: 'ما اكو مصاريف بهذه الفترة.' }); },
  pdf: () => { const L = expRows(), t = sumBy(L, e => n0(e.amount)); output('المصاريف', reportPages({ title: 'المصاريف', sub: rangeText(F.expenses), info: [['العدد', L.length], ['المجموع', money(t)]], tables: [{ title: 'حسب النوع', cols: [{ t: 'النوع', w: 60 }, { t: 'المبلغ', w: 40, n: 1 }], rows: expCats(L).map(c => [c[0], money(c[1])]) }, { title: 'التفاصيل', cols: [{ t: 'التاريخ', w: 20 }, { t: 'النوع', w: 40 }, { t: 'ملاحظة', w: 60 }, { t: 'المبلغ', w: 28, n: 1 }], rows: L.map(e => [dateSlash(e.date), e.cat, nz(e.note), money(e.amount)]), total: ['', 'المجموع', '', money(t)] }] })); }
});
ACT.expense = id => { const e = id ? db.expenses.find(x => x.id === id) : null; sheet(e ? 'تعديل مصروف' : 'إضافة مصروف', `<div class="form"><label class="fld w4"><span>النوع</span>${combo('e', e ? e.cat : '', 'name="cat" autofocus')}</label>${fi('amt', 'المبلغ', e ? e.amount : '', { num: 1 })}${fi('date', 'التاريخ', e ? e.date : today(), { t: 'date' })}${fi('note', 'ملاحظة', e ? nz(e.note) : '', { c: 'w4' })}</div>`, { extra: e ? btn('حذف', 'delExp', id, 'del') : '', submit: () => { const cat = val('cat').trim(), a = num(val('amt')), date = val('date'), note = val('note').trim(); if (!cat) return sheetErr('اكتب نوع المصروف.'); if (!a || isNaN(a) || a < 0) return sheetErr('اكتب مبلغ صحيح.'); if (!date) return sheetErr('حدد التاريخ.'); if (mutate(() => { let x = id && db.expenses.find(y => y.id === id); if (!x) { x = { id: uid('e'), time: nowTime() }; db.expenses.push(x); } Object.assign(x, { cat, amount: a, date, note }); })) { closeSheet(); render(true); say2('انحفظ'); } } }); };
ACT.delExp = id => confirmBox('حذف المصروف', 'راح ينحذف نهائياً.', 'حذف', () => { if (mutate(() => { db.expenses = db.expenses.filter(x => x.id !== id); })) render(true); });

/* ---------- الإحصائيات ---------- */
function series(a, b) {
  const L = saleLines(); if (!a) { const D0 = L.map(l => l.date).concat(db.expenses.map(e => e.date)).filter(Boolean).sort(); a = D0[0] || today(); } if (!b) b = today(); if (b > today() && a <= today()) b = today();
  const day = daysBetween(a, b) <= 31, keys = [], S = {}; if (day) for (let d = a; d <= b; d = addDays(d, 1)) keys.push(d); else for (let m = a.slice(0, 7); m <= b.slice(0, 7); m = addDays(addMonth(m), 1).slice(0, 7)) keys.push(m);
  keys.forEach(k => { S[k] = { k, sales: 0, profit: 0 }; }); L.forEach(l => { const o = S[day ? l.date : l.date.slice(0, 7)]; if (o && inRange(l.date, a, b)) { o.sales += l.net; if (l.cost !== null) o.profit += l.net - l.cost; } });
  return { day, rows: keys.slice(-36).map(k => S[k]) };
}
function statsData() {
  const [a, b] = range(F.stats), s = stats(a, b), top = (key, g) => groupLines(s.lines, key).map(x => Object.assign(x, { name: (g(x.id) || { name: '' }).name })); let prev = null;
  if (a && b) { const n = F.stats.per; let pa, pb; if (n === 'month' || n === 'last') { pb = addDays(a, -1); pa = pb.slice(0, 7) + '-01'; if (n === 'month') { const d = addDays(pa, +today().slice(8) - 1); if (d < pb) pb = d; } } else if (n === 'year') { const y = +a.slice(0, 4) - 1; pa = y + '-01-01'; pb = y + today().slice(4); if (pb.slice(5) === '02-29') pb = y + '-02-28'; } else { const d = daysBetween(a, b) + 1; pa = addDays(a, -d); pb = addDays(a, -1); } prev = stats(pa, pb); }
  const cust = top('cust', x => getParty('c', x)).sort((x, y) => y.sales - x.sales), items = top('itemId', getItem);
  return { s, prev, cust, best: items.slice().sort((x, y) => y.profit - x.profit || y.sales - x.sales), loss: items.filter(x => x.profit < -0.5).sort((x, y) => x.profit - y.profit), exp: expCats(db.expenses.filter(e => inRange(e.date, a, b))), C: totals('c'), S: totals('s'), stock: sumBy(db.items, i => Math.max(0, stockOf(i.id) || 0) * (costNow(i.id) || 0)) };
}
const change = (n, p) => p > 0 ? (n >= p ? 'أعلى ' : 'أقل ') + pct(Math.abs(n - p) / p) + ' من الفترة السابقة' : '';
const plRows = d => { const s = d.s; return [['المبيعات (' + s.count + ' فاتورة)', s.gross], ['الإرجاعات (' + s.retCount + ')', -s.returns], ['صافي المبيعات', s.sales, 1], ...(s.missing ? [['مبيعات ما معروف سعر شرائها', -(s.sales - s.known)]] : []), ['كلفة البضاعة المباعة', -s.cogs, 0, s.bonusCost ? 'منها بونص ' + money(s.bonusCost) : ''], ['الربح قبل المصاريف', s.profit, 1, s.margin === null ? '' : 'هامش ' + pct(s.margin)], ...d.exp.map(e => [e[0], -e[1]]), [s.net < 0 ? 'الخسارة الصافية' : 'الربح الصافي', s.net, 1]]; };
const cashRows = s => [['بيع نقدي', s.cashSales], ['قبض من الزبائن', s.collected], ['شراء نقدي', -s.cashPurch], ['دفع للمجهزين', -s.paidSup], ['المصاريف', -s.expenses], ['صافي النقد', s.cashIn - s.cashOut, 1]];
const plHtml = R => `<table class="pl">${R.map(r => `<tr class="${r[2] ? 'sum' : ''}"><td>${esc(r[0])}${r[3] ? ` <small>${r[3]}</small>` : ''}</td><td class="${r[2] && r[1] < -0.5 ? 'due' : ''}">${money(r[1])}</td></tr>`).join('')}</table>`;
PAGES.stats = () => ({
  title: 'الإحصائيات والأرباح', html: `<div class="bar">${periodBar('stats')}</div><div id="list"></div>`, pdf: () => statsPdf(),
  list: () => {
    const d = statsData(), s = d.s, q = series(...range(F.stats)), mx = Math.max(1, ...q.rows.map(r => Math.max(r.sales, Math.abs(r.profit)))), step = Math.ceil(q.rows.length / 12), h = v => Math.round(Math.abs(v) / mx * 180);
    const tb = (L, g) => table([{ t: 'الاسم', m: 'title', v: x => esc(x.name) }, { t: 'المبيعات', n: 1, v: x => money(x.sales) }, { t: 'الربح', n: 1, m: 'amt', v: x => x.missing && !x.known ? '—' : `<span class="${x.profit < -0.5 ? 'due' : ''}">${money(x.profit)}</span>` }], L.slice(0, 10), { go: x => g + x.id, empty: 'ما اكو مبيعات بهذه الفترة.' });
    return (s.missing ? `<div class="warn"><p>الربح هنا ناقص: ${s.sales > 0 ? pct(Math.max(0, 1 - s.cover)) + ' من المبيعات' : s.missing + ' سطر مبيع'} لمواد ما مكتوب سعر شرائها.</p>${btn('كتابة الأسعار', 'go', 'costs', 'sm')}</div>` : '')
      + facts([['صافي المبيعات', money(s.sales) + (d.prev && change(s.sales, d.prev.sales) ? `<br><small>${change(s.sales, d.prev.sales)}</small>` : '')], [s.net < 0 ? 'الخسارة الصافية' : 'الربح الصافي', money(s.net), cls(-s.net)], ['المقبوض', money(s.cashIn)], ['معدل الفاتورة', money(s.avg)]])
      + (q.rows.length > 1 ? sec(q.day ? 'المبيعات والربح باليوم' : 'المبيعات والربح بالشهر', `<div class="key"><span><i></i>المبيعات</span><span><i></i>الربح قبل المصاريف</span></div><div class="chart">${q.rows.map(r => `<div title="${r.k}: مبيعات ${money(r.sales)}، ربح ${money(r.profit)}"><i class="${r.sales < 0 ? 'neg' : ''}" style="height:${h(r.sales)}px"></i><i class="${r.profit < 0 ? 'neg' : ''}" style="height:${h(r.profit)}px"></i></div>`).join('')}</div><div class="xl">${q.rows.map((r, i) => i % step ? '' : `<span>${q.day ? +r.k.slice(8) : +r.k.slice(5) + '/' + r.k.slice(2, 4)}</span>`).join('')}</div>`) : '')
      + `<div class="two">${sec('الأرباح والخسائر', plHtml(plRows(d)))}<div>${sec('حركة النقد', plHtml(cashRows(s)))}${sec('الوضع الحالي', plHtml([['ديون الزبائن', d.C.owed], ['منها متأخر', d.C.overdue], ['مطلوب للمجهزين', -d.S.owed], ['قيمة المخزون بالكلفة', d.stock]]))}</div>${sec('أفضل الزبائن', tb(d.cust, 'customer/'))}${sec('أربح المواد', tb(d.best.filter(x => x.profit >= -0.5), 'item/'))}</div>` + (d.loss.length ? sec('مواد انباعت بخسارة', tb(d.loss, 'item/')) : '');
  }
});
function statsPdf() {
  const d = statsData(), s = d.s, two = [{ t: 'البيان', w: 65 }, { t: 'المبلغ', w: 35, n: 1 }], R = a => a.map(r => [r[0] + (r[3] ? '  (' + r[3] + ')' : ''), money(r[1])]), tb = (t, L) => ({ title: t, cols: [{ t: 'الاسم', w: 56 }, { t: 'العدد', w: 16, n: 1 }, { t: 'المبيعات', w: 26, n: 1 }, { t: 'الكلفة', w: 26, n: 1 }, { t: 'الربح', w: 26, n: 1 }], rows: L.map(x => [x.name, fmt(x.qty), money(x.sales), money(x.cogs), x.missing && !x.known ? '—' : money(x.profit)]) });
  const pl = R(plRows(d)), cash = R(cashRows(s)), q = series(...range(F.stats));
  output('تقرير المبيعات والأرباح', reportPages({ title: 'تقرير المبيعات والأرباح', sub: rangeText(F.stats), info: [['صافي المبيعات', money(s.sales)], [s.net < 0 ? 'الخسارة الصافية' : 'الربح الصافي', money(s.net)], ['المقبوض', money(s.cashIn)], ['ديون الزبائن', money(d.C.owed)]], tables: [{ title: 'الأرباح والخسائر', cols: two, rows: pl.slice(0, -1), total: pl[pl.length - 1] }, { title: 'حركة النقد', cols: two, rows: cash.slice(0, -1), total: cash[cash.length - 1] }, ...(q.day ? [] : [{ title: 'حسب الشهر', cols: [{ t: 'الشهر', w: 40 }, { t: 'المبيعات', w: 30, n: 1 }, { t: 'الربح', w: 30, n: 1 }], rows: q.rows.map(r => [r.k.replace('-', '/'), money(r.sales), money(r.profit)]) }]), tb('المبيعات حسب الزبون', d.cust), tb('المبيعات حسب المادة', d.best)], note: s.missing ? 'الربح ناقص لأن ' + s.missing + ' سطر مبيع ما معروف سعر شرائه.' : '' }));
}

/* ---------- التدقيق ---------- */
PAGES.check = () => {
  const A = audit(), pair = (k, L) => L.map(g => { const w = x => k === 'i' ? itemInfo(x.id).qty : partyInfo(k, x.id).count, s = g.slice().sort((a, b) => w(b) - w(a)); return s.slice(1).map(x => `<tr><td>${esc(s[0].name)}<br>${esc(x.name)}</td><td>${k === 'i' ? '' : money(balance(k, s[0].id)) + '<br>' + money(balance(k, x.id))}</td><td>${btn('دمج', 'merge', k + ':' + x.id + ':' + s[0].id, 'sm')}</td></tr>`).join(''); }).join('');
  const dup = (k, t, L) => L.length ? sec(t, `<p class="note">إذا الاسمين لنفس ${k === 'i' ? 'المادة' : 'الشخص'}، ادمجهم. إذا مختلفين اتركهم.</p><table class="pl dup">${pair(k, L)}</table>`) : '';
  const inv = L => table([{ t: 'رقم', v: v => v.no }, { t: 'الزبون', m: 'title', v: v => esc(v.customer) }, { t: 'التاريخ', v: v => dateSlash(v.date) }, { t: 'المبلغ', n: 1, m: 'amt', v: v => money(docNet(v)) }], L, { go: v => 'invoice/' + v.id });
  const html = dup('c', 'أسماء زبائن متشابهة', A.customers) + dup('s', 'أسماء مجهزين متشابهة', A.suppliers) + dup('i', 'أسماء مواد متشابهة', A.items)
    + (A.stale.length ? sec('فواتير انطبعت برصيد غلط', `<p class="note">الرصيد المكتوب على هذه الفواتير وقت طباعتها ما يطابق كشف الحساب. الحساب نفسه صحيح هسه. إذا الزبون عنده الورقة القديمة، دزله PDF جديد.</p>` + table([{ t: 'رقم', v: x => x.v.no }, { t: 'الزبون', m: 'title', v: x => esc(x.v.customer) }, { t: 'التاريخ', v: x => dateSlash(x.v.date) }, { t: 'المطبوع', n: 1, v: x => money(x.v.balance) }, { t: 'الصحيح', n: 1, m: 'amt', v: x => money(x.now) }], A.stale, { go: x => 'invoice/' + x.v.id, limit: 100 }), btn('راجعتها كلها', 'okStale', '', 'sm')) : '')
    + (A.zero.length ? sec('فواتير بيها مادة بدون سعر', '<p class="note">مادة محسوبة صفر وما وياها سطر مبيع. تأكد إنها بونص فعلاً، مو سعر منسي.</p>' + inv(A.zero)) : '') + (A.disc.length ? sec('الخصم أكبر من الفاتورة', inv(A.disc)) : '')
    + (A.pays.length ? sec('تسديدات ممكن مسجلة مرتين', '<p class="note">نفس الزبون والمبلغ والتاريخ.</p>' + table([{ t: 'الزبون', m: 'title', v: g => esc(g[0].customer) }, { t: 'التاريخ', v: g => dateSlash(g[0].date) }, { t: 'الوصولات', v: g => g.map(p => p.no).join('، ') }, { t: 'المبلغ', n: 1, m: 'amt', v: g => money(g[0].amount) }], A.pays, { go: g => 'customer/' + g[0].customerId })) : '');
  return { title: 'تدقيق الحسابات', html: html || '<p class="none">الحسابات سليمة، وما اكو شي يحتاج مراجعة.</p>', pdf: () => output('تدقيق الأرصدة', reportPages({ title: 'تدقيق الأرصدة', sub: dateSlash(today()), tables: [{ title: 'أرصدة الزبائن', cols: [{ t: 'الزبون', w: 46 }, { t: 'رصيد سابق', w: 24, n: 1 }, { t: 'فواتير آجلة', w: 26, n: 1 }, { t: 'إرجاع آجل', w: 22, n: 1 }, { t: 'تسديدات', w: 26, n: 1 }, { t: 'الرصيد', w: 26, n: 1 }], rows: db.customers.map(c => { const L = ledger('c', c.id), p = partyInfo('c', c.id).paid, deb = sumBy(L.rows.filter(r => r.t === 'doc'), r => r.debit), cr = sumBy(L.rows.filter(r => r.t === 'doc'), r => r.credit); return [c.name, money(c.opening), money(deb), money(cr), money(p), money(L.bal)]; }) }, ...(A.stale.length ? [{ title: 'فواتير انطبعت برصيد غلط', cols: [{ t: 'رقم', w: 14 }, { t: 'الزبون', w: 50 }, { t: 'التاريخ', w: 20 }, { t: 'المطبوع', w: 28, n: 1 }, { t: 'الصحيح', w: 28, n: 1 }], rows: A.stale.map(x => [x.v.no, x.v.customer, dateSlash(x.v.date), money(x.v.balance), money(x.now)]) }] : [])], note: 'الرصيد = الرصيد السابق + الفواتير الآجلة − الإرجاع الآجل − التسديدات' })) };
};
ACT.okStale = () => { const S = audit().stale.map(x => [x.v.id, x.now]); if (mutate(() => S.forEach(([id, b]) => { const v = db.invoices.find(x => x.id === id); if (v.printedBalance === undefined) v.printedBalance = v.balance; v.balance = b; }))) render(); };

/* ---------- الأقسام (موبايل) والإعدادات ---------- */
PAGES.more = () => ({ title: 'الأقسام', html: NAV.filter(g => g[0]).map(g => `<section class="more"><h2>${g[0]}</h2>${g[1].map(l => `<a href="#${l[0]}">${l[1]}</a>`).join('')}</section>`).join('') });
const SET = [['ar1', 'الاسم بالعربي'], ['ar2', 'السطر الثاني بالعربي'], ['en1', 'الاسم بالإنكليزي'], ['en2', 'السطر الثاني بالإنكليزي'], ['phone', 'الهاتف'], ['cashier', 'الكاشير'], ['cur', 'العملة على الفاتورة'], ['start', 'رقم أول فاتورة'], ['n1', 'ملاحظة أسفل الفاتورة 1'], ['n2', 'ملاحظة أسفل الفاتورة 2'], ['termDays', 'مهلة التسديد بالأيام'], ['activeDays', 'الزبون حالي إذا اشترى خلال (يوم)']];
PAGES.settings = () => {
  const s = db.settings; let before = false; try { before = !!localStorage.getItem(KEY_BEFORE); } catch (e) { }
  return {
    title: 'الإعدادات', actions: btn('حفظ الإعدادات', 'saveSet', '', 'main'),
    html: sec('النسخة الاحتياطية', `<p class="note">البيانات محفوظة بهذا الجهاز وبهذا المتصفح فقط، وكل جهاز حسابه منفصل عن الثاني. ${s.lastBackup ? 'آخر نسخة ' + dateSlash(s.lastBackup) + '.' : 'ما مأخوذة نسخة لحد الآن.'}</p><div class="bar">${btn('تنزيل نسخة احتياطية', 'backup')}<label class="b" style="line-height:26px;cursor:pointer">استرجاع نسخة<input type="file" id="restore" accept=".json,application/json" hidden></label>${before ? btn('نسخة ما قبل التحديث', 'backupOld') : ''}</div>`)
      + sec('بيانات الفاتورة', `<div class="form">${SET.map(x => `<label class="fld ${/^n\d/.test(x[0]) ? 'w2' : ''}"><span>${x[1]}</span><input data-set="${x[0]}" value="${esc(s[x[0]])}" ${/Days|start/.test(x[0]) ? 'inputmode="numeric"' : ''}></label>`).join('')}</div>`)
      + sec('الشعارات', `<p class="note">الشعار الدائري يطلع أيضاً على التقارير والوصولات. صورة PNG بخلفية شفافة أحسن.</p><div class="form">${[['logoAr', 'الشعار العربي'], ['logoMid', 'الشعار الدائري'], ['logoEn', 'الشعار الإنكليزي']].map(l => `<div><span class="hint">${l[1]}</span><div style="height:84px;display:flex;align-items:center">${s[l[0]] ? `<img src="${s[l[0]]}" alt="${l[1]}" style="max-height:80px;max-width:100%">` : '<span class="none">ما مرفوع</span>'}</div><div class="bar"><label class="b sm" style="cursor:pointer;line-height:26px">رفع صورة<input type="file" accept="image/*" data-logo="${l[0]}" hidden></label>${s[l[0]] ? btn('حذف', 'delLogo', l[0], 'sm del') : ''}</div></div>`).join('')}</div>`)
  };
};
ACT.saveSet = () => { const V = {}; let bad = ''; document.querySelectorAll('[data-set]').forEach(e => { const k = e.dataset.set; let v = e.value.trim(); if (/Days|start/.test(k)) { v = num(v); if (!v || isNaN(v) || v < 1) bad = SET.find(x => x[0] === k)[1]; } V[k] = v; }); if (bad) return say2('رقم غير صحيح: ' + bad); if (mutate(() => Object.assign(db.settings, V))) { render(true); say2('انحفظت الإعدادات'); } };
ACT.delLogo = k => confirmBox('حذف الشعار', 'يطلع اسم المذخر مكتوب بدل الصورة.', 'حذف', () => { if (mutate(() => { db.settings[k] = ''; })) render(true); });
function readLogo(inp) { const f = inp.files[0], k = inp.dataset.logo; if (!f) return; const r = new FileReader(); r.onload = e => { const im = new Image(); im.onerror = () => say2('الصورة ما انقرأت'); im.onload = () => { const z = Math.min(1, 600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * z; c.height = im.height * z; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); if (mutate(() => { db.settings[k] = c.toDataURL('image/png'); })) { render(true); say2('انرفع الشعار'); } }; im.src = e.target.result; }; r.readAsDataURL(f); }
const jsonOut = (raw, name, t) => deliver(t, new Blob([raw], { type: 'application/json' }), name);
ACT.backup = () => { sync(); mutate(() => { db.settings.lastBackup = today(); }); render(true); jsonOut(JSON.stringify(db), 'sumer-backup-' + today() + '.json', 'نسخة احتياطية'); };
ACT.backupOld = () => jsonOut(localStorage.getItem(KEY_BEFORE), 'sumer-before-update.json', 'نسخة ما قبل التحديث');
function restore(inp) {
  const f = inp.files[0]; inp.value = ''; if (!f) return; const r = new FileReader(); r.onload = e => {
    let d; try { d = JSON.parse(e.target.result); } catch (_) { } if (!d || !Array.isArray(d.invoices) || !Array.isArray(d.customers)) return say('الملف مو نسخة احتياطية', 'اختار ملف JSON نزلته من هذا النظام. بياناتك الحالية ما تغيرت.');
    confirmBox('استرجاع نسخة', `النسخة بيها ${d.invoices.length} فاتورة و${d.customers.length} زبون. راح تحل محل البيانات الحالية بهذا الجهاز (${db.invoices.length} فاتورة).`, 'استرجاع', () => {
      sync(); try { if (lastRaw) localStorage.setItem(KEY_RESTORE, lastRaw); } catch (_) { return say('ما اكتمل الاسترجاع', 'ما اكو مساحة لحفظ نسخة من بياناتك الحالية. نزّل نسخة احتياطية أولاً.'); }
      const old = db; repair(d); db = d; if (persist()) { D = null; go('home'); say2('تم الاسترجاع'); } else if (db !== old) render();
    });
  }; r.readAsText(f);
}
