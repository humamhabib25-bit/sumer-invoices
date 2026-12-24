/* الأحداث والتشغيل */
document.addEventListener('click', e => {
  const s = e.target.closest('[data-seg]'); if (s) { const [k, f] = s.dataset.seg.split('.'); F[k][f] = s.dataset.v; s.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === s)); return refresh(); }
  const a = e.target.closest('[data-act]'); if (a) { if (a.tagName === 'A') e.preventDefault(); return ACT[a.dataset.act](a.dataset.arg || ''); }
  if (e.target.id === 'sheet') return closeSheet(); const l = e.target.closest('a'); if (l && !$('sheet').hidden && l.hash) closeSheet();
  const r = e.target.closest('[data-go]'); if (r && !l) go(r.dataset.go); if (sug && !e.target.closest('.combo')) hideSug();
});
document.addEventListener('submit', e => { e.preventDefault(); if (onSheet) onSheet(); });
let ft; document.addEventListener('input', e => {
  const t = e.target; if (t.dataset.src && document.activeElement === t) showSug(t);
  if (t.dataset.f) { const [k, f] = t.dataset.f.split('.'); F[k][f] = t.value; if (f === 'per') { const c = t.closest('.bar').querySelector('.cust'); if (c) c.hidden = t.value !== 'custom'; } clearTimeout(ft); ft = setTimeout(refresh, f === 'q' ? 160 : 0); return; }
  if (!D || !t.closest('#doc')) return;
  if (t.dataset.d) { D[t.dataset.d] = t.value; live(); }
  else if (t.dataset.l) { D.lines[+t.closest('.ln').dataset.i][t.dataset.l] = t.value; live(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'restore') return restore(t); if (t.dataset.logo) return readLogo(t);
  if (t.dataset.num !== undefined) { const n = num(t.value), bad = n !== '' && (isNaN(n) || n < 0) && t.name !== 'opening' && t.name !== 'stock'; bad ? t.setAttribute('aria-invalid', 'true') : t.removeAttribute('aria-invalid'); if (n !== '' && !isNaN(n)) t.value = fmt(n); }
  if (D && t.dataset.l === 'item') { const row = t.closest('.ln'), l = D.lines[+row.dataset.i], it = findItem(t.value); if (it) { const set = (f, v) => { if (!l[f] && v !== '' && v != null) { l[f] = f === 'company' ? v : fmt(v); row.querySelector(`[data-l=${f}]`).value = l[f]; } }; set('company', it.company); if (D.k === 'c') set('price', it.price); else set('sale', it.price); } live(); }
});
document.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.src) showSug(e.target); else hideSug(); });
document.addEventListener('keydown', e => {
  if (sug && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const b = sug.d.children, n = b.length; if (sug.i >= 0) b[sug.i].classList.remove('on'); sug.i = (sug.i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; b[sug.i].classList.add('on'); b[sug.i].scrollIntoView({ block: 'nearest' }); return; }
  if (e.key === 'Escape') { if (sug) return hideSug(); if (!$('sheet').hidden) return closeSheet(); }
  if (e.key !== 'Enter') return; const t = e.target;
  if (sug && sug.i >= 0) { e.preventDefault(); pick(sug.i); }
  if (t.closest && t.closest('.ln') && t.tagName === 'INPUT') { e.preventDefault(); hideSug(); const a = [...document.querySelectorAll('#lines input')], i = a.indexOf(t); i === a.length - 1 ? ACT.addLine() : a[i + 1].focus(); }
  else if (t.dataset && (t.dataset.go || (t.dataset.act && t.tagName === 'TR'))) t.click();
});
window.addEventListener('hashchange', () => { if (!$('sheet').hidden) closeSheet(); if (!/^#(sale|buy)/.test(location.hash) && D && !D.id) { /* المسودة تبقى */ } else if (D && D.id && !location.hash.endsWith(D.id)) D = null; render(); });
/* نافذة ثانية غيرت البيانات */
const fresh = () => { if (readRaw() !== lastRaw) { loadDb(); if ($('doc')) live(); else if ($('sheet').hidden) render(true); } };
window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) fresh(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); });
window.addEventListener('error', e => { if (e.message) say2('صار خطأ: ' + e.message); });
try {
  loadDb(); render(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => { });
} catch (e) { $('main').innerHTML = '<div class="warn"><p>' + esc(e.message) + '</p></div>'; }
