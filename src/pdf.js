/* PDF بدون إنترنت وبدون مكتبات: كل صفحة ترسم على canvas وتنحفظ داخل ملف PDF */
const PX = 1654, PY = 2339, MM = PX / 210;      // A4 بدقة 200
const F_INV = 'Arial, Tahoma, "Noto Sans Arabic", sans-serif', F_SERIF = '"Times New Roman", Georgia, serif', F_REP = '"IBM Plex Sans Arabic", Tahoma, Arial, sans-serif';
const hasAr = s => /[\u0600-\u06FF]/.test(s);
const loadImg = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

function newPage() {
  const cv = document.createElement('canvas'); cv.width = PX; cv.height = PY;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PX, PY); g.scale(MM, MM); g.textBaseline = 'middle'; g.strokeStyle = '#333'; g.lineWidth = 0.25;
  return { cv, g };
}
function text(g, str, x, y, o) {
  o = o || {}; str = String(nz(str)); if (!str) return;
  let z = o.sz || 3; const fam = o.fam || F_REP, set = () => { g.font = (o.b ? (fam === F_REP ? '600 ' : 'bold ') : '') + z + 'px ' + fam; };
  g.fillStyle = o.col || '#111'; g.direction = o.dir || (hasAr(str) && !/^[A-Za-z]/.test(str) ? 'rtl' : 'ltr'); g.textAlign = o.al || 'center'; set();
  if (o.max) { while (g.measureText(str).width > o.max && z > (o.min || 1.9)) { z -= 0.1; set(); } if (g.measureText(str).width > o.max) { while (str.length > 1 && g.measureText(str + '…').width > o.max) str = str.slice(0, -1); str += '…'; } }
  g.fillText(str, x, y); g.direction = 'ltr';
}
function fitImg(g, img, x, y, w, h) { const s = Math.min(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s; g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }

/* ---------- قائمة البيع: نفس تصميم قائمة سومر الأصلية ---------- */
async function invoicePages(inv) {
  const s = db.settings, c = calc(inv.rows, inv.discount), cur = s.cur || '', bal = balanceAt('c', inv);
  const [iEn, iMid, iAr] = await Promise.all([loadImg(s.logoEn), loadImg(s.logoMid), loadImg(s.logoAr)]);
  const PER = 34, chunks = []; for (let i = 0; i < Math.max(1, inv.rows.length); i += PER) chunks.push(inv.rows.slice(i, i + PER));
  return chunks.map((rows, pi) => {
    const { cv, g } = newPage(), last = pi === chunks.length - 1;
    const T = (str, x, y, o) => text(g, str, x, y, Object.assign({ fam: F_INV, sz: 2.9 }, o));
    const R = (x, y, w, h) => g.strokeRect(x, y, w, h), L = (a, b, d, e) => { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); };
    const X0 = 8, W = 194;
    if (iEn) fitImg(g, iEn, X0, 7, 70, 32); else { T(s.en1, X0 + 36, 20, { sz: 12.5, fam: F_SERIF, max: 70 }); T(s.en2, X0 + 36, 31, { sz: 6.5, fam: F_SERIF, max: 70 }); }
    if (iMid) fitImg(g, iMid, 90, 8, 30, 30); else { g.lineWidth = 0.7; g.beginPath(); g.arc(105, 23, 13, 0, 7); g.stroke(); g.lineWidth = 0.35; g.beginPath(); g.arc(105, 23, 10, 0, 7); g.stroke(); g.lineWidth = 0.25; T('S R', 105, 23.5, { sz: 8, fam: F_SERIF }); }
    if (iAr) fitImg(g, iAr, 124, 7, 78, 32); else { T(s.ar1, 163, 20, { sz: 12, b: true, max: 76 }); T(s.ar2, 163, 31, { sz: 5, max: 76 }); }
    const cw = W / 3, rh = 6; let y = 44;
    R(X0 + cw, y, cw, rh); T('Invoice : ' + inv.type, X0 + cw * 1.5, y + 3); y += rh;
    for (let k = 0; k < 3; k++) { R(X0 + k * cw, y, cw, rh); R(X0 + k * cw, y + rh, cw, rh); }
    T('Customer Name : ' + inv.customer, X0 + 1.5, y + 3, { al: 'left', max: cw - 3 }); T('Invoice No : ' + inv.no, X0 + cw * 1.5, y + 3); T(inv.pay === 'Postponed' ? 'Postponed' : 'Cash', X0 + cw * 2.5, y + 3); y += rh;
    T('Cashier : ' + nz(inv.cashier), X0 + 1.5, y + 3, { al: 'left', max: cw - 3 }); T('Date : ' + dateSlash(inv.date), X0 + cw * 1.5, y + 3); T('Time : ' + time12(inv.time), X0 + cw * 2.5, y + 3); y += rh;
    const xs = [X0];[7, 40, 13, 10, 14, 16].forEach(p => xs.push(xs[xs.length - 1] + W * p / 100));
    const mid = i => (xs[i] + xs[i + 1]) / 2, top = y + 3, bodyTop = top + 6.5, bodyBot = 232, rH = Math.min(6.3, (bodyBot - bodyTop) / Math.max(rows.length, 1)), fs = Math.min(2.9, rH * 0.56);
    g.fillStyle = '#fafafa'; g.fillRect(X0, top, W, 6.5);
    ['No', 'Item', 'Company', 'Qty', 'Price', 'Total'].forEach((h, i) => T(h, mid(i), top + 3.25));
    R(X0, top, W, bodyBot - top); L(X0, bodyTop, X0 + W, bodyTop); for (let i = 1; i < 6; i++) L(xs[i], top, xs[i], bodyBot);
    rows.forEach((r, i) => {
      const cy = bodyTop + rH * i + rH / 2;
      T(pi * PER + i + 1, mid(0), cy, { sz: fs }); T(r.item, mid(1), cy, { sz: fs, max: xs[2] - xs[1] - 2 }); T(r.company, mid(2), cy, { sz: Math.min(2.5, fs), max: xs[3] - xs[2] - 1.5 });
      T(fmt(r.qty), mid(3), cy, { sz: fs }); T(isBonus(r) ? '' : fmt(r.price), mid(4), cy, { sz: fs }); T(isBonus(r) ? '' : fmt(rowTotal(r)), mid(5), cy, { sz: fs });
      L(X0, bodyTop + rH * (i + 1), X0 + W, bodyTop + rH * (i + 1));
    });
    if (chunks.length > 1) T('Page ' + (pi + 1) + ' / ' + chunks.length, 105, 290, { sz: 2.6 });
    if (!last) return cv;
    const sy = bodyBot; R(xs[3], sy, xs[4] - xs[3], 6); R(xs[5], sy, xs[6] - xs[5], 6); T(fmt(c.qty), mid(3), sy + 3); T(fmt(c.total), mid(5), sy + 3);
    const hw = W / 2, fh = 6; let y2 = sy + 9;
    R(X0 + hw, y2, hw, fh); T('Seller Name : ' + nz(inv.seller), X0 + hw * 1.5, y2 + 3, { max: hw - 3 }); y2 += fh;
    R(X0, y2, hw, fh); R(X0 + hw, y2, hw, fh); T('Total : ' + fmt(c.total) + ' ' + cur, X0 + hw / 2, y2 + 3); T('Total Balance : ' + fmt(bal) + ' ' + cur, X0 + hw * 1.5, y2 + 3); y2 += fh;
    R(X0, y2, hw, fh); R(X0, y2 + fh, hw, fh); R(X0 + hw, y2, hw, fh * 2);
    T('Discount : ' + (c.disc ? fmt(c.disc) : '.') + ' ' + cur, X0 + hw / 2, y2 + 3); T('Total after Discount : ' + fmt(c.after) + ' ' + cur, X0 + hw / 2, y2 + fh * 1.5);
    const words = numWords(c.after); g.font = '2.9px ' + F_INV;
    if (g.measureText(words).width < hw - 4) T(words, X0 + hw * 1.5, y2 + fh);
    else { const ws = words.split(' '); let a = '', i = 0; while (i < ws.length && g.measureText((a + ' ' + ws[i]).trim()).width < hw - 4) { a = (a + ' ' + ws[i]).trim(); i++; } T(a, X0 + hw * 1.5, y2 + fh * 0.6); T(ws.slice(i).join(' '), X0 + hw * 1.5, y2 + fh * 1.4, { max: hw - 4 }); }
    y2 += fh * 2; R(X0, y2, W, fh); T('Note : ' + nz(inv.note), X0 + W * 0.45, y2 + 3, { al: 'left', max: W * 0.53 }); y2 += fh;
    T('Phone No. :' + s.phone, X0, y2 + 6, { sz: 2.7, al: 'left' }); T(s.n1, X0 + W, y2 + 6, { al: 'right', max: 120 }); T(s.n2, X0 + W, y2 + 11, { al: 'right', max: 120 });
    return cv;
  });
}

