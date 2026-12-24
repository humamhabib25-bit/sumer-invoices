/* عناصر الواجهة المشتركة */
const PAGES = {}, ACT = {}; let route = { p: 'home', id: '' }, cur = null;
const F = {   // فلاتر كل قسم
  invoices: { q: '', per: 'all', a: '', b: '', kind: '' }, purchases: { q: '', per: 'all', a: '', b: '' }, payments: { q: '', per: 'month', a: '', b: '', k: '' }, expenses: { q: '', per: 'month', a: '', b: '' },
  customers: { q: '', show: 'active' }, suppliers: { q: '', show: 'all' }, items: { q: '', show: 'all' }, stats: { per: 'month', a: '', b: '' }, party: { per: 'all', a: '', b: '' }
};
const PERIODS = [['today', 'اليوم'], ['week', 'آخر 7 أيام'], ['month', 'هذا الشهر'], ['last', 'الشهر الماضي'], ['year', 'هذه السنة'], ['all', 'الكل'], ['custom', 'تاريخ محدد']];
function range(f) {
  const t = today(), y = t.slice(0, 4), m = t.slice(0, 7);
  switch (f.per) {
    case 'today': return [t, t]; case 'week': return [addDays(t, -6), t]; case 'month': return [m + '-01', addMonth(m)]; case 'year': return [y + '-01-01', y + '-12-31'];
    case 'last': { const e = addDays(m + '-01', -1); return [e.slice(0, 7) + '-01', e]; } case 'custom': return [f.a, f.b]; default: return ['', ''];
  }
}
const addMonth = m => { const [y, k] = m.split('-').map(Number); return isoDate(new Date(y, k, 0)); };   // آخر يوم بالشهر
function rangeText(f) { const [a, b] = range(f), n = PERIODS.find(p => p[0] === f.per)[1]; if (f.per === 'all' || (!a && !b)) return 'كل الفترات'; return (f.per === 'custom' ? '' : n + '  ') + (a === b ? dateSlash(a) : (a ? 'من ' + dateSlash(a) : '') + (b ? ' إلى ' + dateSlash(b) : '')); }
const periodBar = key => { const f = F[key]; return `<label class="fld per"><span>الفترة</span><select data-f="${key}.per">${PERIODS.map(p => `<option value="${p[0]}"${f.per === p[0] ? ' selected' : ''}>${p[1]}</option>`).join('')}</select></label><span class="cust"${f.per === 'custom' ? '' : ' hidden'}><label class="fld"><span>من</span><input type="date" data-f="${key}.a" value="${f.a}"></label><label class="fld"><span>إلى</span><input type="date" data-f="${key}.b" value="${f.b}"></label></span>`; };
const searchBox = (key, ph) => `<label class="fld grow"><span>بحث</span><input type="search" data-f="${key}.q" value="${esc(F[key].q)}" placeholder="${ph}"></label>`;
const seg = (key, field, opts) => `<div class="seg" role="group">${opts.map(o => `<button type="button" data-seg="${key}.${field}" data-v="${o[0]}" aria-pressed="${F[key][field] === o[0]}">${o[1]}</button>`).join('')}</div>`;
const btn = (label, act, arg, cls) => `<button type="button" class="b ${cls || ''}" data-act="${act}" data-arg="${esc(arg)}">${label}</button>`;
const cls = n => n > 0.5 ? 'due' : n < -0.5 ? 'ok' : '';

