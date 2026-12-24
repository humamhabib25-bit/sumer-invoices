/* نموذج فاتورة البيع وقائمة الشراء (نفس المكوّن) */
let D = null;
const blankLine = () => ({ item: '', company: '', qty: '', bonus: '', price: '', sale: '' });
function newDoc(k) { const L = db[PARTY[k].docs]; return { k, id: '', no: k === 'c' ? String(nextNo(L, db.settings.start)) : '', party: '', date: today(), time: nowTime(), type: 'Sale', pay: 'Postponed', cashier: db.settings.cashier, seller: '', discount: '', note: '', lines: [blankLine(), blankLine(), blankLine()] }; }
function docToForm(k, v) {
  const lines = [];
  v.rows.forEach(r => {
    const p = lines[lines.length - 1], bonus = k === 'c' && isBonus(r);
    if (bonus && p && p._main && !p.bonus && p.itemId === r.itemId && oldNorm(p.company) === oldNorm(r.company)) { p.bonus = String(nz(r.qty)); return; }
    lines.push({ item: r.item, company: nz(r.company), qty: bonus ? '' : String(nz(r.qty)), bonus: bonus ? String(nz(r.qty)) : (r.bonus ? String(r.bonus) : ''), price: bonus ? '' : String(nz(r.price)), sale: r.sale ? String(r.sale) : '', itemId: r.itemId, _main: !bonus });
  });
  return { k, id: v.id, no: String(nz(v.no)), party: v[PARTY[k].name], date: v.date, time: v.time || '', type: v.type || 'Sale', pay: v.pay || 'Postponed', cashier: nz(v.cashier), seller: nz(v.seller), discount: v.discount ? String(v.discount) : '', note: nz(v.note), lines };
}
/* كل سطر يصير سطر مبيع + سطر بونص تحته، مثل القائمة الأصلية */
function formRows(d) {
  const rows = [];
  d.lines.forEach(l => {
    const item = l.item.trim(); if (!item) return; const it = findItem(item), base = { item, company: l.company.trim(), itemId: it ? it.id : '' };
    if (d.k === 's') { rows.push(Object.assign(base, { qty: n0(l.qty), bonus: n0(l.bonus), price: n0(l.price), sale: n0(l.sale) || '' })); return; }
    if (n0(l.qty)) rows.push(Object.assign({}, base, { qty: n0(l.qty), price: n0(l.price) }));
    if (n0(l.bonus)) rows.push(Object.assign({}, base, { qty: n0(l.bonus), price: '' }));
  });
  return rows;
}
function formDoc(d) {
  const P = PARTY[d.k], p = d.party.trim() ? findParty(d.k, d.party) : null, old = d.id ? db[P.docs].find(x => x.id === d.id) : null;
  const v = Object.assign({}, old, { id: d.id || uid(d.k === 'c' ? 'v' : 'b'), no: d.k === 'c' ? n0(d.no) : d.no.trim(), date: d.date, time: d.time || '00:00', type: d.type, pay: d.pay, discount: n0(d.discount) || '', note: d.note.trim(), rows: formRows(d) });
  if (d.k === 'c') { v.cashier = d.cashier.trim(); v.seller = d.seller.trim(); }
  v[P.id] = p ? p.id : ''; v[P.name] = p ? p.name : d.party.trim().replace(/\s+/g, ' '); return v;
}
const inNum = (f, val, label, extra) => `<input type="text" inputmode="decimal" data-num data-l="${f}" value="${esc(val)}" aria-label="${label}" ${extra || ''}>`;
function lineHtml(l, i) {
  const s = D.k === 's';
  return `<div class="ln" data-i="${i}"><span class="k">${i + 1}</span><label class="c-it"><span>المادة</span>${combo('i', l.item, 'data-l="item" aria-label="المادة"')}</label><label class="c-co"><span>الشركة</span><input type="text" data-l="company" value="${esc(l.company)}" aria-label="الشركة"></label><label class="c-q"><span>العدد</span>${inNum('qty', l.qty, 'العدد')}</label><label class="c-b"><span>البونص</span>${inNum('bonus', l.bonus, 'البونص')}</label><label class="c-p"><span>${s ? 'سعر الشراء' : 'السعر'}</span>${inNum('price', l.price, 'السعر')}</label>${s ? `<label class="c-s"><span>سعر البيع</span>${inNum('sale', l.sale, 'سعر البيع')}</label>` : ''}<output></output><button type="button" class="x" data-act="delLine" data-arg="${i}" aria-label="حذف السطر">×</button><p class="hint"></p></div>`;
}
function docForm(k, id) {
  const s = k === 's', P = PARTY[k];
  if (id) { const v = db[P.docs].find(x => x.id === id); if (!v) return PAGES[s ? 'purchases' : 'invoices'](''); if (!D || D.id !== id || D.k !== k) D = docToForm(k, v); }
  else if (!D || D.id || D.k !== k) { D = newDoc(k); if (!s) { try { const x = JSON.parse(localStorage.getItem(KEY_DRAFT)); if (x && x.lines) { D = Object.assign(D, x, { no: D.no, id: '' }); } } catch (e) { } } }
  const f = (n, l, h, c) => `<label class="fld ${c || ''}"><span>${l}</span>${h}</label>`, opt = (v, list) => list.map(o => `<option value="${o[0]}"${v === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('');
  return {
    title: id ? (s ? 'تعديل قائمة شراء' : 'تعديل فاتورة ' + D.no) : (s ? 'قائمة شراء جديدة' : 'فاتورة بيع جديدة'), back: s ? ['purchases', 'قوائم الشراء'] : null,
    actions: btn(id ? 'إلغاء التعديل' : 'تفريغ', 'clearDoc'),
    html: `<div class="${s ? 'buy' : ''}" id="doc"><div class="form">
      ${f('', s ? 'المجهز' : 'الزبون', combo(k, D.party, 'data-d="party"') + '<p class="hint" id="partyHint"></p>', 'w2')}
      ${f('', s ? 'رقم قائمة المجهز' : 'رقم الفاتورة', `<input type="text" ${s ? '' : 'inputmode="numeric"'} data-d="no" value="${esc(D.no)}">`)}${f('', 'التاريخ', `<input type="date" data-d="date" value="${D.date}">`)}
      ${f('', 'النوع', `<select data-d="type">${opt(D.type, s ? [['Sale', 'شراء'], ['Return', 'إرجاع للمجهز']] : [['Sale', 'بيع'], ['Return', 'إرجاع من الزبون']])}</select>`)}${f('', 'الدفع', `<select data-d="pay">${opt(D.pay, [['Postponed', 'آجل (على الحساب)'], ['Cash', 'نقدي']])}</select>`)}
      ${f('', 'الوقت', `<input type="time" data-d="time" value="${D.time}">`)}${s ? '' : f('', 'اسم البائع', `<input type="text" data-d="seller" value="${esc(D.seller)}">`)}</div>
      <div class="lines"><div class="lh"><span>#</span><span>المادة</span><span>الشركة</span><span>العدد</span><span>البونص</span><span>${s ? 'سعر الشراء' : 'السعر'}</span>${s ? '<span>سعر البيع</span>' : ''}<span>المجموع</span><span></span></div><div id="lines">${D.lines.map(lineHtml).join('')}</div></div>
      <p>${btn('إضافة مادة', 'addLine')}</p>
      <div class="sumup"><div class="form">${f('', 'الخصم', `<input type="text" inputmode="decimal" data-num data-d="discount" value="${esc(D.discount)}">`)}${s ? '' : f('', 'الكاشير', `<input type="text" data-d="cashier" value="${esc(D.cashier)}">`)}${f('', 'ملاحظة', `<input type="text" data-d="note" value="${esc(D.note)}">`)}</div><table class="pl" id="docSum"></table></div>
      <p class="err" id="docErr" hidden></p>
      <div class="save"><span class="live" id="live"></span>${btn('حفظ', 'saveDoc', '', 'main')}${s ? '' : btn('حفظ و PDF', 'saveDoc', 'pdf')}</div></div>`,
    after: live
  };
}
function live() {
  if (!$('doc')) return; const s = D.k === 's', v = formDoc(D), c = calc(v.rows, v.discount), P = PARTY[D.k], when = at(v);
  [...$('lines').children].forEach((el, i) => {
    const l = D.lines[i], q = n0(l.qty), p = n0(l.price), it = l.item.trim() ? findItem(l.item) : null; el.querySelector('output').textContent = q && p ? fmt(q * p) : '';
    let h = '', bad = false;
    if (it && !s && D.type === 'Sale') {
      const cost = costAt(it.id, when), st = stockOf(it.id), old = D.id ? db.invoices.find(x => x.id === D.id).rows.reduce((t, r) => t + (r.itemId === it.id ? n0(r.qty) : 0), 0) : 0, want = q + n0(l.bonus);
      if (st !== null && want > st + old) { h = 'الموجود بالمخزن ' + fmt(st + old) + ' فقط'; bad = true; }
      if (cost !== null && p && q) { const real = p * q / want; if (real < cost - 0.5) { h += (h ? '، و' : '') + 'السعر بعد البونص ' + fmt(real) + ' أقل من الكلفة ' + fmt(cost); bad = true; } }
    }
    if (it && s && q && p) { const w = q + n0(l.bonus), real = p * q / w; h = n0(l.bonus) ? 'كلفة القطعة بعد البونص ' + fmt(real) : ''; if (n0(l.sale) && n0(l.sale) < real) { h = 'سعر البيع أقل من الكلفة ' + fmt(real); bad = true; } }
    const e = el.querySelector('.hint'); e.textContent = h; e.className = 'hint' + (bad ? ' due' : '');
  });
  const pid = v[P.id], owe = v.pay === 'Postponed' ? sgn(v) * c.after : 0, L = pid ? ledger(D.k, pid, { exclude: D.id }).bal : 0;
  $('partyHint').textContent = !D.party.trim() ? '' : pid ? (s ? 'علينا ' : 'الدين الحالي ') + money(balance(D.k, pid)) : (P.one + ' جديد، ينضاف عند الحفظ');
  $('docSum').innerHTML = `<tr><td>عدد القطع</td><td>${fmt(c.qty)}</td></tr><tr><td>المجموع</td><td>${money(c.total)}</td></tr>${c.disc ? `<tr><td>الخصم</td><td>${money(c.disc)}</td></tr>` : ''}<tr class="sum"><td>الصافي</td><td>${money(c.after)}</td></tr>${D.party.trim() ? `<tr><td>${s ? 'المطلوب منا بعد القائمة' : 'رصيد الزبون بعد الفاتورة'}</td><td>${money(L + owe)}</td></tr>` : ''}`;
  $('live').innerHTML = `<small>الصافي</small>${money(c.after)}`;
  if (!D.id && !s) { try { if (D.party || D.lines.some(l => l.item)) localStorage.setItem(KEY_DRAFT, JSON.stringify(D)); else localStorage.removeItem(KEY_DRAFT); } catch (e) { } }
}
const dropDraft = () => { try { localStorage.removeItem(KEY_DRAFT); } catch (e) { } };
PAGES.sale = id => docForm('c', id); PAGES.buy = id => docForm('s', id);
ACT.addLine = () => { D.lines.push(blankLine()); $('lines').insertAdjacentHTML('beforeend', lineHtml(D.lines[D.lines.length - 1], D.lines.length - 1)); $('lines').lastElementChild.querySelector('input').focus(); };
ACT.delLine = i => { D.lines.splice(+i, 1); if (!D.lines.length) D.lines.push(blankLine()); $('lines').innerHTML = D.lines.map(lineHtml).join(''); live(); };
ACT.clearDoc = () => { const k = D.k, id = D.id, leave = () => { D = null; if (id) go((k === 'c' ? 'invoice/' : 'purchase/') + id); else { if (k === 'c') dropDraft(); render(); } }; if (!id && !D.lines.some(l => l.item) && !D.party) return leave(); confirmBox(id ? 'إلغاء التعديل' : 'تفريغ الفاتورة', id ? 'التعديلات اللي ما انحفظت راح تنلغي. الفاتورة الأصلية تبقى مثل ما هي.' : 'راح تنمسح المواد المكتوبة بهذا النموذج.', id ? 'إلغاء التعديل' : 'تفريغ', leave); };
function docError(m, el) { $('docErr').textContent = m; $('docErr').hidden = !m; document.querySelectorAll('#doc [aria-invalid]').forEach(e => e.removeAttribute('aria-invalid')); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } }
function checkDoc() {
  const q = s => document.querySelector('#doc ' + s), s = D.k === 's', ln = (i, f) => q(`.ln[data-i="${i}"] [data-l="${f}"]`), bad = x => isNaN(num(x)) || n0(x) < 0;
  if (!D.party.trim()) return ['اكتب اسم ' + PARTY[D.k].the + '.', q('[data-d=party]')];
  if (!s) { const n = num(D.no); if (!n || isNaN(n) || n < 0) return ['رقم الفاتورة لازم يكون رقم.', q('[data-d=no]')]; if (db.invoices.some(x => +x.no === n && x.id !== D.id)) return ['رقم الفاتورة ' + n + ' مستخدم بفاتورة ثانية.', q('[data-d=no]')]; }
  if (!D.date) return ['حدد تاريخ الفاتورة.', q('[data-d=date]')];
  let any = 0;
  for (let i = 0; i < D.lines.length; i++) {
    const l = D.lines[i], has = l.qty || l.bonus || l.price; if (!l.item.trim()) { if (has) return ['السطر ' + (i + 1) + ' بيه أرقام بدون اسم مادة.', ln(i, 'item')]; continue; } any++;
    for (const f of ['qty', 'bonus', 'price', 'sale']) if (bad(l[f])) return ['الرقم بالسطر ' + (i + 1) + ' غير صحيح.', ln(i, f)];
    if (!n0(l.qty) && !n0(l.bonus)) return ['اكتب العدد بالسطر ' + (i + 1) + '.', ln(i, 'qty')];
    if (n0(l.qty) && !n0(l.price)) return ['السطر ' + (i + 1) + ' بدون سعر. إذا المادة مجانية اكتب العدد بخانة البونص.', ln(i, 'price')];
  }
  if (!any) return ['أضف مادة وحدة على الأقل.', ln(0, 'item')];
  if (bad(D.discount)) return ['الخصم غير صحيح.', q('[data-d=discount]')];
  const c = calc(formRows(D), D.discount); if (c.disc > c.total) return ['الخصم أكبر من مجموع الفاتورة.', q('[data-d=discount]')];
}
ACT.saveDoc = pdf => {
  if (sync()) say2('انقرأ آخر تحديث من نافذة ثانية'); if (D.id && !db[PARTY[D.k].docs].some(x => x.id === D.id)) return docError('هذه الفاتورة انحذفت من نافذة ثانية.');
  const e = checkDoc(); if (e) return docError(...e); docError('');
  const k = D.k, P = PARTY[k]; let v;
  const ok = mutate(() => {
    ensureParty(k, D.party); D.lines.forEach(l => { if (!l.item.trim()) return; const it = ensureItem(l.item, l.company.trim()); if (l.company.trim()) it.company = l.company.trim(); const p = k === 'c' ? (D.type === 'Sale' ? n0(l.price) : 0) : n0(l.sale); if (p) it.price = p; });
    v = formDoc(D); ver++; if (k === 'c') v.balance = balanceAt('c', v); const L = db[P.docs], i = L.findIndex(x => x.id === v.id); if (i >= 0) L[i] = v; else L.push(v);
  });
  if (!ok) return; if (k === 'c' && !D.id) dropDraft(); D = null; go((k === 'c' ? 'invoice/' : 'purchase/') + v.id); say2('انحفظت'); if (pdf) output('فاتورة ' + v.no + ' ' + v.customer, invoicePages(v));
};