/* ---------- قالب التقارير: rep = {title, sub, info:[[عنوان,قيمة]], tables:[{title, cols:[{t,w,n}], rows, total}], note} ---------- */
async function reportPages(rep) {
  try { await Promise.all([document.fonts.load('400 20px "IBM Plex Sans Arabic"', 'سومر 12'), document.fonts.load('600 20px "IBM Plex Sans Arabic"', 'سومر 12')]); } catch (e) { }
  const s = db.settings, logo = await loadImg(s.logoMid), pages = [], XR = 198, XL = 12, W = XR - XL, BOT = 280; let g, y;
  const INK = '#16202e', BLUE = '#1d3f72', GREY = '#5d6674';
  const start = first => {
    const p = newPage(); g = p.g; pages.push(p);
    if (first) {
      let x = XR; if (logo) { fitImg(g, logo, XR - 16, 10, 16, 16); x = XR - 19; }
      text(g, s.ar1, x, 15, { sz: 5.4, b: true, al: 'right', col: INK, max: 80 }); text(g, s.ar2, x, 22, { sz: 3, al: 'right', col: GREY, max: 80 });
      text(g, rep.title, XL, 15, { sz: 5.4, b: true, al: 'left', col: BLUE, max: 100 }); text(g, rep.sub || '', XL, 22, { sz: 3, al: 'left', col: GREY, max: 100 });
      g.fillStyle = BLUE; g.fillRect(XL, 28, W, 0.6); y = 34;
    } else { text(g, rep.title, XR, 13, { sz: 3.2, b: true, al: 'right', col: GREY }); g.fillStyle = '#c9ced6'; g.fillRect(XL, 17, W, 0.25); y = 22; }
  };
  const need = h => { if (y + h > BOT) { start(false); return true; } return false; };
  start(true);
  if (rep.info && rep.info.length) {
    const n = Math.min(4, rep.info.length), w = W / n;
    rep.info.forEach((it, i) => { const cx = XR - (i % n) * w, ry = y + Math.floor(i / n) * 13; text(g, it[0], cx, ry + 1.5, { sz: 2.8, al: 'right', col: GREY, max: w - 3 }); text(g, it[1], cx, ry + 7, { sz: 4.1, b: true, al: 'right', col: INK, max: w - 3, dir: hasAr(String(it[1])) ? 'rtl' : 'ltr' }); });
    y += Math.ceil(rep.info.length / n) * 13 + 3;
  }
  (rep.tables || []).forEach(t => {
    const sum = t.cols.reduce((a, c) => a + c.w, 0), xs = [XR]; t.cols.forEach(c => xs.push(xs[xs.length - 1] - W * c.w / sum));
    const cell = (v, i, cy, o) => { const c = t.cols[i], w = xs[i] - xs[i + 1] - 2.4; text(g, v, c.n ? xs[i + 1] + 1.2 : xs[i] - 1.2, cy, Object.assign({ sz: 3, al: c.n ? 'left' : 'right', max: w, col: INK, dir: c.n && !hasAr(String(v)) ? 'ltr' : undefined }, o)); };
    const head = () => { g.fillStyle = '#e9edf3'; g.fillRect(XL, y, W, 7.4); t.cols.forEach((c, i) => cell(c.t, i, y + 3.7, { b: true, sz: 2.8, col: BLUE })); y += 7.4; };
    need(t.title ? 26 : 16); if (t.title) { text(g, t.title, XR, y + 4, { sz: 3.8, b: true, al: 'right', col: INK }); y += 9; } head();
    if (!t.rows.length) { text(g, 'لا توجد بيانات', 105, y + 5, { sz: 3, col: GREY }); y += 9; }
    t.rows.forEach(r => { if (need(6.8)) head(); r.forEach((v, i) => cell(v, i, y + 3.4)); g.fillStyle = '#d9dde4'; g.fillRect(XL, y + 6.7, W, 0.15); y += 6.8; });
    if (t.total) { if (need(8)) head(); g.fillStyle = INK; g.fillRect(XL, y, W, 0.35); t.total.forEach((v, i) => cell(v, i, y + 4.2, { b: true })); y += 8; }
    y += 6;
  });
  if (rep.note) rep.note.split('\n').forEach(l => { need(6); text(g, l, XR, y + 2, { sz: 2.8, al: 'right', col: GREY, max: W }); y += 5.5; });
  pages.forEach((p, i) => { text(p.g, dateSlash(today()) + '  ' + time12(nowTime()), XL, 288, { sz: 2.6, al: 'left', col: GREY }); text(p.g, 'صفحة ' + (i + 1) + ' من ' + pages.length, XR, 288, { sz: 2.6, al: 'right', col: GREY }); });
  return pages.map(p => p.cv);
}