/* جدول: cols = {t, n رقم, m: title|amt|sub|no (مكانه بالموبايل), v: صف=>html} */
function table(cols, rows, o) {
  o = o || {}; if (!rows.length) return `<p class="none">${o.empty || 'ما اكو نتائج.'}</p>`;
  const lim = o.limit && rows.length > o.limit ? o.limit : rows.length;
  return `<table class="t"><thead><tr>${cols.map(c => `<th class="${c.n ? 'n' : ''}">${c.t}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, lim).map(r => { const go = o.go && o.go(r); return `<tr${go ? ` data-go="${go}" tabindex="0"` : ''}${o.act ? ` data-act="${o.act}" data-arg="${esc(r.id)}" tabindex="0"` : ''}>${cols.map(c => `<td class="${c.n ? 'n ' : ''}m-${c.m || 'sub'}" data-l="${c.t}">${c.v(r)}</td>`).join('')}</tr>`; }).join('')}</tbody>${o.foot ? `<tfoot><tr>${o.foot.map((v, i) => `<td class="${cols[i].n ? 'n ' : ''}${v === '' ? 'e' : ''}" data-l="${cols[i].t}">${v}</td>`).join('')}</tr></tfoot>` : ''}</table>${lim < rows.length ? `<p class="none">معروض أول ${lim} من ${rows.length}. ضيّق البحث أو الفترة حتى تشوف الباقي.</p>` : ''}`;
}
const facts = a => `<dl class="facts">${a.filter(Boolean).map(f => `<div><dt>${f[0]}</dt><dd class="${f[2] || ''}">${f[1]}</dd></div>`).join('')}</dl>`;
const sec = (title, html, side) => `<section><h2><span>${title}</span>${side || ''}</h2>${html}</section>`;

/* نوافذ */
let onSheet = null;
function sheet(title, html, o) {
  o = o || {}; onSheet = o.submit || null;
  $('sheet').innerHTML = `<form class="box${o.wide ? ' wide' : ''}" novalidate role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><b>${esc(title)}</b><button type="button" class="x" data-act="closeSheet" aria-label="إغلاق">×</button></header><div class="body">${html}<p class="err" id="sheetErr" hidden></p></div>${o.foot === false ? '' : `<footer>${o.extra || ''}<button class="b main${o.danger ? ' del' : ''}">${o.ok || 'حفظ'}</button></footer>`}</form>`;
  $('sheet').hidden = false; document.body.classList.add('lock'); if (o.after) o.after();
  const f = $('sheet').querySelector('[autofocus]'); if (f && matchMedia('(min-width:861px)').matches) f.focus();
}
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; onSheet = null; document.body.classList.remove('lock'); }
ACT.closeSheet = closeSheet;
const sheetErr = m => { const e = $('sheetErr'); if (e) { e.textContent = m; e.hidden = !m; } return false; };
const say = (t, m) => sheet(t, `<p>${esc(m)}</p>`, { ok: 'تمام', submit: closeSheet });
const confirmBox = (t, m, ok, fn, safe) => sheet(t, `<p>${m}</p>`, { ok, danger: !safe, submit: () => { closeSheet(); fn(); } });
function say2(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); }

function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 60000); }
let out = null;
function deliver(title, blob, name, imgs) {
  let file = null; try { file = new File([blob], name, { type: blob.type }); } catch (e) { }
  const can = !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); out = { blob, name, imgs, file };
  sheet(title, `<div class="outs">${can ? btn('مشاركة (واتساب وغيره)', 'outShare', '', 'main') : ''}${btn('تنزيل على الجهاز', 'outSave', '', can ? '' : 'main')}${imgs ? btn('طباعة على ورق', 'outPrint') : ''}${imgs ? btn('فتح الملف', 'outOpen') : ''}</div>`, { foot: false });
}
ACT.outShare = () => navigator.share({ files: [out.file], title: out.name }).then(closeSheet).catch(e => { if (e && e.name !== 'AbortError') download(out.blob, out.name); });
ACT.outSave = () => { download(out.blob, out.name); closeSheet(); say2('تم التنزيل'); };
ACT.outOpen = () => { const u = URL.createObjectURL(out.blob); if (!window.open(u, '_blank')) location.href = u; };
ACT.outPrint = () => { const p = $('print'); p.innerHTML = out.imgs.map(u => `<img src="${u}" alt="">`).join(''); closeSheet(); Promise.all([...p.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => window.print()); };

/* حقل اختيار مع اقتراحات. يشتغل على سفاري وأندرويد بدون datalist */
const SRC = {
  c: q => db.customers.map(c => ({ n: c.name, s: balance('c', c.id) ? 'الدين ' + money(balance('c', c.id)) : '' })), s: q => db.suppliers.map(c => ({ n: c.name, s: balance('s', c.id) ? 'علينا ' + money(balance('s', c.id)) : '' })),
  i: q => db.items.map(i => { const st = stockOf(i.id); return { n: i.name, s: [i.company, i.price === '' ? '' : money(i.price), st === null ? '' : 'موجود ' + fmt(st)].filter(Boolean).join(' · ') }; }),
  e: q => [...new Set(['رواتب', 'إيجار', 'نقل وتوصيل', 'كهرباء وإنترنت', 'تالف ومنتهي الصلاحية', 'أخرى', ...db.expenses.map(e => e.cat)])].map(n => ({ n, s: '' }))
};
const combo = (src, val, attrs) => `<span class="combo"><input type="text" data-src="${src}" value="${esc(val)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${attrs || ''}></span>`;
let sug = null;
function showSug(inp) {
  const q = normName(inp.value), all = SRC[inp.dataset.src](), L = (q ? all.filter(x => normName(x.n).includes(q)) : all).slice(0, 8);
  hideSug(); if (!L.length || (L.length === 1 && L[0].n === inp.value)) return;
  const d = document.createElement('div'); d.className = 'sug'; d.innerHTML = L.map((x, i) => `<button type="button" tabindex="-1" data-i="${i}"><b>${esc(x.n)}</b><small>${esc(x.s)}</small></button>`).join('');
  d.addEventListener('pointerdown', e => e.preventDefault()); d.addEventListener('mousedown', e => e.preventDefault());
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
  inp.parentNode.appendChild(d); sug = { inp, d, L, i: -1 };
}
function pick(i) { const { inp, L } = sug; inp.value = L[i].n; hideSug(); inp.dispatchEvent(new Event('input', { bubbles: true })); hideSug(); inp.dispatchEvent(new Event('change', { bubbles: true })); }
function hideSug() { if (sug) { sug.d.remove(); sug = null; } }

