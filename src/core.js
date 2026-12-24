/* أدوات عامة: أرقام، تواريخ، نصوص */
const $ = id => document.getElementById(id);
const nz = v => (v === undefined || v === null) ? '' : v;
const esc = s => String(nz(s)).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* يقرأ الأرقام العربية ٠-٩ والفارسية والفواصل. فارغ => '' ، غير صالح => NaN */
function num(v) {
  if (typeof v === 'number') return v;
  let s = String(nz(v)).replace(/[\u200e\u200f\u061c]/g, '').trim();
  if (!s) return '';
  s = s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x06F0)
    .replace(/٫/g, '.').replace(/[,٬،\s]/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}
const n0 = v => { const x = num(v); return x === '' || isNaN(x) ? 0 : x; };
const fmt = n => (n === '' || n == null || isNaN(n)) ? '' : (Number(n) < 0 ? '\u200e' : '') + (Math.round(Number(n) * 100) / 100 || 0).toLocaleString('en-US');
const money = n => { const x = Math.round(Number(n) || 0) || 0; return (x < 0 ? '\u200e' : '') + x.toLocaleString('en-US'); };
const pct = x => (x == null || !isFinite(x)) ? '—' : (x < 0 ? '\u200e' : '') + (Math.round(x * 1000) / 10) + '%';

const pad = n => String(n).padStart(2, '0');
const isoDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());   // توقيت محلي
const today = () => isoDate(new Date());
const nowTime = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoDate(new Date(y, m - 1, d + n)); };
const daysBetween = (a, b) => { const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5); };
const dateSlash = d => d ? d.replace(/-/g, '/') : '';
function time12(t) { if (!t) return ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return pad(h) + ':' + pad(m) + ' ' + ap; }

/* مطابقة الأسماء: oldNorm نفس مطابقة النسخة القديمة، normName توحد الهمزات والتاء المربوطة والمسافات */
const oldNorm = s => String(s || '').trim().toLowerCase();
const normName = s => String(s || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
const looseName = s => normName(s).replace(/صيدليه|مذخر|pharmacy/g, '').replace(/[^\u0600-\u06FFa-z0-9]/g, '');

function numWords(n) {
  const neg = n < 0; n = Math.round(Math.abs(n)); if (n === 0) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const t = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const three = x => { const s = []; if (x >= 100) { s.push(a[Math.floor(x / 100)] + ' Hundred'); x %= 100; } if (x >= 20) s.push(t[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '')); else if (x > 0) s.push(a[x]); return s.join(' '); };
  const out = [];
  for (const [v, w] of [[1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand']]) if (n >= v) { out.push(three(Math.floor(n / v)) + ' ' + w); n %= v; }
  if (n > 0) out.push(three(n));
  return (neg ? 'Minus ' : '') + out.join(' ');
}