/* ---------- وصل قبض / وصل دفع ---------- */
async function receiptPages(k, p) {
  const P = PARTY[k], L = ledger(k, p[P.id]).rows, i = L.findIndex(r => r.x === p || (r.x && r.x.id === p.id)), after = i >= 0 ? L[i].bal : 0, before = after + n0(p.amount);
  const party = getParty(k, p[P.id]), cur = ' د.ع';
  return reportPages({ title: k === 'c' ? 'وصل قبض' : 'وصل دفع', sub: 'رقم الوصل ' + p.no + '   ' + dateSlash(p.date),
    info: [[k === 'c' ? 'استلمنا من' : 'دفعنا إلى', party.name], ['المبلغ', money(p.amount) + cur]],
    tables: [{ cols: [{ t: 'البيان', w: 60 }, { t: 'المبلغ', w: 40, n: 1 }], rows: [['الرصيد قبل التسديد', money(before)], ['المبلغ المسدد', money(p.amount)]], total: ['الرصيد المتبقي', money(after)] }],
    note: (p.note ? 'ملاحظة: ' + p.note + '\n' : '') + 'التوقيع: ............................................' });
}

/* ---------- تجميع الملف ---------- */
function b64bytes(url) { const b = atob(url.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
function buildPDF(jpgs) {
  const enc = new TextEncoder(), parts = [], off = []; let len = 0; const N = jpgs.length, PW = 595.28, PH = 841.89;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }, obj = (n, f) => { off[n] = len; push(n + ' 0 obj\n'); f(); push('\nendobj\n'); };
  push(new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 226, 227, 207, 211, 10]));
  obj(1, () => push('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => push('<</Type/Pages/Kids[' + jpgs.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + ']/Count ' + N + '>>'));
  const cs = 'q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q';
  jpgs.forEach((j, i) => {
    const n = 3 + i * 3;
    obj(n, () => push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + PW + ' ' + PH + ']/Resources<</XObject<</Im0 ' + (n + 2) + ' 0 R>>>>/Contents ' + (n + 1) + ' 0 R>>'));
    obj(n + 1, () => push('<</Length ' + cs.length + '>>\nstream\n' + cs + '\nendstream'));
    obj(n + 2, () => { push('<</Type/XObject/Subtype/Image/Width ' + PX + '/Height ' + PY + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + j.length + '>>\nstream\n'); push(j); push('\nendstream'); });
  });
  const xref = len, M = 3 + N * 3; let x = 'xref\n0 ' + M + '\n0000000000 65535 f \n'; for (let i = 1; i < M; i++) x += String(off[i]).padStart(10, '0') + ' 00000 n \n';
  push(x + 'trailer\n<</Size ' + M + '/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF'); return new Blob(parts, { type: 'application/pdf' });
}
const cleanName = s => s.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
async function output(title, pagesPromise) {
  say2('جارِ تجهيز الملف');
  try {
    const cvs = await pagesPromise, urls = cvs.map(c => { const u = c.toDataURL('image/jpeg', 0.9); c.width = 1; return u; });
    deliver(title, buildPDF(urls.map(b64bytes)), cleanName(title) + '.pdf', urls);
  } catch (e) { say('ما تجهز الملف', e.message); }
}