/* ---------- التنقل ---------- */
const NAV = [['', [['home', 'الرئيسية']]], ['البيع', [['sale', 'فاتورة بيع جديدة'], ['invoices', 'فواتير البيع'], ['customers', 'الزبائن']]], ['الشراء', [['purchases', 'قوائم الشراء'], ['suppliers', 'المجهزين']]], ['المواد', [['items', 'المواد والأسعار']]], ['الحسابات', [['payments', 'التسديدات'], ['expenses', 'المصاريف'], ['stats', 'الإحصائيات والأرباح']]], ['النظام', [['check', 'تدقيق الحسابات'], ['settings', 'الإعدادات']]]];
const PARENT = { invoice: 'invoices', customer: 'customers', supplier: 'suppliers', item: 'items', buy: 'purchases', purchase: 'purchases', costs: 'items' };
const BOTTOM = [['home', 'الرئيسية'], ['invoices', 'الفواتير'], ['sale', '+ بيع'], ['payments', 'التسديدات'], ['more', 'الأقسام']];
const go = h => { if (location.hash === '#' + h) render(); else location.hash = h; };
function render(keep) {
  const [p, ...r] = decodeURIComponent(location.hash.slice(1) || 'home').split('/'); route = { p: PAGES[p] ? p : 'home', id: r.join('/') };
  hideSug(); const y = window.scrollY; cur = PAGES[route.p](route.id) || PAGES.home(''); const act = PARENT[route.p] || route.p;
  document.title = cur.title + ' | مذخر سومر';
  $('side').innerHTML = `<b class="brand">${esc(db.settings.ar1)}</b>` + NAV.map(g => `<div>${g[0] ? `<span>${g[0]}</span>` : ''}${g[1].map(l => `<a href="#${l[0]}"${act === l[0] ? ' aria-current="page"' : ''}>${l[1]}</a>`).join('')}</div>`).join('');
  $('bottom').innerHTML = BOTTOM.map(l => `<a href="#${l[0]}" class="${l[0] === 'sale' ? 'plus' : ''}"${act === l[0] ? ' aria-current="page"' : ''}>${l[1]}</a>`).join('');
  $('head').innerHTML = `<div class="ttl">${cur.back ? `<a class="back" href="#${cur.back[0]}">${cur.back[1]}</a>` : ''}<h1>${esc(cur.title)}</h1></div><div class="acts">${cur.actions || ''}${cur.pdf ? btn('PDF', 'pagePdf') : ''}</div>`;
  $('main').className = 'p-' + route.p; $('main').innerHTML = cur.html; if (cur.list) refresh(); if (cur.after) cur.after(); window.scrollTo(0, keep ? y : 0);
}
function refresh() { if (cur && cur.list && $('list')) $('list').innerHTML = cur.list(); }
ACT.pagePdf = () => cur.pdf && cur.pdf(); ACT.go = a => go(a);
