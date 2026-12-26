// Back from «سجّل دخول بفيسبوك»: keep the one-time code for the links page and clean it out of the address bar.
try { const q = new URLSearchParams(location.search); if (q.get('state') && (q.get('code') || q.get('error'))) { sessionStorage.setItem('meta_ret', JSON.stringify({ code: (q.get('code') || '').slice(0, 2000), state: (q.get('state') || '').slice(0, 64) })); history.replaceState(null, '', location.pathname + '#channels'); } } catch (_e) { /* private mode: the owner signs in again */ }
/* Boom Meat ERP — UI core: helpers, layout, router, modals, charts, Telegram */
(function () {
'use strict';
const E = window.ERP;
const S = () => E.S;

/* ---------- format ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tx = s => esc(s).replace(/([A-Z]{1,4}-[0-9A-Z]+(?:-[0-9A-Z]+)*)/g, '<bdi class="mono">$1</bdi>');
const fm = p => (p / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fm0 = p => Math.round(p / 100).toLocaleString('en-US');
const kgf = g => (g / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 });
const qtyf = (q, unit) => unit === 'kg' ? `${kgf(q)} كجم` : `${q.toLocaleString('en-US')} قطعة`;
// \u2066…\u2069 isolates the number so the % sign never flips inside Arabic text
const pct = (a, b) => b ? '\u2066' + (a / b * 100).toLocaleString('en-US', { maximumFractionDigits: 1 }) + '%\u2069' : '—';
/* ---------- language ---------- */
let LANG = 'ar'; try { LANG = localStorage.getItem('boom-lang') === 'en' ? 'en' : 'ar'; } catch (e) { /* ignore */ }
const loc = () => (LANG === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn');
const df = d => d ? new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short' }).format(new Date(d.slice(0, 10) + 'T12:00:00')) : '—';
const dfl = d => new Intl.DateTimeFormat(loc(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00'));
let TR_RE = null, TR_MAP = null;
function trText(t) {
  if (LANG !== 'en' || !t || !/[\u0600-\u06FF]/.test(t)) return t;
  if (!TR_RE) {
    TR_MAP = window.BOOM_EN || {};
    if (!Object.keys(TR_MAP).length) { TR_RE = /(?!)/; return t; } // dictionary missing: never loop on an empty pattern
    const keys = Object.keys(TR_MAP).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    TR_RE = new RegExp(`(?<![\\u0621-\\u064A])(?:${keys.join('|')})(?![\\u0621-\\u064A])`, 'g');
  }
  const trimmed = t.trim();
  if (TR_MAP[trimmed]) return t.replace(trimmed, TR_MAP[trimmed]);
  const words = x => x.replace(TR_RE, m => (m && TR_MAP[m] !== undefined ? TR_MAP[m] : m));
  const nm = trNames(words);
  if (!nm) return words(t);
  // names first, as whole units: a name is never cut by a phrase next to it ("صرف" + "توابل برجر") and never comes out half English
  let out = '', last = 0; nm.re.lastIndex = 0;
  for (let m; (m = nm.re.exec(t));) { out += words(t.slice(last, m.index)) + nm.map[m[0]]; last = m.index + m[0].length; }
  return out + words(t.slice(last));
}
// Names people typed (customers, suppliers, items, staff, fridges). One the dictionary fully knows is shown in English;
// one it only half knows («العبوات الحديثة» → "Packs الحديثة") is left exactly as typed.
let TR_NAMES = null, TR_ALL = null;
function trNames(words) {
  if (TR_NAMES) return TR_NAMES.re ? TR_NAMES : null;
  let st = null; try { st = E.S; } catch (e) { /* books not loaded yet */ }
  if (!st || !st.items) return null;
  const map = {};
  TR_ALL = TR_ALL || Object.keys(TR_MAP).filter(k => k.length > 3);
  const add = n => { n = String(n || '').trim(); if (n.length < 3 || map[n] !== undefined || !/[\u0621-\u064A]/.test(n)) return; const o = TR_MAP[n] || words(n); if (o === n) return; const half = /[\u0621-\u064A]/.test(o);
    if (!half && TR_ALL.some(k => k.length > n.length && k.includes(n))) return; // part of a longer interface phrase («المالك (أدمن)»): the dictionary handles it
    map[n] = half ? n : o; };
  for (const p of st.partners || []) { add(p.name); (p.branches || []).forEach(b => add(b.name)); }
  for (const i of st.items || []) add(i.name);
  for (const u of st.users || []) add(u.name);
  for (const w of (st.settings && st.settings.warehouses) || st.warehouses || []) add(w.name);
  const keys = Object.keys(map).sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  TR_NAMES = { map, re: keys.length ? new RegExp(`(?<![\\u0621-\\u064A])(?:${keys.join('|')})(?![\\u0621-\\u064A])`, 'g') : null };
  return TR_NAMES.re ? TR_NAMES : null;
}
const trRaw = n => !!n.parentElement && !!n.parentElement.closest('[data-raw]'); // what a customer wrote stays as written
function trNode(root) {
  if (LANG !== 'en' || !root) return;
  if (root.nodeType === 3) { if (trRaw(root)) return; const n = trText(root.nodeValue); if (n !== root.nodeValue) root.nodeValue = n; return; }
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(n => { if (trRaw(n)) return; const v = trText(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
  [root, ...root.querySelectorAll('[placeholder],[title],[aria-label],[data-l],input[disabled]')].forEach(el => {
    if (!el.getAttribute) return;
    for (const a of ['placeholder', 'title', 'aria-label', 'data-l']) { const v = el.getAttribute(a); if (v && /[\u0600-\u06FF]/.test(v)) el.setAttribute(a, trText(v)); }
    if (el.matches && el.matches('input[disabled]') && /[\u0600-\u06FF]/.test(el.value)) el.value = trText(el.value);
  });
}
function applyLang() {
  document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl';
  document.title = LANG === 'en' ? 'Boom Meat · Operations' : 'بوم ميت · Dashboard';
}
new MutationObserver(muts => { if (LANG !== 'en') return; for (const m of muts) { if (m.type === 'characterData') trNode(m.target); else m.addedNodes.forEach(trNode); } })
  .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
applyLang();
const tf = at => at ? `<span style="white-space:nowrap">${df(at)} · ${at.slice(11, 16)}</span>` : '—';
const packName = s => ({ 200: '200 جرام', 250: '¼ كيلو', 500: '½ كيلو', 1000: '1 كيلو', 1500: '1.5 كيلو', 2000: '2 كيلو', 2500: '2.5 كيلو' })[s] || (s < 1000 ? s + ' جرام' : s / 1000 + ' كجم');
const toG = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 1000) : NaN; };
const toP = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
const toI = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : NaN; };
const role = () => E.me().role;
const canCost = () => E.ROLES[role()].cost;
const isOwner = () => role() === 'owner';
const accName = c => (E.ACCOUNTS.find(a => a.code === c) || {}).name || c;
const initials = n => (n || '؟').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('');

/* ---------- icons ---------- */
const P = {
  refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', flow: 'M4 6h6v4H4zM14 14h6v4h-6zM7 10v4h10M17 10V6h-3',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0', batch: 'M4 7h16M4 7l2 13h12l2-13M9 7V4h6v3',
  hand: 'M7 11V5a2 2 0 0 1 4 0v5m0-1V4a2 2 0 0 1 4 0v6m0-2a2 2 0 0 1 4 0v6a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2',
  knife: 'M3 21l9-9M14 4l6 6-8 8-6-6z', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-.1M17 19a2 2 0 1 0 0-.1',
  users: 'M16 21v-2a4 4 0 0 0-8 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M2 21v-2a4 4 0 0 1 3-3.9', bill: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4',
  tag: 'M3 12V3h9l9 9-9 9zM7.5 7.5h.01', cash: 'M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 9v.01M18 15v.01', receipt: 'M5 3h14v18l-7-3-7 3z',
  book: 'M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM18 20H7', tree: 'M5 4h5v4H5zM14 10h5v4h-5zM14 17h5v4h-5zM7.5 8v11H14M7.5 12H14', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  log: 'M12 8v4l3 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6A7 7 0 0 0 19 12',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4', menu: 'M3 6h18M3 12h18M3 18h18', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z', download: 'M12 3v12M7 10l5 5 5-5M4 19h16', check: 'M5 12l5 5 9-10', send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L2.8 9.5l6.1-.9z', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3',
};
const PH = { chats: 'M232.07,186.76a80,80,0,0,0-62.5-114.17A80,80,0,1,0,23.93,138.76l-7.27,24.71a16,16,0,0,0,19.87,19.87l24.71-7.27a80.39,80.39,0,0,0,25.18,7.35,80,80,0,0,0,108.34,40.65l24.71,7.27a16,16,0,0,0,19.87-19.86ZM62,159.5a8.28,8.28,0,0,0-2.26.32L32,168l8.17-27.76a8,8,0,0,0-.63-6,64,64,0,1,1,26.26,26.26A8,8,0,0,0,62,159.5Zm153.79,28.73L224,216l-27.76-8.17a8,8,0,0,0-6,.63,64.05,64.05,0,0,1-85.87-24.88A79.93,79.93,0,0,0,174.7,89.71a64,64,0,0,1,41.75,92.48A8,8,0,0,0,215.82,188.23Z', plane: 'M231.87,114l-168-95.89A16,16,0,0,0,40.92,37.34L71.55,128,40.92,218.67A16,16,0,0,0,56,240a16.15,16.15,0,0,0,7.93-2.1l167.92-96.05a16,16,0,0,0,.05-27.89ZM56,224a.56.56,0,0,0,0-.12L85.74,136H144a8,8,0,0,0,0-16H85.74L56.06,32.16A.46.46,0,0,0,56,32l168,95.83Z', back: 'M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z', sparkle: 'M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z', plugs: 'M237.66,18.34a8,8,0,0,0-11.32,0l-52.4,52.41-5.37-5.38a32.05,32.05,0,0,0-45.26,0L100,88.69l-6.34-6.35A8,8,0,0,0,82.34,93.66L88.69,100,65.37,123.31a32,32,0,0,0,0,45.26l5.38,5.37-52.41,52.4a8,8,0,0,0,11.32,11.32l52.4-52.41,5.37,5.38a32,32,0,0,0,45.26,0L156,167.31l6.34,6.35a8,8,0,0,0,11.32-11.32L167.31,156l23.32-23.31a32,32,0,0,0,0-45.26l-5.38-5.37,52.41-52.4A8,8,0,0,0,237.66,18.34Zm-116.29,161a16,16,0,0,1-22.62,0L76.69,157.25a16,16,0,0,1,0-22.62L100,111.31,144.69,156Zm57.94-57.94L156,144.69,111.31,100l23.32-23.31a16,16,0,0,1,22.62,0l22.06,22A16,16,0,0,1,179.31,121.37ZM88.57,35A8,8,0,0,1,103.43,29l8,20A8,8,0,0,1,96.57,55ZM24.57,93A8,8,0,0,1,35,88.57l20,8A8,8,0,0,1,49,111.43l-20-8A8,8,0,0,1,24.57,93ZM231.43,163a8,8,0,0,1-10.4,4.46l-20-8A8,8,0,1,1,207,144.57l20,8A8,8,0,0,1,231.43,163Zm-64,58.06A8,8,0,0,1,152.57,227l-8-20A8,8,0,0,1,159.43,201Z', }; // Phosphor, filled shapes
const ic = n => PH[n] ? `<svg width="18" height="18" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="${PH[n]}"/></svg>` : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;

/* ---------- pages registry ---------- */
const ALL = ['owner', 'accountant', 'storekeeper', 'supervisor', 'sales'];
const PAGES = {};
const NAV = [
  ['', [['home', 'الرئيسية', 'home', ALL], ['alerts', 'التنبيهات', 'bell', ALL]]],
  ['الإنتاج والمخازن', [['batches', 'التشغيلات', 'batch', ['owner', 'supervisor', 'accountant']], ['worker', 'شاشة العامل', 'hand', ['owner', 'supervisor', 'worker', 'packer']], ['cutting', 'تشغيلات الجزارة', 'knife', ['owner', 'supervisor', 'storekeeper', 'accountant']], ['stock', 'المخزون والدفعات', 'box', ['owner', 'storekeeper', 'supervisor', 'accountant', 'sales']]]],
  ['المشتريات', [['purchases', 'الاستلام والمشتريات', 'truck', ['owner', 'storekeeper', 'accountant']], ['suppliers', 'الموردين', 'users', ['owner', 'storekeeper', 'accountant']]]],
  ['المبيعات', [['orders', 'طلبات واتساب', 'send', ['owner', 'sales', 'accountant']], ['chats', 'المحادثات', 'chats', ['owner', 'sales']], ['reviews', 'آراء العملاء', 'star', ['owner', 'sales', 'accountant']], ['invoices', 'الفواتير', 'bill', ['owner', 'sales', 'accountant']], ['products', 'المنتجات', 'box', ['owner', 'storekeeper', 'supervisor', 'sales', 'accountant']], ['customers', 'العملاء', 'users', ['owner', 'sales', 'accountant']], ['items', 'الأصناف والأسعار', 'tag', ['owner', 'storekeeper', 'sales', 'accountant', 'supervisor']]]],
  ['الحسابات', [['treasury', 'الخزنة والبنوك', 'cash', ['owner', 'accountant']], ['staff', 'السلف والعهد', 'users', ['owner', 'accountant']], ['expenses', 'المصروفات والإهلاك', 'receipt', ['owner', 'accountant']], ['journal', 'القيود اليومية', 'book', ['owner', 'accountant']], ['coa', 'دليل الحسابات', 'tree', ['owner', 'accountant']], ['reports', 'القوائم المالية', 'chart', ['owner']], ['opening', 'أرصدة البداية', 'book', ['owner', 'accountant']]]],
  ['الإدارة', [['flow', 'مسار البضاعة', 'flow', ALL], ['requests', 'طلبات التعديل', 'check', ['owner']], ['audit', 'سجل الحركات', 'log', ['owner', 'accountant']], ['users', 'المستخدمين', 'shield', ['owner']], ['access', 'الصلاحيات', 'lock', ['owner']], ['channels', 'الربط', 'plugs', ['owner']], ['settings', 'الإعدادات', 'gear', ['owner']]]],
];
const ACCESS = {}; NAV.forEach(([, items]) => items.forEach(([id, t, , roles]) => { ACCESS[id] = { t, roles }; }));
const DETAIL_PARENT = { bill: 'customers', butchery: 'cutting', order: 'orders', batch: 'batches', invoice: 'invoices', customer: 'customers', supplier: 'suppliers', purchase: 'purchases', newinvoice: 'invoices' };
const QUICK = [
  ['b-new', 'تشغيلة جديدة', 'افتح تشغيلة برقم', 'batch', ['owner', 'supervisor']],
  ['go:worker', 'صرف خامات', 'من التابلت على تشغيلة', 'hand', ['owner', 'supervisor', 'worker']],
  ['po-new', 'استلام بضاعة', 'من مورد بالباركود', 'truck', ['owner', 'storekeeper']],
  ['bu-new', 'تشغيلة جزارة', 'عجل: الداخل والناتج والفقد', 'knife', ['owner', 'supervisor', 'storekeeper']],
  ['go:newinvoice', 'بيع جديد', 'أوردر من المصنع أو التليفون', 'bill', ['owner', 'sales', 'accountant']],
  ['rc-pick', 'تحصيل', 'فلوس من عميل', 'cash', ['owner', 'accountant', 'sales']],
  ['ex-new', 'مصروف', 'كهربا، مرتبات، إيجار', 'receipt', ['owner', 'accountant']],
];
const BNAV = {
  owner: [['home', 'الرئيسية', 'home'], ['batches', 'التشغيلات', 'batch'], ['stock', 'المخزون', 'box'], ['invoices', 'الفواتير', 'bill']],
  accountant: [['home', 'الرئيسية', 'home'], ['invoices', 'الفواتير', 'bill'], ['treasury', 'الخزنة', 'cash'], ['journal', 'القيود', 'book']],
  storekeeper: [['home', 'الرئيسية', 'home'], ['stock', 'المخزون', 'box'], ['purchases', 'الاستلام', 'truck'], ['suppliers', 'الموردين', 'users']],
  supervisor: [['home', 'الرئيسية', 'home'], ['batches', 'التشغيلات', 'batch'], ['worker', 'الصرف', 'hand'], ['stock', 'المخزون', 'box']],
  sales: [['home', 'الرئيسية', 'home'], ['newinvoice', 'بيع جديد', 'plus'], ['invoices', 'الفواتير', 'bill'], ['customers', 'العملاء', 'users']],
  worker: [],
  packer: [],
};
function renderBnav() {
  const items = BNAV[role()] || [];
  const app = document.getElementById('app');
  let el = document.getElementById('bnav');
  app.classList.toggle('has-bnav', items.length > 0);
  if (!items.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('nav'); el.id = 'bnav'; el.className = 'bnav no-print'; el.setAttribute('aria-label', 'التنقل'); document.body.appendChild(el); }
  const cur = DETAIL_PARENT[route.page] || route.page;
  const unread = S().alerts.filter(a => !a.read).length;
  el.innerHTML = items.map(([id, t, icon]) => `<button class="${cur === id || route.page === id ? 'on' : ''}" data-go="${id}" ${cur === id ? 'aria-current="page"' : ''}>${ic(icon)}<span>${t}</span></button>`).join('')
    + `<button data-act="menu" aria-label="كل الشاشات">${ic('menu')}<span>المزيد</span>${unread ? `<span class="b">${unread}</span>` : ''}</button>`;
  glide(el, el.querySelector('button.on'), 'bnav', 'x');
}
function quickFor() { return QUICK.filter(q => q[4].includes(role())); }
function runQuick(key) { if (key.startsWith('go:')) go(key.slice(3)); else if (ACTS[key]) ACTS[key](); }
// screens per role: the defaults above, or what the owner set in «الشاشات لكل دور» (the owner always sees everything; the engine still guards every operation)
const LOCKED = new Set(['users', 'access', 'settings', 'channels']); // owner-only, never handed out
function rolesFor(id, def) { const a = (S() && S().settings && S().settings.access) || {}; return role() === 'owner' || LOCKED.has(id) || !a[id] ? def : ['owner', ...a[id]]; }
function canSee(id, def) { // a person's own list (if the owner set one) wins over their role
  const ua = ((S() && S().settings && S().settings.userAccess) || {})[S().currentUser];
  if (role() !== 'owner' && ua && !LOCKED.has(id)) return id === 'home' || id === homeFor() || ua.includes(id);
  return rolesFor(id, def).includes(role());
}
function allowed(page) { const base = DETAIL_PARENT[page] || page; const a = ACCESS[base]; return a && canSee(base, a.roles); }
const sees = id => !!ACCESS[id] && canSee(id, ACCESS[id].roles);
function homeFor() { return ['worker', 'packer'].includes(role()) ? 'worker' : 'home'; }

/* ---------- router ---------- */
let route = { page: 'home', id: null }, lastKey = '';
function parse() { let h = location.hash.replace(/^#/, ''); try { h = decodeURIComponent(h); } catch (e) { h = ''; } /* a broken link opens the first screen */ const [page, id] = h.split('/'); return { page: page || homeFor(), id: id || null }; }
function go(page, id) { const h = '#' + page + (id ? '/' + id : ''); if (location.hash === h) render(); else location.hash = h; }
let leaveT = 0;
window.addEventListener('hashchange', () => {
  const nx = parse(), c = document.getElementById('content'); clearTimeout(leaveT);
  const same = nx.page + '/' + (nx.id || '') === lastKey;
  if (same || !c || !c.firstChild || matchMedia('(prefers-reduced-motion: reduce)').matches) { if (c) c.classList.remove('leave'); route = nx; render(); return; }
  c.classList.add('leave'); // .13s fade, then the new screen is drawn and its cards rise in
  leaveT = setTimeout(() => { c.classList.remove('leave'); route = parse(); render(); }, 130);
});

/* ---------- layout ---------- */
function renderSide() {
  const S_ = S(); const unread = S_.alerts.filter(a => !a.read).length;
  notifyNew(unread);
  const pend = S_.docs.corrections.filter(c => c.status === 'pending').length;
  const openB = S_.docs.batches.filter(b => b.status === 'open' || b.status === 'spice').length;
  const badge = { alerts: unread, batches: openB, cutting: (S_.docs.butcheries || []).filter(r => r.status === 'open').length, users: PENDING_REQ, requests: (S_.docs.changes || []).filter(c => c.status === 'pending').length + S_.docs.corrections.filter(c => c.status === 'pending').length, orders: (S_.docs.orders || []).filter(o => o.status === 'pending').length };
  const cur = DETAIL_PARENT[route.page] || route.page;
  let h = `<div class="brand"><img src="boom-logo.png" alt="بوم ميت"></div><nav class="side-nav" aria-label="الشاشات">`;
  for (const [g, items] of NAV) {
    const vis = items.filter(([id, , , roles]) => canSee(id, roles));
    if (!vis.length) continue;
    if (g) h += `<div class="nav-g">${g}</div>`;
    for (const [id, t, icon] of vis) h += `<button class="nav ${cur === id ? 'on' : ''}" data-go="${id}"${cur === id ? ' aria-current="page"' : ''}>${ic(icon)}<span>${t}</span>${badge[id] ? `<span class="b">${badge[id]}</span>` : ''}${id === 'batches' && pend && isOwner() ? `<span class="b" style="background:#fff;color:var(--red);margin-inline-start:4px" title="طلبات تصحيح مستنية موافقة">${pend}</span>` : ''}</button>`;
  }
  h += `</nav>`;
  const u = E.me();
  h += `<div class="who"><button class="me-btn" data-act="me" aria-label="حسابي">${avatar(u, 'av')}</button><div class="who-t"><b>${esc(u.name)}</b><small>${E.ROLES[u.role].name}</small></div>${LIVE ? `<button class="out" data-act="logout" aria-label="تسجيل الخروج" title="تسجيل الخروج">${ic('logout')}</button>` : ''}</div>`;
  h += `<a class="powered" href="https://wiyak.co" target="_blank" rel="noopener" aria-label="Powered by WIYAK"><span>Powered by</span><img src="wiyak-dark.png" alt="WIYAK"></a>`;
  // redrawing must not throw the menu back to the top: keep its scroll, and keep the selected item in view
  const sideEl = document.getElementById('side'), oldNav = sideEl.querySelector('.side-nav'), keep = oldNav ? oldNav.scrollTop : 0;
  sideEl.innerHTML = h;
  const nav = sideEl.querySelector('.side-nav'), on = nav && nav.querySelector('.nav.on');
  if (nav) { nav.scrollTop = keep; if (on) { const a = on.offsetTop - (on.offsetParent === nav ? 0 : nav.offsetTop), b = a + on.offsetHeight; if (a < nav.scrollTop + 8) nav.scrollTop = Math.max(0, a - 48); else if (b > nav.scrollTop + nav.clientHeight - 8) nav.scrollTop = b - nav.clientHeight + 48; } }
  glide(nav, on, 'side', 'y');
}
/* the red highlight slides from the old menu item to the new one (the menu is redrawn on every render, so the last spot is remembered) */
const GLIDE = {};
function glide(box, on, key, axis) {
  if (!box) return; box.classList.remove('glided');
  if (!on || !on.offsetParent) { delete GLIDE[key]; return; }
  const to = axis === 'x' ? { o: on.offsetLeft, s: on.offsetWidth } : { o: on.offsetTop - (on.offsetParent === box ? 0 : box.offsetTop), s: on.offsetHeight };
  const from = GLIDE[key] || to, g = document.createElement('span'); g.className = 'glide'; g.setAttribute('aria-hidden', 'true');
  const put = p => { g.style.transform = axis === 'x' ? `translate3d(${p.o}px,0,0)` : `translate3d(0,${p.o}px,0)`; g.style[axis === 'x' ? 'width' : 'height'] = p.s + 'px'; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || (from.o === to.o && from.s === to.s);
  g.style.transition = 'none'; put(still ? to : from); box.insertBefore(g, box.firstChild); box.classList.add('glided');
  if (!still) { void g.offsetWidth; g.style.transition = ''; put(to); }
  GLIDE[key] = to;
}
function renderTop(title, crumb, extra) {
  const unread = S().alerts.filter(a => !a.read).length;
  const users = S().users.map(u => `<option value="${u.id}" ${u.id === S().currentUser ? 'selected' : ''}>${esc(u.name)} · ${E.ROLES[u.role].name}</option>`).join('');
  document.getElementById('top').innerHTML = `
    <button class="icon-btn menu-btn" data-act="menu" aria-label="القائمة">${ic('menu')}</button>
    <div><div class="crumb">${crumb || dfl(E.today())}</div><h1>${title}</h1></div>
    <div class="tools">${extra || ''}
      ${role() !== 'worker' ? `<button class="find-btn no-print" data-act="find" aria-label="بحث في السيستم">${ic('search')}<span>ابحث عن عميل أو مورد أو صنف أو فاتورة</span><kbd>⌘K</kbd></button>` : ''}
      <button class="icon-btn no-print" data-act="refresh" aria-label="تحديث" title="تحديث">${ic('refresh')}</button>
      ${quickFor().length ? `<button class="btn p no-print btn-new" data-act="newmenu" aria-label="جديد">${ic('plus')}<span class="lbl">جديد</span></button>` : ''}
      ${LIVE ? '' : `<label class="no-print" style="display:flex;align-items:center;gap:6px"><span class="crumb" style="white-space:nowrap">جرّب كـ</span>
        <select class="f" id="user-switch" style="height:38px;width:auto;max-width:230px" aria-label="جرّب كمستخدم">${users}</select></label>`}
      ${role() !== 'worker' ? `<button class="icon-btn" data-go="alerts" aria-label="التنبيهات">${ic('bell')}${unread ? `<span class="dot">${unread}</span>` : ''}</button>` : ''}
      <button class="icon-btn lang-btn" data-act="lang" aria-label="${LANG === 'en' ? 'العربية' : 'English'}">${LANG === 'en' ? 'ع' : 'EN'}</button>
      <button class="icon-btn theme-btn" data-act="theme" aria-label="الوضع الليلي">${ic(isDark() ? 'sun' : 'moon')}</button>
      <div class="acct-wrap"><button class="acct" data-act="acctmenu" aria-label="حسابي" aria-haspopup="menu">${avatar(E.me(), 'av')}</button></div>
    </div>`;
}
const content = () => document.getElementById('content');
/* dropdowns never show «…»: a select whose chosen text doesn't fit takes the whole row; if it still doesn't fit, its text gets a bit smaller */
const FIT_CANVAS = document.createElement('canvas').getContext('2d');
function fitSelect(sel) {
  if (!sel.offsetParent) return;
  const opt = sel.options[sel.selectedIndex]; if (!opt) return;
  const cs = getComputedStyle(sel);
  const need = () => { FIT_CANVAS.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return FIT_CANVAS.measureText(opt.textContent.trim()).width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 30; };
  sel.style.fontSize = '';
  if (need() <= sel.clientWidth) return;
  const fld = sel.closest('.fld'); if (fld && fld.parentElement && fld.parentElement.classList.contains('fgrid')) fld.classList.add('fld-wide');
  for (let px = parseFloat(getComputedStyle(sel).fontSize) - 1; px >= 12 && need() > sel.clientWidth; px--) sel.style.fontSize = px + 'px';
}
let fitT = 0;
let fitT2 = 0;
const fitAll = () => { cancelAnimationFrame(fitT); clearTimeout(fitT2); const run = () => document.querySelectorAll('select.f').forEach(fitSelect); fitT = requestAnimationFrame(run); fitT2 = setTimeout(run, 260); }; // second pass after dialogs finish opening
new MutationObserver(fitAll).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('change', e => { if (e.target && e.target.matches && e.target.matches('select.f')) fitSelect(e.target); }, true);
window.addEventListener('resize', fitAll);
/* owner only: what an item costs us vs what it sells for, with the margin; clear markers when something is missing */
function costSale(it, sale, { short } = {}) {
  if (role() !== 'owner') return '';
  const c = E.itemCost(it.id).v, p0 = sale != null ? sale : it.priceRetail, p = p0 > 100 ? p0 : 0 /* 1 ج is a placeholder in the imported file, not a real price */, per = it.unit === 'pc' ? 'للقطعة' : 'للكيلو';
  const parts = [c ? `تكلفة ${fm0(c)}` : '<span class="cs-miss">مفيش تكلفة</span>', p ? `بيع ${fm0(p)}` : '<span class="cs-miss">مفيش سعر بيع</span>'];
  if (c && p) { const m = (p - c) / p * 100; parts.push(`<span class="cs-m ${m < 0 ? 'neg' : ''}">هامش \u2066${m.toFixed(0)}%\u2069</span>`); }
  return `<span class="cs">${parts.join(' · ')}${short ? '' : ` <small>${per}</small>`}</span>`;
}
function render() {
  TR_NAMES = null; // names may have changed since the last screen
  route = parse();
  if (!allowed(route.page) || !PAGES[route.page]) { if (route.page !== homeFor()) { location.replace('#' + homeFor()); return; } }
  document.getElementById('app').classList.remove('nav-open');
  renderSide(); renderBnav();
  try { PAGES[route.page](route.id); addExcelButton(); try { stackTables(); } catch (e) { console.error(e); } }
  catch (e) { console.error(e); content().innerHTML = '<div class="note bad">حصل خطأ في عرض الصفحة. <button class="btn sm" data-act="refresh">جرّب تاني</button></div>'; }
  const key = route.page + '/' + (route.id || '');
  if (key !== lastKey) { window.scrollTo({ top: 0 }); enterPage(); }
  feelAfterRender(key === lastKey);
  lastKey = key;
}
function page(title, html, { crumb, tools } = {}) { renderTop(title, crumb, tools); content().innerHTML = html; }

/* ---------- Excel export ---------- */
const NO_XLSX = new Set(['worker', 'order', 'invoice', 'newinvoice', 'opening', 'settings', 'flow', 'home']);
function addExcelButton() {
  if (NO_XLSX.has(route.page) || ['worker', 'packer'].includes(role()) || !content().querySelector('table.t')) return;
  const tools = document.querySelector('#top .tools'); if (!tools || tools.querySelector('[data-act="xlsx"]')) return;
  tools.insertAdjacentHTML('afterbegin', `<button class="btn no-print" data-act="xlsx" aria-label="تنزيل Excel">${ic('download')}<span class="lbl">Excel</span></button>`);
}
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; sc.integrity = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw'; sc.crossOrigin = 'anonymous'; sc.onload = () => ok(window.XLSX); sc.onerror = () => no(new Error('تعذر تحميل أداة Excel، اتأكد من الإنترنت')); document.head.appendChild(sc); });
}
function cellValue(td) {
  const t = (td.innerText || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  // numeric cells: drop thousands separators, currency and units, keep the sign
  const n = t.replace(/[,٬]/g, '').replace(/\s*(ج|EGP|كجم|kg|قطعة|pcs|ج\/كجم|\/كجم|\/قطعة)\s*/g, '').replace('%', '').trim();
  if (/^[-−]?\d+(\.\d+)?$/.test(n)) return parseFloat(n.replace('−', '-'));
  return t;
}
function tableRows(table) {
  const rows = [];
  table.querySelectorAll(':scope > thead > tr, :scope > tbody > tr').forEach(tr => {
    const cells = [...tr.children].filter(c => c.tagName === 'TD' || c.tagName === 'TH');
    if (!cells.length || (cells.length === 1 && cells[0].querySelector('table'))) return; // skip nested-detail rows
    const r = []; cells.forEach(c => { r.push(c.tagName === 'TH' ? (c.innerText || '').trim() : cellValue(c)); const span = +c.getAttribute('colspan') || 1; for (let k = 1; k < span; k++) r.push(''); });
    if (r.some(v => v !== '')) rows.push(r);
  });
  return rows;
}
// a "الإجمالي" row under every exported table that has none: sums money/weight columns,
// skips prices, rates, dates and columns that mix kg with pieces; a statement gets its closing balance
const NO_SUM = /سعر|%|٪|نسبة|هامش|تاريخ|التاريخ|رقم|الرقم|الكود|متوسط|الوقت|صلاحية|إنتاج|التليفون|الحد الأدنى|تكلفة الكيلو/;
function addTotals(tb, rows) {
  if (tb.querySelector('tr.tot') || rows.length < 3) return rows;
  const head = rows[0], body = rows.slice(1), stmt = head.includes('مدين') && head.includes('دائن');
  const trs = [...tb.querySelectorAll(':scope > tbody > tr')];
  const mixed = i => { const t = trs.map(tr => (tr.children[i] || {}).innerText || '').join(' '); return /كجم|kg/.test(t) && /قطعة|pcs/.test(t); };
  const tot = head.map((h, i) => {
    if (i === 0) return 'الإجمالي';
    const nums = body.map(r => r[i]).filter(v => typeof v === 'number');
    if (!nums.length || nums.length < body.filter(r => r[i] !== '').length) return '';
    if (/رصيد/.test(h)) return stmt ? body[body.length - 1][i] : (mixed(i) ? '' : Math.round(nums.reduce((a, b) => a + b, 0) * 1000) / 1000);
    if (NO_SUM.test(h) || mixed(i)) return '';
    return Math.round(nums.reduce((a, b) => a + b, 0) * 1000) / 1000;
  });
  return tot.slice(1).some(v => v !== '') ? [...rows, tot] : rows;
}
function sheetName(raw, used) {
  let n = String(raw || 'Sheet').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 28) || 'Sheet';
  let k = 2, base = n; while (used.has(n)) n = `${base.slice(0, 25)} ${k++}`; used.add(n); return n;
}
async function exportExcel() {
  let saved = null;
  try {
    const X = await loadXLSX();
    saved = { ...LIMIT }; Object.keys(LIMIT).forEach(k => { LIMIT[k] = 1e9; }); XLSX_ALL = true;
    PAGES[route.page](route.id); // re-draw with every row
    const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: LANG !== 'en' }] };
    const used = new Set(); const title = (document.querySelector('#top h1') || {}).innerText || route.page;
    if (route.page === 'journal' && window.UI.journalRows) {
      const rows = window.UI.journalRows(); const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = rows[0].map((_, i) => ({ wch: i === 3 ? 48 : 16 })); X.utils.book_append_sheet(wb, ws, sheetName(title, used));
    } else {
      content().querySelectorAll('table.t').forEach(tb => {
        if (tb.parentElement.closest('table')) return; // nested
        let rows = tableRows(tb); if (rows.length < 2) return; rows = addTotals(tb, rows);
        const card = tb.closest('.card'); const h = card && card.querySelector('.hd h3');
        const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = rows[0].map((_, i) => ({ wch: Math.min(48, Math.max(10, ...rows.map(r => String(r[i] ?? '').length + 2))) }));
        X.utils.book_append_sheet(wb, ws, sheetName(h ? h.innerText : title, used));
      });
    }
    if (!wb.SheetNames.length) { toast('مفيش بيانات تتنزل', 'bad'); return; }
    X.writeFile(wb, `boom-meat-${route.page}${route.id ? '-' + route.id : ''}-${E.today()}.xlsx`);
    toast('نزل ملف Excel ✓', 'ok');
  } catch (err) { toast(safeMsg(err.message, 'ملف Excel متعملش، جرّب تاني'), 'bad'); }
  finally { if (saved) { Object.keys(LIMIT).forEach(k => delete LIMIT[k]); Object.assign(LIMIT, saved); XLSX_ALL = false; render(); } } // back to the short lists, also after a failure
}
let XLSX_ALL = false;

/* ---------- events ---------- */
const ACTS = {};
ACTS.xlsx = () => exportExcel();
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); const [p, id] = g.dataset.go.split('/'); go(p, id); return; }
  const a = e.target.closest('[data-act]');
  if (a && a.dataset.act === 'ovclose' && e.target !== a) return; // a click INSIDE a modal: leave its default action alone (file pickers, checkboxes, links)
  if (a && ACTS[a.dataset.act]) { e.preventDefault(); ACTS[a.dataset.act](a.dataset.arg, a, e); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'user-switch') { E.setUser(e.target.value); toast('دخلت كـ ' + E.me().name); location.hash = '#' + homeFor(); render(); }
});
ACTS.me = () => {
  const u = E.me(); let pic = u.avatar || '';
  modal('حسابي', `<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
      <button type="button" id="me-pic" class="me-pic" data-act="me-pick" aria-label="اختار صورة">${pic ? `<img src="${esc(pic)}" alt="">` : `<span>${esc(initials(u.name))}</span>`}</button>
      <div style="display:flex;flex-direction:column;gap:8px"><button type="button" class="btn" data-act="me-pick">${ic('plus')} اختار صورة</button><input id="me-file" type="file" accept="image/*" hidden>
      <button class="btn dan sm" type="button" data-act="me-nopic">شيل الصورة</button></div></div>
    <label class="fld"><span>الاسم اللي بيظهر</span><input class="f" id="me-name" value="${esc(u.name)}" maxlength="40"></label>
    <div class="kv"><div><span>اسم الدخول</span><b class="mono">${esc(u.username || '—')}</b></div><div><span>الدور</span><b>${E.ROLES[u.role] ? E.ROLES[u.role].name : '—'}</b></div></div>`,
  { foot: LIVE ? `<button class="btn dan" data-act="logout" style="margin-inline-end:auto">${ic('logout')} تسجيل الخروج</button>` : '', saveText: 'حفظ', save: async () => { await E.updateSelf({ name: val('me-name'), avatar: pic }); toast('اتحفظ', 'ok'); } });
  const show = () => { document.getElementById('me-pic').innerHTML = pic ? `<img src="${esc(pic)}" alt="">` : `<span>${esc(initials(val('me-name')))}</span>`; };
  ACTS['me-nopic'] = () => { pic = ''; show(); };
  ACTS['me-pick'] = () => document.getElementById('me-file').click();
  document.getElementById('me-file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    document.getElementById('me-pic').innerHTML = '<span class="mut">…</span>';
    const draw = src => { // square-crop and shrink to 160px so it stays light
      const c = document.createElement('canvas'); c.width = c.height = 160; const w = src.width, h = src.height, k = Math.min(w, h);
      c.getContext('2d').drawImage(src, (w - k) / 2, (h - k) / 2, k, k, 0, 0, 160, 160);
      pic = c.toDataURL('image/jpeg', 0.85); show();
    };
    try { draw(await createImageBitmap(f)); return; } catch (_) { /* fall back to <img> (older Safari) */ }
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => { draw(img); URL.revokeObjectURL(url); };
    img.onerror = () => { URL.revokeObjectURL(url); show(); toast('الصورة دي مش راضية تفتح. جرّب صورة تانية أو سكرين شوت منها', 'bad'); };
    img.src = url;
  };
};
ACTS.menu = () => document.getElementById('app').classList.toggle('nav-open');
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.getElementById('app').classList.remove('nav-open'); });
ACTS.newmenu = (_, el) => {
  const ex = document.getElementById('newmenu'); if (ex) { ex.remove(); return; }
  el.parentElement.insertAdjacentHTML('beforeend', `<div class="menu" id="newmenu">${quickFor().map(q => `<button data-act="quick" data-arg="${q[0]}">${ic(q[3])}<span>${q[1]}</span></button>`).join('')}</div>`);
};
ACTS.quick = k => { const m = document.getElementById('newmenu'); if (m) m.remove(); runQuick(k); };
document.addEventListener('click', e => { const m = document.getElementById('newmenu'); if (m && !e.target.closest('#newmenu') && !e.target.closest('[data-act="newmenu"]')) m.remove(); }, true);

/* ---------- alert sound + tab badge ---------- */
let LAST_UNREAD = null, AC = null;
const soundOn = () => { try { return localStorage.getItem('boom-sound') !== 'off'; } catch (_) { return true; } };
function unlockAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (_) { /* no audio */ } }
document.addEventListener('pointerdown', unlockAudio, { passive: true }); // phones only allow sound after a first tap
function chime() {
  if (!soundOn() || !AC) return;
  const t = AC.currentTime;
  [[880, 0], [1320, 0.13]].forEach(([f, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.35); o.connect(g).connect(AC.destination); o.start(t + d); o.stop(t + d + 0.4); });
  if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
}
function notifyNew(unread) {
  if (LAST_UNREAD !== null && unread > LAST_UNREAD) chime();
  LAST_UNREAD = unread;
  document.title = (unread ? `(${unread}) ` : '') + (LANG === 'en' ? 'Boom Meat · Operations' : 'بوم ميت · Dashboard');
}
ACTS.sound = () => { try { localStorage.setItem('boom-sound', soundOn() ? 'off' : 'on'); } catch (_) { /* private mode */ } unlockAudio(); if (soundOn()) chime(); toast(soundOn() ? 'صوت التنبيهات شغال' : 'صوت التنبيهات اتقفل', 'ok'); const m = document.getElementById('acctmenu'); if (m) m.remove(); };
// follow the phone's light/dark setting unless the user picked one
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', e => { let picked = null; try { picked = localStorage.getItem('boom-theme'); } catch (_) { /* */ } if (!picked) { document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light'); document.querySelector('meta[name="theme-color"]').content = e.matches ? '#0E0D10' : '#F7F4F0'; render(); } });

/* ---------- refresh ---------- */
ACTS.refresh = async (_, el) => {
  if (el) el.classList.add('spin');
  try { if (LIVE) { await loadState(); await countRequests().catch(() => {}); } render(); toast('اتحدّثت الأرقام', 'ok'); }
  catch (e) { toast('مفيش اتصال. جرّب تاني', 'bad'); }
  finally { const b = document.querySelector('[data-act="refresh"]'); if (b) { b.classList.add('spin'); setTimeout(() => b.classList.remove('spin'), 600); } }
};

/* ---------- global search (⌘K): every customer, supplier, item, batch, invoice and screen ---------- */
const norm = t => String(t || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ً-ْـ]/g, '');
function findIndex() {
  const s = S(), out = [], can = allowed;
  const add = (group, icon, title, sub, go, keys, acts) => out.push({ group, icon, title, sub, go, k: norm([title, sub, ...(keys || [])].join(' ')), acts: acts || [] });
  if (can('customers')) s.partners.filter(p => p.type === 'customer').forEach(p => add('العملاء', 'users', p.name, `${p.kind === 'wholesale' ? 'جملة' : 'قطاعي'}${p.phone ? ' · ' + p.phone : ''} · عليه ${fm0(E.partnerBalance(p.id))} ج`, 'customer/' + p.id, [p.phone], [['sale-to', p.id, 'بيع'], ['rc-new', p.id, 'تحصيل']]));
  if (can('suppliers')) s.partners.filter(p => p.type === 'supplier').forEach(p => add('الموردين', 'truck', p.name, `${p.supplies || 'مورد'}${p.phone ? ' · ' + p.phone : ''} · له ${fm0(E.partnerBalance(p.id))} ج`, 'supplier/' + p.id, [p.phone], ['owner', 'storekeeper'].includes(role()) ? [['po-from', p.id, 'استلام توريدة']] : []));
  if (can('items')) s.items.forEach(it => add('الأصناف', 'tag', it.name, `${it.code} · ${E.CAT_NAME[it.cat] || ''}`, 'items', [it.code], [])), out.forEach(o => { if (o.group === 'الأصناف' && !o.item) o.item = s.items.find(i => i.name === o.title); });
  if (can('batches')) s.docs.batches.slice(-150).reverse().forEach(b => add('التشغيلات', 'batch', b.no, `${E.item(b.productId).name} · ${E.running(b) ? 'جارية' : b.status === 'cancelled' ? 'اتلغت' : 'مقفولة'} · ${df(b.date)}`, 'batch/' + b.id));
  if (can('invoices')) s.docs.invoices.slice(-300).reverse().forEach(v => add('الفواتير', 'bill', v.no, `${E.partner(v.customerId).name} · ${fm0(v.total)} ج · ${df(v.date)}`, 'invoice/' + v.id));
  if (can('purchases')) s.docs.purchases.slice(-150).reverse().forEach(x => add('المشتريات', 'receipt', x.no, `${E.partner(x.supplierId).name} · ${fm0(x.total)} ج · ${df(x.date)}${x.ref ? ' · ' + x.ref : ''}`, 'purchase/' + x.id, [x.ref]));
  quickFor().forEach(([key, t, sub, icon]) => { add('أوامر', icon, t, sub, '', ['جديد', 'new']); out[out.length - 1].run = key; });
  NAV.forEach(([, items]) => items.forEach(([id, t, icon, roles]) => { if (canSee(id, roles)) add('الشاشات', icon, t, 'افتح الشاشة', id); }));
  return out;
}
let FIND = { idx: [], res: [], sel: 0 };
function findRender(q) {
  const n = norm(q).trim().split(/\s+/).filter(Boolean);
  const hit = n.length ? FIND.idx.filter(o => n.every(w => o.k.includes(w))) : FIND.idx.filter(o => o.group === 'الشاشات' || o.group === 'أوامر');
  const per = {}; FIND.res = hit.filter(o => (per[o.group] = (per[o.group] || 0) + 1) <= (n.length ? 6 : 30)).slice(0, 40);
  FIND.sel = Math.min(FIND.sel, Math.max(0, FIND.res.length - 1));
  let last = '', h = '';
  FIND.res.forEach((o, i) => {
    if (o.group !== last) { h += `<div class="cmd-g">${o.group}</div>`; last = o.group; }
    h += `<div class="cmd-r ${i === FIND.sel ? 'on' : ''}" data-act="find-go" data-arg="${i}" role="option" aria-selected="${i === FIND.sel}"><i>${ic(o.icon)}</i><div><b>${esc(o.title)}</b><small>${esc(o.sub)}</small></div>${o.acts.map(([a, arg, l]) => `<button class="btn sm" data-act="find-act" data-arg="${a}|${arg}">${l}</button>`).join('')}</div>`;
  });
  document.getElementById('cmd-list').innerHTML = h || `<div class="empty">مفيش حاجة بالاسم ده. جرّب اسم العميل أو رقم الفاتورة أو كود الصنف.</div>`;
  const on = document.querySelector('.cmd-r.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function findClose() { const c = document.getElementById('cmd'); if (c) c.remove(); }
ACTS.find = () => {
  if (document.getElementById('cmd')) return findClose();
  FIND = { idx: findIndex(), res: [], sel: 0 };
  document.body.insertAdjacentHTML('beforeend', `<div class="cmd-ov" id="cmd" data-act="find-x"><div class="cmd" role="dialog" aria-label="بحث في السيستم"><div class="cmd-in">${ic('search')}<input id="cmd-q" type="search" autocomplete="off" placeholder="اكتب اسم عميل، مورد، صنف، رقم فاتورة أو تشغيلة…" aria-label="بحث"><button class="icon-btn" data-act="find-x" aria-label="إغلاق">${ic('x')}</button></div><div class="cmd-list" id="cmd-list" role="listbox"></div></div></div>`);
  const q = document.getElementById('cmd-q'); findRender(''); q.focus();
  q.oninput = () => { FIND.sel = 0; findRender(q.value); };
  q.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); FIND.sel = (FIND.sel + (e.key === 'ArrowDown' ? 1 : -1) + FIND.res.length) % Math.max(1, FIND.res.length); findRender(q.value); }
    else if (e.key === 'Enter') { e.preventDefault(); ACTS['find-go'](FIND.sel); }
    else if (e.key === 'Escape') findClose();
  };
};
ACTS['find-x'] = (_, el, e) => { if (e.target === el || el.tagName === 'BUTTON') findClose(); };
ACTS['find-go'] = i => {
  const o = FIND.res[+i]; if (!o) return; findClose();
  if (o.run) { runQuick(o.run); return; }
  if (o.go === 'items' && o.item) { const tabsOf = { product: 'product', meat: 'meat', carcass: 'meat', spice: 'spice', pack: 'pack', byproduct: 'meat' }; TAB.it = tabsOf[o.item.cat] || 'product'; FILTER.itq = o.item.name; }
  const [pg, id] = o.go.split('/'); go(pg, id);
};
ACTS['find-act'] = arg => { const [a, id] = arg.split('|'); findClose(); if (ACTS[a]) ACTS[a](id); };
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (role() !== 'worker' && document.getElementById('top')?.childElementCount) ACTS.find(); }
  else if (e.key === 'Escape') findClose();
});
ACTS.acctmenu = (_, el) => {
  const ex = document.getElementById('acctmenu'); if (ex) { ex.remove(); return; }
  const u = E.me();
  el.parentElement.insertAdjacentHTML('beforeend', `<div class="menu acct-menu" id="acctmenu" role="menu"><div class="acct-head">${avatar(u, 'av')}<div><b>${esc(u.name)}</b><small>${esc(u.username || '')} · ${E.ROLES[u.role].name}</small></div></div>
    <button data-act="me" role="menuitem">${ic('users')}<span>حسابي: الاسم والصورة</span></button>
    <button data-act="sound" role="menuitem">${ic('bell')}<span>${soundOn() ? 'صوت التنبيهات: شغال' : 'صوت التنبيهات: مقفول'}</span></button>
    <button data-act="theme" role="menuitem">${ic(isDark() ? 'sun' : 'moon')}<span>${isDark() ? 'الوضع النهاري' : 'الوضع الليلي'}</span></button>
    <button data-act="lang" role="menuitem">${ic('send')}<span>${LANG === 'en' ? 'العربية' : 'English'}</span></button>
    ${LIVE ? `<button class="danger" data-act="logout" role="menuitem">${ic('logout')}<span>تسجيل الخروج</span></button>` : ''}</div>`);
};
document.addEventListener('click', e => { const m = document.getElementById('acctmenu'); if (m && !e.target.closest('[data-act="acctmenu"]') && (!e.target.closest('#acctmenu') || e.target.closest('[data-act]'))) setTimeout(() => m.remove()); }, true);
ACTS.logout = async () => { if (SB) await SB.auth.signOut(); location.hash = ''; location.reload(); };
function isDark() { return (document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'; }
let themeTap = null;
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('[data-act="theme"]')) themeTap = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
ACTS.theme = () => {
  const tap = themeTap; themeTap = null;
  if (!document.startViewTransition || !tap || Date.now() - tap.t > 1500 || matchMedia('(prefers-reduced-motion: reduce)').matches) { setTheme(); return; }
  const r = Math.hypot(Math.max(tap.x, innerWidth - tap.x), Math.max(tap.y, innerHeight - tap.y));
  try {
    document.startViewTransition(() => setTheme()).ready.then(() => {
      document.documentElement.animate({ clipPath: [`circle(0px at ${tap.x}px ${tap.y}px)`, `circle(${r}px at ${tap.x}px ${tap.y}px)`] }, { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
  } catch (_e) { setTheme(); }
};
function setTheme() {
  const nx = isDark() ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', nx);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = nx === 'dark' ? '#0E0D10' : '#F7F4F0';
  try { localStorage.setItem('boom-theme', nx); } catch (e) { /* ignore */ }
  const top = document.getElementById('top'); if (top && top.innerHTML) render(); else { const b = document.querySelector('.lang-pill [data-act="theme"]'); if (b) b.innerHTML = ic(isDark() ? 'sun' : 'moon'); }
};
ACTS.lang = () => { LANG = LANG === 'en' ? 'ar' : 'en'; try { localStorage.setItem('boom-lang', LANG); } catch (e) { /* ignore */ } const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; document.body.classList.add('lang-out'); setTimeout(() => location.reload(), calm ? 0 : 220); }; // a short fade instead of a hard flash
ACTS.print = () => window.print();

/* ---------- toast / modal ---------- */
function toast(msg, kind) {
  const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg;
  if (kind === 'ok') HAPTIC.ok(); else if (kind === 'bad') HAPTIC.bad();
  document.getElementById('toasts').appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, kind === 'bad' ? 6000 : 3200);
}
let modalSave = null, modalTyped = false, modalFrom = null;
function modal(title, body, { wide, save, saveText = 'حفظ', foot = '' } = {}) {
  modalSave = save || null; modalTyped = false;
  if (!document.querySelector('#modal-root .ov')) modalFrom = document.activeElement;
  behind(true);
  document.getElementById('modal-root').innerHTML = `<div class="ov" data-act="ovclose"><div class="md ${wide ? 'w' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="mh"><h3>${title}</h3><button class="icon-btn" data-act="mclose" aria-label="إغلاق">${ic('x')}</button></div>
    <div class="mb" id="mb">${body}</div>
    <div class="mf">${save ? `<button class="btn p" data-act="msave">${saveText}<kbd class="kb" aria-hidden="true">${KB_SAVE}</kbd></button>` : ''}<button class="btn" data-act="mclose">${save ? 'إلغاء' : 'إغلاق'}</button>${foot}<span class="merr" id="merr"></span></div></div></div>`;
  const first = document.querySelector('#mb input, #mb select'); if (first) first.focus();
  feelOpen();
}
const behind = on => ['app', 'bnav'].forEach(id => { const el = document.getElementById(id); if (el) el.inert = on; }); // the page behind an open window takes no keyboard focus
function closeModal() { const root = document.getElementById('modal-root'); feelClose(root.querySelector('.ov'), closeModal.drag); root.innerHTML = ''; modalSave = null; behind(false); if (modalFrom && modalFrom.isConnected && modalFrom !== document.body) modalFrom.focus({ preventScroll: true }); modalFrom = null; }
// a tap outside, Esc or a drag must not throw away what was typed: the first one warns, the next one closes (✕ and «إلغاء» close at once)
function keepTyped() { if (!modalSave || !modalTyped) return false; modalTyped = false; toast('اللي كتبته لسه متحفظش. لو عايز تقفل من غير حفظ، اقفل تاني', 'bad'); return true; }
document.addEventListener('input', e => { if (e.isTrusted && e.target.closest && e.target.closest('#mb')) modalTyped = true; });
ACTS.mclose = closeModal;
ACTS.ovclose = (_, el, e) => { if (e.target === el && !keepTyped()) closeModal(); };
/* put the error under the field it belongs to (and keep the summary next to the save button) */
const ERR_FIELDS = [
  [/الكمية|كمية|العدد|عدد|الناتج|الحد/, ['pl-q', 'qty', 'كمية', 'الكمية', 'عدد', 'العبوات', 'الناتج', 'حد']],
  [/سعر|السعر|تكلفة|التكلفة/, ['pl-c', 'cost', 'سعر', 'السعر', 'التكلفة']],
  [/صلاحية/, ['pl-e', 'exp', 'الصلاحية']], [/تاريخ/, ['date', 'التاريخ', 'تاريخ']],
  [/المبلغ|مبلغ|رصيد/, ['amount', 'المبلغ']], [/الخصم/, ['خصم']], [/السبب|سبب/, ['السبب', 'reason']], [/الاسم|اسم الدخول|اسم/, ['الاسم', 'اسم']],
  [/الباسورد/, ['الباسورد']], [/الدور/, ['الدور']], [/مورد/, ['المورد']], [/عميل/, ['العميل']], [/الأصناف|صنف/, ['الصنف', 'pf-grid']], [/تصفير/, ['gl-c']],
];
function clearFieldErrors(root) { root.querySelectorAll('.f-err').forEach(e => e.remove()); root.querySelectorAll('.invalid').forEach(e => { e.classList.remove('invalid'); e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); }); }
function pinError(root, msg) {
  clearFieldErrors(root);
  const fields = [...root.querySelectorAll('input.f:not([disabled]),select.f,textarea.f,.pf-grid')].filter(f => f.offsetParent !== null);
  if (!fields.length) return;
  const quoted = (msg.match(/"([^"]+)"/) || [])[1];
  let scope = fields;
  if (quoted) {
    const holder = [...root.querySelectorAll('tr,.rc,.fgrid,.pol')].find(r => r.textContent.includes(quoted) || [...r.querySelectorAll('select')].some(x => x.selectedOptions[0] && x.selectedOptions[0].textContent.includes(quoted)));
    if (holder) scope = fields.filter(f => holder.contains(f));
  }
  const labelOf = f => { const l = f.closest('label.fld'); return ((l && l.querySelector('span') ? l.querySelector('span').textContent : '') + ' ' + f.className + ' ' + (f.id || '')).trim(); };
  let target = null;
  for (const [re, keys] of ERR_FIELDS) if (re.test(msg)) { target = scope.find(f => keys.some(k => labelOf(f).includes(k))); if (target) break; }
  if (!target) target = scope.find(f => !f.value && f.tagName !== 'DIV') || (quoted ? scope[0] : null);
  if (!target) return;
  const id = 'ferr-' + Math.random().toString(36).slice(2, 8);
  target.classList.add('invalid'); target.setAttribute('aria-invalid', 'true'); target.setAttribute('aria-describedby', id);
  const anchor = target.closest('label.fld') || target.closest('td') || (target.tagName === 'DIV' ? null : target.parentElement);
  const html = `<div class="f-err" id="${id}" role="alert">${esc(msg)}</div>`;
  if (anchor) anchor.insertAdjacentHTML('beforeend', html); else target.insertAdjacentHTML('afterend', html);
  target.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  if (target.focus) target.focus({ preventScroll: true });
  const clear = () => { clearFieldErrors(root); target.removeEventListener('input', clear); target.removeEventListener('change', clear); };
  target.addEventListener('input', clear); target.addEventListener('change', clear);
}
ACTS.msave = async (_, btn) => {
  if (!modalSave || btn.disabled) return;
  btn.disabled = true; document.getElementById('merr').textContent = '';
  const mb = document.getElementById('mb'); if (mb) clearFieldErrors(mb);
  try { const ok = await modalSave(); if (ok !== false) { HAPTIC.ok(); closeModal(); afterChange(); } }
  catch (err) { HAPTIC.bad(); const t = safeMsg(err.message), m = document.getElementById('merr'); if (m) m.textContent = t; if (mb && document.body.contains(mb)) pinError(mb, t); }
  finally { if (document.body.contains(btn)) btn.disabled = false; }
};
document.addEventListener('keydown', e => {
  const ov = document.querySelector('#modal-root .ov');
  if (e.key === 'Escape' && ov) { if (!keepTyped()) closeModal(); return; }
  // rows and cards that open something on a click open with Enter or Space too
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[tabindex="0"][data-go],[tabindex="0"][data-act]') && !e.target.matches('button,a')) { e.preventDefault(); e.target.click(); }
});
async function run(fn, okMsg) { try { const r = await fn(); afterChange(); if (okMsg) toast(okMsg, 'ok'); return r; } catch (err) { toast(safeMsg(err.message), 'bad'); return null; } }
function afterChange() { if (!LIVE) flushTelegram(); render(); }
const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };

/* ---------- Telegram ---------- */
let tgBusy = false;
async function flushTelegram() {
  const st = S().settings; if (tgBusy) return;
  const pending = S().alerts.filter(a => a.tg === 'pending');
  if (!pending.length) return;
  if (!st.telegram) { pending.forEach(a => { a.tg = 'off'; }); E.save(); return; }
  if (!st.tgToken || !st.tgChat) { pending.forEach(a => { a.tg = 'noconfig'; }); E.save(); return; }
  tgBusy = true;
  for (const a of pending) {
    const icon = a.level === 'bad' ? '🔴' : a.level === 'warn' ? '🟠' : '🔵';
    try {
      const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(st.tgToken)}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: st.tgChat, text: `${icon} بوم ميت\n${a.text}` }) });
      const j = await r.json(); a.tg = j.ok ? 'sent' : 'failed'; a.tgErr = j.ok ? '' : (j.description || '');
    } catch (e) { a.tg = 'failed'; a.tgErr = 'مفيش اتصال'; }
  }
  E.save(); tgBusy = false;
  if (route.page === 'alerts') render();
}
async function testTelegram(token, chat) {
  const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: '✅ بوم ميت: تنبيهات السيستم اتوصلت بتليجرام' }) });
  const j = await r.json(); if (!j.ok) throw new Error(safeMsg(j.description, 'الرسالة متبعتتش، راجع التوكن ورقم المحادثة')); return true;
}
const TG = { sent: ['ok', 'اتبعت تليجرام'], pending: ['warn', 'في الطريق'], failed: ['bad', 'فشل الإرسال'], noconfig: ['mut', 'تليجرام مش متوصل'], off: ['mut', 'تليجرام متوقف'], demo: ['mut', 'بيانات تجريبية'], test: ['mut', 'تجربة (مش بيتبعت)'] };

/* ---------- charts (SVG) ---------- */
function bars(data, { h = 190, color = 'var(--red)', fmt = v => v, stack = null, target = null } = {}) {
  // data: [{label, v, v2?}]
  if (!data.length) return '<div class="empty">مفيش بيانات</div>';
  const W = 600, pad = 22, bot = 26, n = data.length, gap = 8;
  const tot = d => d.v + (stack ? d.v2 || 0 : 0);
  const max = Math.max(...data.map(tot), target || 0, 1);
  const bw = (W - pad * 2 - gap * (n - 1)) / n;
  let s = `<svg viewBox="0 0 ${W} ${h}" role="img">`;
  for (let i = 0; i <= 3; i++) { const y = pad + (h - pad - bot) * i / 3; s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line2)" stroke-width="1"/>`; }
  data.forEach((d, i) => {
    const x = W - pad - (i + 1) * bw - i * gap; // RTL: first item on the right
    const H = h - pad - bot;
    const h1 = d.v / max * H, h2 = stack ? (d.v2 || 0) / max * H : 0;
    const y1 = h - bot - h1;
    s += `<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(h1, 0)}" rx="4" fill="${d.c || color}"><title>${esc(d.label)}: ${esc(fmt(d.v))}</title></rect>`;
    if (stack && h2) s += `<rect x="${x}" y="${y1 - h2}" width="${bw}" height="${h2}" rx="4" fill="${stack}"><title>${esc(d.label)}: ${esc(fmt(d.v2))}</title></rect>`;
    if (n <= 16) s += `<text x="${x + bw / 2}" y="${h - bot - h1 - h2 - 5}" text-anchor="middle" class="lbl">${esc(d.top != null ? d.top : '')}</text>`;
    s += `<text x="${x + bw / 2}" y="${h - 8}" text-anchor="middle">${esc(d.label)}</text>`;
  });
  if (target) { const y = h - bot - target / max * (h - pad - bot); s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--yel)" stroke-width="2" stroke-dasharray="6 5"/>`; }
  return `<div class="chart">${s}</svg></div>`;
}
function spark(vals, color = '#fff') {
  if (vals.length < 2) return '';
  const W = 90, H = 28, max = Math.max(...vals, 1), min = Math.min(...vals, 0);
  const pts = vals.map((v, i) => `${W - i * W / (vals.length - 1)},${H - (v - min) / (max - min || 1) * H}`).join(' ');
  return `<svg class="spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
// lollipop: data oldest→newest [{label, v}], dashed daily target, glowing heads (today biggest)
function lolli(data, { target = 0, fmt = v => v, h = 230 } = {}) {
  if (!data.length) return '<div class="empty">مفيش بيانات</div>';
  const rtl = document.documentElement.dir !== 'ltr';
  const W = 640, pad = 24, bot = 28, n = data.length, H = h - pad - bot;
  const max = Math.max(...data.map(d => d.v), target, 1) * 1.08;
  const X = i => { const x = 18 + i * (W - 36) / Math.max(n - 1, 1); return rtl ? W - x : x; };
  const Y = v => pad + H - v / max * H;
  const every = Math.ceil(n / 8);
  let s = `<svg class="lolli" viewBox="0 0 ${W} ${h}" role="img" direction="ltr" style="direction:ltr"><defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><linearGradient id="stemg" gradientUnits="userSpaceOnUse" x1="0" y1="${pad + H}" x2="0" y2="${pad}"><stop offset="0" stop-color="#FF6A3D" stop-opacity="0"/><stop offset="1" stop-color="#FF6A3D" stop-opacity=".9"/></linearGradient></defs>`;
  for (let i = 0; i <= 3; i++) { const y = pad + H * i / 3; s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line2)"/>`; }
  data.forEach((d, i) => {
    const x = X(i), y = Y(d.v), last = i === n - 1, hit = target && d.v >= target;
    s += `<g class="hit"><title>${esc(d.label)} · ${esc(fmt(d.v))}</title><line class="stem" x1="${x}" x2="${x}" y1="${pad + H}" y2="${y}" stroke="${hit || last ? 'url(#stemg)' : 'var(--line)'}"/>`;
    s += `<circle cx="${x}" cy="${y}" r="${last ? 7 : 4.5}" fill="${hit || last ? '#FF7A45' : 'var(--muted)'}" ${hit || last ? 'filter="url(#glow)"' : ''}/>`;
    if (last) s += `<circle cx="${x}" cy="${y}" r="12" fill="none" stroke="#FF7A45" stroke-opacity=".35"/>`;
    s += `</g>`;
    if (i % every === (n - 1) % every) s += `<text x="${x}" y="${h - 8}" text-anchor="middle">${esc(d.label)}</text>`;
  });
  if (target) { const y = Y(target); s += `<line class="tgt" x1="0" x2="${W}" y1="${y}" y2="${y}"/><text x="${rtl ? W - 6 : 6}" y="${y - 6}" text-anchor="${rtl ? 'end' : 'start'}" style="fill:#FF7A45">الهدف ${esc(fmt(target))}</text>`; }
  return `<div class="chart">${s}</svg></div>`;
}
// progress ring: p in 0..1
function ring(p, { size = 120, sw = 12, color = 'url(#ringg)', label = '', sub = '' } = {}) {
  const r = (size - sw) / 2, C = 2 * Math.PI * r, L = Math.max(0, Math.min(1, p)) * C;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${Math.round(p * 100)}%"><defs><linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFB36B"/><stop offset=".5" stop-color="#FF6A3D"/><stop offset="1" stop-color="#D93A22"/></linearGradient></defs><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(128,128,140,.18)" stroke-width="${sw}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${L} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})" style="filter:drop-shadow(0 0 6px rgba(255,106,61,.55))"/>${label ? `<text x="50%" y="${sub ? '47%' : '53%'}" text-anchor="middle" dominant-baseline="middle" style="font:800 ${size / 5}px var(--head);fill:var(--ink)">${label}</text>` : ''}${sub ? `<text x="50%" y="66%" text-anchor="middle" style="font:600 ${size / 11}px var(--body);fill:var(--muted)">${sub}</text>` : ''}</svg>`;
}
// area chart: vals oldest→newest
function area(vals, { h = 110 } = {}) {
  if (vals.length < 2) return '';
  const rtl = document.documentElement.dir !== 'ltr';
  const W = 320, max = Math.max(...vals, 1), min = Math.min(...vals, 0), n = vals.length;
  const pts = vals.map((v, i) => { const x = i * W / (n - 1); return [rtl ? W - x : x, 8 + (h - 16) * (1 - (v - min) / (max - min || 1))]; });
  const line = pts.map(p => p.join(',')).join(' ');
  return `<svg viewBox="0 0 ${W} ${h}" width="100%" height="${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="areag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF6A3D" stop-opacity=".35"/><stop offset="1" stop-color="#FF6A3D" stop-opacity="0"/></linearGradient></defs><polygon points="${pts[0][0]},${h} ${line} ${pts[n - 1][0]},${h}" fill="url(#areag)"/><polyline points="${line}" fill="none" stroke="#FF6A3D" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function donut(parts) {
  const tot = parts.reduce((s, p) => s + p.v, 0); if (!tot) return '<div class="empty">مفيش بيانات</div>';
  const R = 52, C = 2 * Math.PI * R; let off = 0, s = `<svg viewBox="0 0 140 140" width="140" height="140" role="img"><g transform="rotate(-90 70 70)">`;
  for (const p of parts) { const L = p.v / tot * C; s += `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${p.c}" stroke-width="22" stroke-dasharray="${L} ${C - L}" stroke-dashoffset="${-off}"><title>${esc(p.label)}</title></circle>`; off += L; }
  s += `</g></svg>`;
  return `<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">${s}<div class="legend" style="flex-direction:column;gap:6px">${parts.map(p => `<span><i style="background:${p.c}"></i>${esc(p.label)} · <b style="color:var(--ink)">${pct(p.v, tot)}</b></span>`).join('')}</div></div>`;
}
function hbars(rows, fmt) { const max = Math.max(...rows.map(r => r.v), 1); return `<div class="hbars">${rows.map(r => `<div class="hbar"><span>${esc(r.label)}</span><div class="tr"><i style="width:${Math.max(r.v / max * 100, r.v ? 2 : 0)}%;background:${r.c || 'var(--red)'}"></i></div><b>${esc(fmt(r.v))}</b></div>`).join('')}</div>`; }

/* ---------- tables ---------- */
const LIMIT = {};
const NAME_COLS = new Set(['المنتج', 'الصنف', 'العميل', 'المورد', 'الحساب', 'الاسم', 'الأصل']);
const WRAP_COLS = new Set(['البيان', 'الأصناف', 'الناتج', 'الخامات', 'التفاصيل', 'التنبيه', 'السبب', 'الحركة', 'التغيير', 'الدفعات (FEFO)', 'بيورّد', 'العبوات', 'المصدر']);
function table(key, cols, rows, { onRow, empty = 'مفيش بيانات', foot } = {}) {
  const lim = XLSX_ALL ? Infinity : (LIMIT[key] || 60);
  const shown = rows.slice(0, lim);
  // short cells stay on one line; only long-text columns wrap
  const cls = c => [c.n ? 'n' : '', c.w || WRAP_COLS.has(c.t) ? 'w' : NAME_COLS.has(c.t) ? 'nm' : ''].join(' ').trim();
  const th = cols.map(c => `<th class="${cls(c)}">${c.t}</th>`).join('');
  // on phones a list of 4+ columns shows each row as a small card; data-l carries the column name for that
  const lbl = c => esc(String(c.t).replace(/<[^>]*>/g, '').trim());
  const tb = shown.map(r => `<tr class="${onRow ? 'click' : ''} ${r._cls || ''}" ${onRow ? `data-go="${esc(onRow(r))}" tabindex="0"` : ''}>${cols.map(c => { const v = c.f(r); const nil = !/</.test(String(v)) && /^\s*(—|-)?\s*$/.test(String(v ?? '')); return `<td class="${cls(c)}${nil ? ' nil' : ''}" data-l="${lbl(c)}">${v}</td>`; }).join('')}</tr>`).join('');
  return `<div class="tw${shown.length > 14 ? ' long' : ''}"><table class="t${cols.length >= 4 ? ' st' : ''}"><thead><tr>${th}</tr></thead><tbody>${tb || `<tr><td colspan="${cols.length}"><div class="empty">${empty}</div></td></tr>`}${foot || ''}</tbody></table></div>${rows.length > lim ? `<div class="more"><button class="btn sm" data-act="more" data-arg="${key}">عرض المزيد (${rows.length - lim} سطر)</button></div>` : ''}`;
}
ACTS.more = k => { LIMIT[k] = (LIMIT[k] || 60) + 100; render(); };
// hand-built lists (not made by table()) get the same phone cards: column names copied from the header.
// Skipped: forms with inputs, lists of under 4 columns, and lists inside another list.
function stackTables() {
  content().querySelectorAll('table.t:not(.st)').forEach(t => {
    if (t.parentElement.closest('table') || t.querySelector('input,select,textarea')) return;
    const th = [...t.querySelectorAll(':scope > thead > tr:last-child > th')];
    if (th.length < 4) return;
    const names = th.map(h => (h.textContent || '').trim());
    t.querySelectorAll(':scope > tbody > tr').forEach(tr => {
      const tds = [...tr.children];
      if (tds.length !== names.length) return;
      tds.forEach((td, i) => { td.dataset.l = names[i]; if (WRAP_COLS.has(names[i])) td.classList.add('w'); if (!td.children.length && /^\s*(—|-)?\s*$/.test(td.textContent)) td.classList.add('nil'); });
    });
    t.classList.add('st');
  });
}

/* ---------- shared bits ---------- */
const statusPill = st => ({ open: '<span class="pill warn">جارية</span>', closed: '<span class="pill ok">مقفولة</span>', pending: '<span class="pill warn">مستني موافقة</span>', spice: '<span class="pill info">في التوابل</span>', packing: '<span class="pill info">في التقفيل</span>', cancelled: '<span class="pill bad">اتلغت</span>', approved: '<span class="pill ok">اتوافق عليه</span>', rejected: '<span class="pill bad">مرفوض</span>' })[st] || st;
function expPill(exp) { const d = E.daysBetween(E.today(), exp); return d < 0 ? `<span class="pill bad">منتهية</span>` : d <= 3 ? `<span class="pill warn">${d ? d + ' يوم' : 'آخرها النهارده'}</span>` : `<span class="pill mut">${d} يوم</span>`; }
const expired = l => l.qty > 0 && !!l.expDate && l.expDate < E.today(); // still in the store and in the balance, but the engine never sells it
function itemOptions(filter, sel) { return S().items.filter(filter).map(i => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${esc(i.name)} · ${esc(i.code)}</option>`).join(''); }
function partnerOptions(type, sel, filter = () => true) { return S().partners.filter(p => p.type === type && filter(p)).map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join(''); }
const methodOptions = (opts, sel) => opts.map(m => `<option value="${m}" ${m === sel ? 'selected' : ''}>${esc(E.methodName(m))}</option>`).join('');
// money accounts a form may use: in (collect), pay (spend, incl. credit cards), cash (spend, no credit), move (transfers)
const ownerOnlyAcc = c => role() !== 'owner' && !!E.moneyKind(c) && c !== '1101'; // staff see the sub treasury only
function moneyAccs(mode) {
  const own = role() === 'owner';
  if (!own) return ['1101'];
  return E.ACCOUNTS.filter(a => E.LEAF.has(a.code) && a.money).filter(a => {
    const k = a.money, b = E.cashBalance(a.code);
    if (a.code === '1107' && !own) return false;
    if (a.code === '1102' && !b) return false; // the old general bank shows only while it still holds money
    if (mode === 'move') return ['cash', 'bank', 'wallet', 'gateway'].includes(k) && (!['1103', '1104'].includes(a.code) || b);
    if (['wallet', 'gateway', 'loan'].includes(k)) return false;
    if (k === 'credit') return mode === 'pay';
    return true;
  }).map(a => a.code);
}
const moneyOptions = (mode, sel, list) => (list || moneyAccs(mode)).map(c => `<option value="${c}" ${c === sel ? 'selected' : ''}>${esc(accName(c))}${E.moneyKind(c) === 'credit' || E.moneyKind(c) === 'loan' ? '' : ` · ${fm0(E.cashBalance(c))} ج`}</option>`).join('');
/* avatars: the user's photo, or their initials on a gold disc */
function avatar(u, cls = 'av') { u = u || {}; return u.avatar ? `<img class="${cls} av-img" src="${esc(u.avatar)}" alt="">` : `<span class="${cls}">${esc(initials(u.name))}</span>`; }
const userObj = id => S().users.find(x => x.id === id) || { name: E.userName(id) };
function chatter(ref) {
  const rows = S().audit.filter(a => a.ref === ref).slice().reverse();
  if (!rows.length) return '<div class="empty">مفيش حركات</div>';
  return `<div class="chatter">${rows.map(a => `<div class="m">${avatar(userObj(a.user))}<div><b>${esc(E.userName(a.user))}</b> <small>· ${tf(a.at)}</small><div>${tx(a.text)}</div></div></div>`).join('')}</div>`;
}
function periodBar(key, cur) {
  const t = E.today();
  const opts = [['month', 'الشهر ده'], ['last', 'الشهر اللي فات'], ['d30', 'آخر ٣٠ يوم'], ['all', 'من أول المدة']];
  return `<div class="seg">${opts.map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}" data-act="period" data-arg="${key}:${k}">${l}</button>`).join('')}</div>`;
}
const PERIOD = {};
function period(key, def = 'month') {
  const k = PERIOD[key] || def, t = E.today();
  if (k === 'month') return { k, from: E.monthStart(t), to: t, label: 'الشهر ده' };
  if (k === 'last') { const lm = E.addDays(E.monthStart(t), -1); return { k, from: E.monthStart(lm), to: lm, label: 'الشهر اللي فات' }; }
  if (k === 'd30') return { k, from: E.addDays(t, -29), to: t, label: 'آخر ٣٠ يوم' };
  return { k, from: '2000-01-01', to: t, label: 'من أول المدة' };
}
ACTS.period = arg => { const [k, v] = arg.split(':'); PERIOD[k] = v; render(); };
const TAB = {};
function tabs(key, list, def) { const cur = TAB[key] || def || list[0][0]; return { cur, html: `<div class="seg">${list.map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}" data-act="tab" data-arg="${key}:${k}">${l}</button>`).join('')}</div>` }; }
ACTS.tab = arg => { const [k, v] = arg.split(':'); TAB[k] = v; render(); };
const FILTER = {};
document.addEventListener('input', e => {
  const k = e.target.dataset.filter; if (!k) return;
  FILTER[k] = e.target.value; clearTimeout(e.target._t);
  e.target._t = setTimeout(() => { render(); const el = document.querySelector(`[data-filter="${k}"]`); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250);
});
const searchBox = (k, ph) => `<input class="f search" type="search" placeholder="${ph}" value="${esc(FILTER[k] || '')}" data-filter="${k}" aria-label="${ph}">`;
const hit = (q, ...fields) => { q = norm(q).trim(); return !q || fields.some(f => norm(f).includes(q)); }; // same letters rule as ⌘K: أ = ا، ة = ه، ى = ي
const match = (k, ...fields) => hit(FILTER[k], ...fields);
function barcode(code) {
  try { if (window.JsBarcode) { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); window.JsBarcode(svg, code, { format: 'CODE128', height: 46, displayValue: true, fontSize: 13, margin: 0, background: '#ffffff' }); return svg.outerHTML; } } catch (e) { /* fall through */ }
  return `<div class="mono" style="font-size:16px;letter-spacing:3px">${esc(code)}</div>`;
}

/* ---------- live mode: Supabase auth + server-side operations ---------- */
const CFG = window.BOOM_CONFIG || null;
const LIVE = !!(CFG && CFG.url && CFG.anonKey);
let SB = null, VERSION = -1, PROFILE = null, PENDING_REQ = 0;
async function countRequests() { if (!SB || !PROFILE || PROFILE.role !== 'owner') return; const { count } = await SB.from('profiles').select('user_id', { count: 'exact', head: true }).eq('role', 'pending'); PENDING_REQ = count || 0; }
const LIVE_OPS = ['purchase', 'transfer', 'cutting', 'createBatch', 'issue', 'requestCorrection', 'decideCorrection', 'closeBatch', 'invoice', 'receipt', 'supplierPayment', 'expense', 'cashTransfer', 'depreciate', 'writeOff', 'saveItem', 'savePartner', 'resetBooks', 'updateSelf', 'saveWarehouse', 'updateSettings', 'markAlertsRead', 'openingBalances', 'setRecipe', 'decideOrder',
  // Nov 2026: every operation the server accepts must be listed here, or in live mode it would only change this browser (tests check the two lists match)
  'deposit', 'payLiability', 'advance', 'advanceBack', 'custody', 'settleCustody', 'saveAccount', 'deleteAccount',
  'openButchery', 'butcheryInput', 'butcheryIssue', 'butcheryPack', 'butcheryOutput', 'butcheryDropOutput', 'butcheryEditOutput', 'butcheryDropInput', 'butcheryDropPack', 'newCutItem', 'closeButchery', 'finishMeat', 'finishSpice', 'finishPack', 'batchOutput', 'batchDropOutput', 'returnRework',
  'updateAccess', 'updateUserAccess', 'decideChange', 'editPurchaseLine', 'invoiceReturn', 'invoicePrice', 'butcheryEditInput', 'cancelButchery', 'reopenButchery', 'setCustomerPrices', 'reopenBatch', 'cancelBatch'];
let busyN = 0;
function busy(on) { busyN += on ? 1 : -1; let b = document.getElementById('busy'); if (busyN > 0 && !b) document.body.insertAdjacentHTML('beforeend', '<div class="busy" id="busy"><span class="busy-pill"><i></i>جاري الحفظ…</span></div>'); if (busyN <= 0 && b) b.remove(); }
// request id: stays the same until a save goes through, so pressing «حفظ» again after an error the server already saved is not recorded twice
const newRid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
let RID = newRid();
// only our own Arabic messages reach the screen: anything technical (English, SQL, JSON, a stack) becomes one fixed line, and the raw text goes to the console for us
const TECH_ERR = /[{}<>]|\b(?:error|exception|violates|constraint|relation|column|syntax|null value|invalid input|does not exist|schema cache|PGRST\w*|jwt|duplicate key|permission denied|row-level security|failed|fetch|ECONN\w*|timed? ?out|abort\w*|TypeError|undefined|null|NaN|(?:22|23|42|P0)\d{3})\b|\bat .+:\d+/i;
function safeMsg(m, fallback) {
  m = String(m == null ? '' : m).trim();
  if (m && m.length <= 400 && /[\u0621-\u064A]/.test(m) && !TECH_ERR.test(m)) return m;
  if (m) console.error('[shown as a fixed message]', m);
  return fallback || 'حصلت مشكلة، جرّب تاني';
}
// a dead connection must not leave «جاري الحفظ…» up forever: the request is dropped after `ms`. RID is not changed on a timeout, so saving again is not recorded twice
const SLOW_NET = 'النت ضعيف، جرّب تاني';
function timeLimit(ms) { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }
async function api(op, args, quiet) { // quiet: a background read (no «جاري الحفظ…», and the save id is left alone)
  const { data: { session } } = await SB.auth.getSession();
  if (!session) { location.reload(); throw new Error('سجل دخول تاني'); }
  if (!quiet) busy(true);
  const tl = timeLimit(25000);
  try {
    const r = await fetch(`${CFG.url}/functions/v1/erp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, apikey: CFG.anonKey }, body: JSON.stringify(quiet ? { op, args } : { op, args, rid: RID }), signal: tl.signal });
    let j = {}; try { j = await r.json(); } catch (e) { if (tl.signal.aborted) throw e; /* non-json */ }
    if (!r.ok) throw new Error(safeMsg(j.error, 'السيرفر مش بيرد، جرّب تاني'));
    if (!quiet) RID = newRid();
    return j;
  } catch (e) { if (tl.signal.aborted) throw new Error(SLOW_NET); if (e instanceof TypeError) throw new Error('مفيش اتصال بالإنترنت'); throw e; }
  finally { tl.done(); if (!quiet) busy(false); }
}
async function fetchBooks() { // cost roles read the books directly; everyone else gets the copy the server filters for their screens
  if (E.ROLES[PROFILE.role] && E.ROLES[PROFILE.role].cost) {
    const tl = timeLimit(20000);
    const { data, error } = await SB.from('erp_state').select('version,state').eq('id', 1).abortSignal(tl.signal).single(); tl.done();
    if (error) throw new Error('تعذر تحميل البيانات: ' + (tl.signal.aborted ? SLOW_NET : safeMsg(error.message)));
    return data;
  }
  const { data: { session } } = await SB.auth.getSession();
  if (!session) { location.reload(); throw new Error('سجل دخول تاني'); }
  let r, j = {}; const tl = timeLimit(20000);
  try { r = await fetch(`${CFG.url}/functions/v1/erp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, apikey: CFG.anonKey }, body: JSON.stringify({ op: 'state' }), signal: tl.signal }); j = await r.json(); }
  catch (e) { throw new Error('تعذر تحميل البيانات: ' + (tl.signal.aborted ? SLOW_NET : 'مفيش اتصال بالإنترنت')); }
  finally { tl.done(); }
  if (!r.ok || !j.state) throw new Error('تعذر تحميل البيانات: ' + safeMsg(j.error, 'السيرفر مش بيرد'));
  return { version: j.version, state: j.state };
}
async function loadState() {
  const data = await fetchBooks();
  E.setState(data.state); VERSION = data.version;
  E.S.currentUser = PROFILE.user_id;
  if (!E.S.users.some(u => u.id === PROFILE.user_id)) E.S.users.push({ id: PROFILE.user_id, username: PROFILE.username, name: PROFILE.name, role: PROFILE.role, active: PROFILE.active });
}
function liveWrap() {
  for (const op of LIVE_OPS) E[op] = async (...args) => {
    const r = await api(op, args);
    try { await loadState(); } catch (_e) { toast('اتحفظ ✓ بس الشاشة متحدثتش، هتتحدث لوحدها أول ما النت يرجع', 'ok'); } // saved: never report it as a failure
    return r.result;
  };
  E.setUser = () => { throw new Error('غير متاح'); };
  E.reset = () => { throw new Error('غير متاح'); };
}
function authShell(tab, inner) {
  return `<div class="login" style="width:100%">
    <div class="box glass"><div class="lang-pill"><button type="button" class="btn sm" data-act="lang">${LANG === 'en' ? 'العربية' : 'English'}</button><button type="button" class="icon-btn" data-act="theme" aria-label="الوضع الليلي">${ic(isDark() ? 'sun' : 'moon')}</button></div><div class="logo-tile"><img src="boom-logo.png" alt="Boom Meat"></div><h1>بوم ميت</h1><p>سيستم بوم ميت للمخازن والإنتاج والحسابات</p>
    <div class="tabs" role="tablist"><button type="button" role="tab" class="${tab === 'in' ? 'on' : ''}" aria-selected="${tab === 'in'}" data-act="login-form">تسجيل الدخول</button><button type="button" role="tab" class="${tab === 'req' ? 'on' : ''}" aria-selected="${tab === 'req'}" data-act="req-form">إنشاء حساب</button></div>
    ${inner}
    <a class="made" href="https://wiyak.co" target="_blank" rel="noopener" aria-label="Powered by WIYAK"><span>Powered by</span><img class="lt" src="wiyak-light.png" alt="WIYAK"><img class="dk" src="wiyak-dark.png" alt="WIYAK"></a></div></div>`;
}
function loginScreen(msg) {
  document.getElementById('app').innerHTML = authShell('in', `<form id="login-form" autocomplete="on" style="display:flex;flex-direction:column;gap:14px">
    <label class="fld"><span>اسم المستخدم</span><input class="f" id="lg-u" autocomplete="username" dir="ltr" required></label>
    <label class="fld"><span>الباسورد</span><input class="f" id="lg-p" type="password" autocomplete="current-password" dir="ltr" required></label>
    <button class="btn p lg" type="submit" style="justify-content:center">${ic('lock')} تسجيل الدخول</button>
    <div class="merr" id="lg-err" style="text-align:center" role="alert">${esc(msg || '')}</div>
    <button type="button" class="btn sm" id="lg-forgot" style="align-self:center">نسيت الباسورد؟</button>
    <div class="note info" id="lg-forgot-tip" hidden>كلّم المالك، وهو يعملك باسورد جديد من «المستخدمين والصلاحيات».<br>ولو انت المالك: ابعت «نسيت الباسورد» لبوت بوم ميت على تليجرام، وهيبعتلك باسورد مؤقت.</div></form>`);
  document.getElementById('lg-forgot').onclick = () => { document.getElementById('lg-forgot-tip').hidden = false; };
  document.getElementById('login-form').onsubmit = async e => {
    e.preventDefault();
    const u = val('lg-u').trim().toLowerCase(), pw = val('lg-p');
    const btn = e.target.querySelector('button'); btn.disabled = true; document.getElementById('lg-err').textContent = '';
    const { error } = await SB.auth.signInWithPassword({ email: `${u}@boom-erp.local`, password: pw });
    btn.disabled = false;
    if (error) { document.getElementById('lg-err').textContent = /invalid/i.test(error.message) ? 'اسم المستخدم أو الباسورد غلط' : /banned/i.test(error.message) ? 'طلبك لسه مستني موافقة المالك، أو الحساب موقوف' : /fetch|network/i.test(error.message) ? 'مفيش اتصال بالإنترنت' : safeMsg(error.message); return; }
    location.reload();
  };
  document.getElementById('lg-u').focus();
}
function requestForm() {
  document.getElementById('app').innerHTML = authShell('req', `<form id="req-form" novalidate style="display:flex;flex-direction:column;gap:14px">
    <p style="margin:0">حسابك هيتفعّل بعد موافقة المالك.</p>
    <label class="fld"><span>الاسم</span><input class="f" id="rq-name" autocomplete="name" required></label>
    <label class="fld"><span>اسم الدخول (إنجليزي صغير)</span><input class="f" id="rq-username" dir="ltr" autocomplete="username" required></label>
    <label class="fld"><span>الباسورد (٨ حروف على الأقل)</span><input class="f" id="rq-password" type="password" dir="ltr" autocomplete="new-password" required></label>
    <label class="fld"><span>رقم التليفون</span><input class="f" id="rq-phone" type="tel" dir="ltr" autocomplete="tel" required></label>
    <button class="btn p lg" type="submit" style="justify-content:center">${ic('plus')} إنشاء الحساب</button>
    <div class="merr" id="rq-err" style="text-align:center" role="alert"></div></form>`);
  const f = document.getElementById('req-form');
  f.onsubmit = async e => {
    e.preventDefault(); const btn = f.querySelector('button'); btn.disabled = true; clearFieldErrors(f); document.getElementById('rq-err').textContent = '';
    const body = { action: 'request', name: val('rq-name'), username: val('rq-username').trim().toLowerCase(), password: val('rq-password'), phone: val('rq-phone') };
    const tl = timeLimit(25000);
    try {
      const r = await fetch(`${CFG.url}/functions/v1/tg`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.anonKey }, body: JSON.stringify(body), signal: tl.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const el = j.field && document.getElementById('rq-' + j.field); if (el) { el.classList.add('invalid'); el.setAttribute('aria-invalid', 'true'); el.closest('label').insertAdjacentHTML('beforeend', `<div class="f-err" role="alert">${esc(safeMsg(j.error))}</div>`); el.focus(); el.addEventListener('input', () => clearFieldErrors(f), { once: true }); } else document.getElementById('rq-err').textContent = safeMsg(j.error, 'تعذر إرسال الطلب'); return; }
      f.innerHTML = `<div class="note ok" style="text-align:center"><b>اتعمل حسابك ✓</b><br>مستني موافقة المالك. أول ما يوافق تقدر تدخل باسم الدخول والباسورد اللي كتبتهم.</div><button type="button" class="btn p lg" style="justify-content:center" data-act="login-form">تسجيل الدخول</button>`;
    } catch (err) { document.getElementById('rq-err').textContent = tl.signal.aborted ? SLOW_NET : 'مفيش اتصال بالإنترنت'; }
    finally { tl.done(); if (document.body.contains(btn)) btn.disabled = false; }
  };
  document.getElementById('rq-name').focus();
}
ACTS['req-form'] = () => requestForm();
ACTS['login-form'] = () => loginScreen();
async function bootLive() {
  SB = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  const { data: { session } } = await SB.auth.getSession();
  if (!session) return loginScreen();
  const retry = m => { document.getElementById('content').innerHTML = `<div class="note bad">${esc(m)} <button class="btn sm" onclick="location.reload()">جرّب تاني</button> <button class="btn sm" data-act="logout">تسجيل الخروج</button></div>`; };
  const tl = timeLimit(20000), { data: prof, error: profErr } = await SB.from('profiles').select('*').eq('user_id', session.user.id).abortSignal(tl.signal).maybeSingle(); tl.done();
  if (profErr) return retry('تعذر تحميل البيانات: ' + SLOW_NET); // a dropped connection is not a stopped account: stay signed in
  if (!prof || !prof.active) { await SB.auth.signOut(); return loginScreen('الحساب ده موقوف أو مش متسجل'); }
  PROFILE = prof;
  if (prof.role === 'pending') {
    document.getElementById('app').innerHTML = `<div class="login" style="width:100%"><div class="box glass"><div class="logo-tile"><img src="boom-logo.png" alt="Boom Meat"></div><h1>أهلًا ${esc(prof.name)}</h1>
      <p>حسابك اتقبل. المالك لسه هيحدد الشاشات اللي هتشتغل عليها، وأول ما يحددها هتظهرلك هنا.</p>
      <button class="btn p lg" style="justify-content:center" onclick="location.reload()">تحديث</button><button class="btn" style="justify-content:center" data-act="logout">تسجيل الخروج</button></div></div>`;
    return;
  }
  try { await loadState(); } catch (e) { return retry(e.message); }
  liveWrap();
  await countRequests().catch(() => {});
  route = parse(); render();
  api('dailyCheck', []).then(async r => { if (r && !r.skipped && r.version !== VERSION) { await loadState(); if (!document.querySelector('.ov')) render(); } }).catch(() => {});
  const refresh = async () => { try { await SB.auth.getSession(); await loadState(); await countRequests().catch(() => {}); if (!document.querySelector('.ov') && !document.activeElement.matches('input,select,textarea')) render(); } catch (_) { /* offline: try again on the next wake */ } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  window.addEventListener('online', refresh);
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  // several saves in a row download the books once (1.5 s after the last one), but never later than 5 s after the first one, so
  // steady saves still refresh other screens; a screen in the background waits until it is opened again
  let pingT = 0, pingFirst = 0, pingV = 0;
  SB.channel('erp-ping').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'erp_ping' }, payload => {
    if (!payload.new || payload.new.version <= VERSION || document.visibilityState !== 'visible') return;
    clearTimeout(pingT); pingV = Math.max(pingV, payload.new.version);
    const now = Date.now(); if (!pingFirst) pingFirst = now;
    pingT = setTimeout(async () => { pingFirst = 0; if (pingV > VERSION) { try { await loadState(); await countRequests().catch(() => {}); if (!document.querySelector('.ov') && !document.activeElement.matches('input,select,textarea')) render(); } catch (_) { /* the next save or wake tries again */ } } }, Math.max(0, Math.min(1500, pingFirst + 5000 - now)));
  }).subscribe();
}

/* new-version notice: there is no service worker, so a tab left open keeps the old files after a release. While the tab is visible it reads index.html
   (every 10 minutes, and when the tab is opened again) and, if its ?v= is higher than this page's, shows one small bar. It never reloads by itself. */
const verOf = html => Math.max(0, ...Array.from(String(html).matchAll(/\.js\?v=(\d+)/g), m => +m[1]));
const MY_V = verOf(Array.from(document.scripts, s => s.getAttribute('src') || '').join(' '));
let verAt = 0, verOff = 0;
function updateBar(v) {
  if (v <= MY_V || v <= verOff || document.getElementById('upd') || document.querySelector('.ov')) return;
  document.getElementById('toasts').insertAdjacentHTML('beforeend', `<div class="toast upd" id="upd" role="status" data-v="${v}"><span>فيه تحديث جديد</span><button type="button" class="btn sm p" data-act="upd-now">تحديث</button><button type="button" class="icon-btn" data-act="upd-later" aria-label="إغلاق">${ic('x')}</button></div>`);
}
async function checkVersion() {
  if (!LIVE || !MY_V || document.visibilityState !== 'visible' || Date.now() - verAt < 60000) return;
  verAt = Date.now();
  try { const r = await fetch('index.html', { cache: 'no-store' }); if (r.ok) updateBar(verOf(await r.text())); } catch (_) { /* offline: the next check tries again */ }
}
ACTS['upd-now'] = () => { if (!document.querySelector('.ov')) location.reload(); }; // an open form is never thrown away
ACTS['upd-later'] = (_, el) => { const b = el.closest('.upd'); verOff = +b.dataset.v; b.remove(); };
if (LIVE) { setInterval(checkVersion, 600000); document.addEventListener('visibilitychange', checkVersion); window.addEventListener('focus', checkVersion); }

/* a price that looks like a typo (e.g. 20,000 instead of 200) needs a second «حفظ»: > 5,000 ج, or more than 3× / less than ⅓ of the cost (or, with no cost, of the other price) */
let PRICE_OK = '';
function priceCheck(rows) { // rows: [{ name, price, refs: [piasters…] }] — throws once with the reasons; the same values saved again go through
  const odd = rows.filter(r => r.price > 0).map(r => { const refs = r.refs.filter(x => x > 0).slice(0, 1); // the first known reference: the cost, else the other price
    const why = r.price > 500000 ? 'أكتر من 5,000 ج' : refs.some(x => r.price > x * 3) ? `أكتر من 3 أضعاف ${fm0(Math.min(...refs))} ج` : refs.some(x => r.price * 3 < x) ? `أقل من تلت ${fm0(Math.max(...refs))} ج` : '';
    return why ? `«${r.name}» ${fm0(r.price)} ج: ${why}` : ''; }).filter(Boolean);
  const sig = JSON.stringify(rows.map(r => r.price)); if (!odd.length || PRICE_OK === sig) { PRICE_OK = ''; return; }
  PRICE_OK = sig; throw new Error(`السعر ده شكله غلط: ${odd.join('، ')}. راجعه، ولو متأكد دوس «حفظ» تاني.`);
}
window.UI = { sees, priceCheck, costSale, NAV, rolesFor, LOCKED, avatar, userObj, pinError, clearFieldErrors, lang: () => LANG, E, S, esc, tx, fm, fm0, kgf, qtyf, pct, df, dfl, tf, packName, toG, toP, toI, role, canCost, isOwner, accName, initials, ic, PAGES, ACTS, go, render, page, modal, closeModal, run, toast, val, table, bars, spark, donut, hbars, lolli, ring, area, statusPill, expPill, itemOptions, partnerOptions, methodOptions, moneyAccs, moneyOptions, ownerOnlyAcc, chatter, periodBar, period, tabs, searchBox, match, hit, expired, safeMsg, barcode, TG, testTelegram, flushTelegram, content, afterChange, FILTER, TAB, ALL };
// WhatsApp chat button for any phone number on a profile (Egyptian mobiles: 01xxxxxxxxx → 201xxxxxxxxx)
window.UI.waLink = ph => { const d = String(ph || '').replace(/\D/g, ''); const n = /^01\d{9}$/.test(d) ? '2' + d : /^20?1\d{9}$/.test(d) ? d.replace(/^20?/, '20') : ''; return n ? `<a class="btn wa" href="https://wa.me/${n}" target="_blank" rel="noopener">واتساب</a>` : ''; };
window.UI.loadState = loadState; window.UI.LIVE = LIVE; window.UI.loadXLSX = loadXLSX; window.UI.api = api; window.UI.quickFor = quickFor; window.UI.runQuick = runQuick;
window.UI.profile = () => PROFILE; window.UI.pendingRequests = () => PENDING_REQ; window.UI.countRequests = countRequests; window.UI.sb = () => SB;
/* ---------- motion: page entrance, count-up numbers, cursor light + 3D tilt ---------- */
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
const FINE = matchMedia('(hover: hover) and (pointer: fine)');
function enterPage() {
  const c = content(); if (!c || CALM.matches) return;
  c.classList.remove('enter'); void c.offsetWidth; c.classList.add('enter'); // restart the entrance animation
  clearTimeout(enterPage.t); enterPage.t = setTimeout(() => c.classList.remove('enter'), 900);
  // numbers count up from zero once, on arrival
  c.querySelectorAll('.kpi b').forEach(b => {
    const node = [...b.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue)); if (!node) return;
    const full = node.nodeValue, m = full.match(/[\d,]+(\.\d+)?/); if (!m) return;
    const target = parseFloat(m[0].replace(/,/g, '')), dec = (m[1] || '').length ? m[1].length - 1 : 0; if (!target) return;
    const t0 = performance.now(), dur = 650;
    const step = now => {
      if (!node.isConnected) return;
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.nodeValue = k >= 1 ? full : full.replace(m[0], (target * e).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
// (cursor glare and 3D tilt removed on request: surfaces stay still)
function hideSplash() { const el = document.getElementById('splash'); if (el && !el.classList.contains('done')) { el.classList.add('done'); setTimeout(() => el.remove(), 400); } }
new MutationObserver((m, o) => { if (document.getElementById('content')?.childElementCount || document.querySelector('#app > .login')) { hideSplash(); o.disconnect(); } }).observe(document.getElementById('app'), { childList: true, subtree: true });
setTimeout(hideSplash, 4000); // never stay stuck on the intro
window.UI.boot = () => {
  if (LIVE) { bootLive(); return; }
  E.init(); E.watch(E.today()); E.save(); route = parse(); render(); flushTelegram();
};
/* ---------- feel (Nov 2026): touch and keyboard that respond like a native app ----------
   phones:  a window is a sheet you drag down by its top to close (it follows the finger and keeps the flick's speed);
            the open menu follows the finger and closes with a swipe; a short buzz on save (Android) or a light tick (iPhone)
   laptops: ⌘/Ctrl+Enter saves, ⌘K also runs commands, «/» searches, «?» lists the shortcuts, a window grows out of the button that opened it
   all:     long tables keep their header in view; a number that changed after a save counts to its new value once
   Written with function declarations and var: render() may run before this part of the file is reached. */
var FEEL_TAP = null; // where the last press was, so a window can grow out of that button
var KB_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
var KB_SAVE = KB_MAC ? '⌘↵' : 'Ctrl+↵';
function feelCalm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
function feelPhone() { return matchMedia('(max-width:860px)').matches; }
function feelTyping(el) { return !!(el && (el.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))); }

/* a spring (damping ratio + response in seconds, as Apple describes them); starts from the current value and speed, so it can be interrupted */
function feelSpring(from, to, v0, opt, onFrame, onDone) {
  var damping = (opt && opt.damping) || 1, response = (opt && opt.response) || 0.35;
  var k = Math.pow(2 * Math.PI / response, 2), c = 4 * Math.PI * damping / response, x = from, v = v0 || 0, last = performance.now(), id = 0;
  function step(now) {
    var dt = Math.min(0.064, (now - last) / 1000); last = now;
    while (dt > 0) { var h = Math.min(dt, 1 / 240); v += (-k * (x - to) - c * v) * h; x += v * h; dt -= h; }
    if (Math.abs(x - to) < 0.5 && Math.abs(v) < 20) { onFrame(to); if (onDone) onDone(); return; }
    onFrame(x); id = requestAnimationFrame(step);
  }
  id = requestAnimationFrame(step);
  var guard = setTimeout(function () { cancelAnimationFrame(id); onFrame(to); if (onDone) onDone(); }, 1500); // a hidden tab draws no frames: never leave it halfway
  var finish = onDone; onDone = function () { clearTimeout(guard); if (finish) finish(); };
  return function () { cancelAnimationFrame(id); clearTimeout(guard); };
}
function feelSwallowClick() { var f = function (ev) { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', f, true); setTimeout(function () { document.removeEventListener('click', f, true); }, 80); } // only the click that ends this drag
function feelSpeed(hist, now, at) { // px/s over the last 100 ms only: a finger that paused before letting go has no speed
  hist.push({ y: at, x: at, t: now }); var recent = hist.filter(function (p) { return now - p.t <= 100; });
  if (recent.length < 2) return 0; var a = recent[0], b = recent[recent.length - 1]; return (b.y - a.y) / Math.max(1, b.t - a.t) * 1000;
}
function feelProject(v) { var d = 0.998; return (v / 1000) * d / (1 - d); } // where a flick at v px/s would come to rest
function feelRubber(over, dim) { var c = 0.55; return (over * dim * c) / (dim + c * Math.abs(over)); } // soft edge instead of a hard stop

/* ---- haptics: Android buzzes; Safari has no vibration, but iOS 18+ ticks when a switch is toggled during a press ---- */
var HAPTIC = (function () {
  var sw = null, last = 0;
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function buzz(p) { var t = Date.now(); if (t - last < 300 || !navigator.vibrate || !matchMedia('(pointer:coarse)').matches) return; last = t; try { navigator.vibrate(p); } catch (_) { /* not allowed yet */ } }
  function tick() {
    if (!ios) return;
    try {
      if (!sw) { sw = document.createElement('label'); sw.setAttribute('aria-hidden', 'true'); sw.className = 'haptic-sw'; sw.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.appendChild(sw); }
      sw.click();
    } catch (_) { /* older iOS: nothing */ }
  }
  return { tick: tick, ok: function () { buzz(12); }, bad: function () { buzz([28, 60, 28]); } };
})();
document.addEventListener('pointerdown', function (e) {
  FEEL_TAP = { x: e.clientX, y: e.clientY, t: Date.now() };
  if (e.pointerType === 'touch' && e.target.closest && e.target.closest('[data-act="msave"],.btn.p')) HAPTIC.tick(); // iPhone tick lands with the finger
}, true);

/* ---- windows: grow from the button on laptops; on phones the sheet drags down to close ---- */
function feelOpen() {
  var md = document.querySelector('#modal-root .md'); if (!md || feelCalm() || feelPhone()) return;
  var tap = FEEL_TAP; if (!tap || Date.now() - tap.t > 1200) return; // opened from the keyboard: the normal entrance
  var r = md.getBoundingClientRect();
  md.style.transformOrigin = (tap.x - r.left) + 'px ' + (tap.y - r.top) + 'px';
  md.style.animation = 'none';
  md.animate([{ opacity: 0, transform: 'scale(.86)', filter: 'blur(5px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.25,1)' });
}
function feelClose(ov, drag) {
  if (!ov || feelCalm()) return;
  var md = ov.querySelector('.md'); if (!md) return;
  ov.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); }); // the leaving copy must never answer getElementById
  ov.classList.add('ov-leaving', 'no-print'); ov.removeAttribute('data-act');
  document.body.appendChild(ov);
  var done = function () { ov.remove(); };
  if (feelPhone()) {
    var h = md.getBoundingClientRect().height, y0 = drag ? drag.y : 0;
    md.style.animation = 'none'; ov.style.animation = 'none';
    setTimeout(done, 1200);
    feelSpring(y0, h + 24, drag ? drag.v : 0, { damping: 1, response: 0.32 }, function (y) { md.style.transform = 'translate3d(0,' + y + 'px,0)'; ov.style.opacity = String(Math.max(0, 1 - y / h)); }, done);
  } else {
    md.style.animation = 'none';
    var a = md.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.55)' }], { duration: 210, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = done; setTimeout(done, 400);
  }
}
document.addEventListener('pointerdown', function (e) {
  if (!feelPhone() || e.button) return;
  var md = e.target.closest && e.target.closest('#modal-root .md'); if (!md || e.target.closest('input,select,textarea')) return;
  var mh = md.querySelector('.mh'), r = md.getBoundingClientRect();
  if (!mh || e.clientY > mh.getBoundingClientRect().bottom + 6) return; // only the top of the sheet (grabber + title) drags it; the body keeps scrolling
  var ov = md.parentElement, y0 = e.clientY, y = 0, live = false, hist = [{ y: y0, t: performance.now() }];
  if (md._feelStop) md._feelStop();
  var move = function (ev) {
    var d = ev.clientY - y0;
    if (!live) { if (Math.abs(d) < 8) return; live = true; md.style.animation = 'none'; md.style.transition = 'none'; try { md.setPointerCapture(e.pointerId); } catch (_) { /* */ } }
    y = d >= 0 ? d : -feelRubber(-d, r.height);
    md.style.transform = 'translate3d(0,' + y + 'px,0)'; ov.style.opacity = String(Math.max(0.35, 1 - Math.max(0, y) / r.height * 0.8));
    hist.push({ y: ev.clientY, t: performance.now() }); if (hist.length > 12) hist.shift();
  };
  var up = function (ev) {
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
    if (!live) return;
    var v = ev.type === 'pointercancel' ? 0 : feelSpeed(hist.map(function (p) { return { y: p.y, t: p.t }; }), performance.now(), ev.clientY);
    feelSwallowClick(); // a drag is not a tap on the close button
    if (y + feelProject(v) > r.height * 0.45 && v > -150 && !keepTyped()) { closeModal.drag = { y: y, v: v }; closeModal(); closeModal.drag = null; return; }
    md._feelStop = feelSpring(y, 0, v, { damping: 0.86, response: 0.32 }, function (p) { md.style.transform = p ? 'translate3d(0,' + p + 'px,0)' : ''; ov.style.opacity = String(Math.max(0.35, 1 - Math.max(0, p) / r.height * 0.8)); }, function () { md.style.transform = ''; ov.style.opacity = ''; });
  };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
});

/* ---- the phone menu follows the finger and closes with a swipe toward its edge ---- */
document.addEventListener('pointerdown', function (e) {
  var app = document.getElementById('app');
  if (!feelPhone() || e.button || !app || !app.classList.contains('nav-open')) return;
  if (!e.target.closest || !e.target.closest('#side,.scrim')) return;
  var side = document.getElementById('side'), scrim = document.querySelector('.scrim'); if (!side) return;
  var rtl = document.documentElement.dir !== 'ltr', w = side.getBoundingClientRect().width, out = rtl ? 1 : -1; // the direction that closes it
  var x0 = e.clientX, y0 = e.clientY, x = 0, axis = '', hist = [{ x: x0, t: performance.now() }];
  if (side._feelStop) side._feelStop();
  var paint = function (p) { side.style.transform = p ? 'translateX(' + p + 'px)' : ''; if (scrim) scrim.style.opacity = String(Math.max(0, 1 - Math.abs(p) / w)); };
  var move = function (ev) {
    var dx = ev.clientX - x0, dy = ev.clientY - y0;
    if (!axis) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (axis === 'x') { side.style.transition = 'none'; if (scrim) scrim.style.transition = 'none'; } }
    if (axis !== 'x') return;
    var toward = dx * out; x = toward >= 0 ? dx : -out * feelRubber(-toward, w);
    paint(x); hist.push({ x: ev.clientX, t: performance.now() }); if (hist.length > 12) hist.shift();
  };
  var up = function (ev) {
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
    if (axis !== 'x') return;
    var v = ev.type === 'pointercancel' ? 0 : feelSpeed(hist.map(function (p) { return { y: p.x, t: p.t }; }), performance.now(), ev.clientX);
    feelSwallowClick();
    var shut = (x + feelProject(v)) * out > w * 0.4 && v * out > -150, target = shut ? out * w * 1.05 : 0;
    side._feelStop = feelSpring(x, target, v, { damping: shut ? 1 : 0.86, response: 0.3 }, paint, function () {
      if (shut) app.classList.remove('nav-open');
      side.style.transform = ''; side.style.transition = ''; if (scrim) { scrim.style.opacity = ''; scrim.style.transition = ''; }
    });
  };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
});

/* ---- keyboard ---- */
document.addEventListener('keydown', function (e) {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { var b = document.querySelector('#modal-root [data-act="msave"]'); if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
  if (e.metaKey || e.ctrlKey || e.altKey || feelTyping(e.target) || document.querySelector('#modal-root .ov,#cmd')) return;
  if (e.key === '/' && role() !== 'worker' && document.getElementById('top') && document.getElementById('top').childElementCount) { e.preventDefault(); ACTS.find(); }
  else if (e.key === '?' || e.key === '؟') { e.preventDefault(); ACTS.keys(); }
});
ACTS.keys = function () {
  var k = function (a) { return a.split(' ').map(function (x) { return '<kbd>' + x + '</kbd>'; }).join(' '); }, mod = KB_MAC ? '⌘' : 'Ctrl';
  var rows = [[k(mod + ' K'), 'بحث وأوامر: عميل، صنف، فاتورة، أو «بيع جديد»'], [k('/'), 'بحث سريع'], [k(mod + ' ↵'), 'حفظ النافذة المفتوحة'], [k('Esc'), 'قفل النافذة أو البحث'], [k('↑ ↓') + ' ' + k('↵'), 'تتنقل في نتايج البحث وتفتح'], [k('?'), 'القايمة دي']];
  modal('اختصارات الكيبورد', '<div class="keys">' + rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>');
};

/* ---- after each screen is drawn ---- */
var FEEL_NUMS = {}, FEEL_ANIM = {}; // last value per card, and counts still running (a second redraw right after a save must not cut them off)
function feelAfterRender(same) {
  document.querySelectorAll('#content .tw.long').forEach(function (tw) { if (tw._feel) return; tw._feel = 1; tw.addEventListener('scroll', function () { tw.classList.toggle('scrolled', tw.scrollTop > 2); }, { passive: true }); });
  // tab strips that slide on phones: the chosen tab is always in view, and the edge fades while there is more to slide to
  document.querySelectorAll('#content .seg, #content .tabs').forEach(function (sg) {
    if (sg.scrollWidth <= sg.clientWidth + 2) return;
    var on = sg.querySelector('.on'), a = sg.getBoundingClientRect(), b = on && on.getBoundingClientRect();
    if (b && (b.left < a.left || b.right > a.right)) sg.scrollLeft += (b.left + b.right - a.left - a.right) / 2;
    var mark = function () { var x = Math.abs(sg.scrollLeft); sg.classList.toggle('more-e', x < sg.scrollWidth - sg.clientWidth - 4); sg.classList.toggle('more-s', x > 4); };
    mark(); sg.addEventListener('scroll', mark, { passive: true });
  });
  var now = {};
  document.querySelectorAll('#content .kpi b').forEach(function (b, i) {
    var small = b.parentElement && b.parentElement.querySelector('small'), key = route.page + '|' + i + '|' + (small ? small.textContent : '');
    var walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), node = null;
    while (walker.nextNode()) { if (/\d/.test(walker.currentNode.nodeValue)) { node = walker.currentNode; break; } }
    if (!node) return;
    var m = node.nodeValue.match(/-?[\d,]+(\.\d+)?/); if (!m) return;
    var to = parseFloat(m[0].replace(/,/g, '')), dec = m[1] ? m[1].length - 1 : 0; if (!isFinite(to)) return;
    now[key] = to;
    var from = FEEL_NUMS[key], an = FEEL_ANIM[key], dur = 650, t0 = performance.now();
    if (an && an.to === to && t0 - an.t0 < dur) { from = an.from; t0 = an.t0; } // carry on with the count already running
    else if (!same || from === undefined || from === to || feelCalm()) return;
    else FEEL_ANIM[key] = { from: from, to: to, t0: t0 };
    var pre = node.nodeValue.slice(0, m.index), post = node.nodeValue.slice(m.index + m[0].length);
    var fmt = function (v) { return pre + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + post; };
    (function step(t) {
      if (!node.isConnected) return;
      var p = Math.min(1, (t - t0) / dur), e2 = 1 - Math.pow(1 - p, 3);
      node.nodeValue = fmt(p < 1 ? from + (to - from) * e2 : to);
      if (p >= 1) delete FEEL_ANIM[key];
      if (p < 1) requestAnimationFrame(step);
    })(performance.now());
    setTimeout(function () { if (node.isConnected) node.nodeValue = fmt(to); }, dur + 150); // the right number even if no frames were drawn
  });
  if (!same) FEEL_NUMS = {};
  Object.assign(FEEL_NUMS, now);
}
})();

/* BEGIN backup-sheets: a copy of supabase/functions/_shared/backup.mjs for the «نزّل كل حاجة Excel» button (backup.test.mjs checks it matches) */
(() => {
// Boom Meat ERP — the daily Excel backup: every book as sheets (rows of plain values), each money/qty sheet with a «الإجمالي» row.
// Pure JS on top of the engine so it runs the same in Node tests and in the Deno function that sends it to Telegram.
const egp = p => Math.round(p) / 100;
const kg = g => Math.round(g) / 1000;
const sum = (rows, k) => rows.reduce((s, r) => s + (typeof r[k] === 'number' ? r[k] : 0), 0);
function withTotal(head, rows, numCols) { // numCols: indexes to add up
  if (!rows.length) return [head, ['لا يوجد']];
  const tot = head.map((_, i) => (i === 0 ? 'الإجمالي' : numCols.includes(i) ? Math.round(sum(rows, i) * 1000) / 1000 : ''));
  return [head, ...rows, tot];
}

function backupSheets(E) {
  const S = E.S, T = E.today(), L = E.ledger({});
  const name = id => { try { return E.partner(id).name; } catch (_e) { return id; } };
  const it = id => { try { return E.item(id); } catch (_e) { return { name: id, unit: 'kg', code: '' }; } };
  const money = E.ACCOUNTS.filter(a => E.LEAF.has(a.code) && a.money);
  const sheets = [];

  // 1. summary
  const cust = S.partners.filter(p => p.type === 'customer'), sup = S.partners.filter(p => p.type === 'supplier');
  const stockV = S.lots.reduce((s, l) => s + (l.qty > 0 ? l.value : 0), 0);
  sheets.push({ name: 'ملخص', rows: [
    ['بوم ميت · نسخة احتياطية', T],
    ['الفلوس المتاحة (خزن + بنوك + محافظ)', egp(money.filter(a => ['cash', 'bank', 'wallet', 'gateway'].includes(a.money)).reduce((s, a) => s + E.cashBalance(a.code), 0))],
    ['علينا للكريدت والقروض', egp(-money.filter(a => ['credit', 'loan'].includes(a.money)).reduce((s, a) => s + E.cashBalance(a.code), 0))],
    ['مستحق على العملاء', egp(cust.reduce((s, p) => s + E.partnerBalance(p.id), 0))],
    ['مستحق للموردين', egp(sup.reduce((s, p) => s + E.partnerBalance(p.id), 0))],
    ['قيمة المخزون', egp(stockV)],
    ['الدفاتر متوازنة', E.integrity().every(c => c.ok) ? 'نعم' : 'لا — راجع فحص الدقة'],
  ] });

  // 2. treasury & banks
  sheets.push({ name: 'الخزنة والبنوك', rows: withTotal(['الحساب', 'الكود', 'النوع', 'الرصيد (ج)'], money.map(a => [a.name, a.code, { cash: 'خزنة', bank: 'بنك', wallet: 'محفظة', gateway: 'أونلاين', credit: 'كريدت (علينا)', loan: 'قرض (علينا)' }[a.money], egp(['credit', 'loan'].includes(a.money) ? -E.cashBalance(a.code) : E.cashBalance(a.code))]), []) });

  // 3-4. customers / suppliers
  const pRows = list => list.map(p => { const t = E.partnerTotals(p.id); return [p.name, p.phone || '', egp(t.billed), egp(t.settled), egp(t.balance)]; });
  sheets.push({ name: 'العملاء', rows: withTotal(['العميل', 'التليفون', 'إجمالي الفواتير', 'اتحصل', 'عليه'], pRows(cust), [2, 3, 4]) });
  sheets.push({ name: 'الموردين', rows: withTotal(['المورد', 'التليفون', 'إجمالي المشتريات', 'اتدفع له', 'له'], pRows(sup), [2, 3, 4]) });

  // 5. invoices
  sheets.push({ name: 'الفواتير', rows: withTotal(['الرقم', 'التاريخ', 'العميل', 'الدفع', 'الكمية (كجم)', 'الإجمالي', 'اتحصل', 'الباقي'],
    S.docs.invoices.map(v => { const paid = E.invoicePaid(v); return [v.no, v.date, name(v.customerId), E.methodName(v.method), kg(v.lines.reduce((s, l) => s + l.qty, 0)), egp(v.total), egp(paid), egp(E.invoiceDue(v))]; }), [4, 5, 6, 7]) });

  // 6. purchases, expenses
  sheets.push({ name: 'المشتريات', rows: withTotal(['الرقم', 'التاريخ', 'المورد', 'فاتورة المورد', 'الأصناف', 'الإجمالي'], S.docs.purchases.map(p => [p.no, p.date, name(p.supplierId), p.ref || '', p.lines.map(l => it(l.itemId).name).join('، '), egp(p.total)]), [5]) });
  sheets.push({ name: 'المصروفات', rows: withTotal(['الرقم', 'التاريخ', 'النوع', 'البيان', 'الدفع من', 'المبلغ'], S.docs.expenses.map(x => [x.no, x.date, E.accLabel(x.acc), x.memo || '', E.methodName(x.method), egp(x.amount)]), [5]) });

  // 7. stock (one row per lot)
  sheets.push({ name: 'المخزون', rows: withTotal(['الصنف', 'الكود', 'النوع', 'المخزن', 'الدفعة', 'الكمية', 'الوحدة', 'العبوة (جم)', 'الصلاحية', 'القيمة'],
    S.lots.filter(l => l.qty > 0).map(l => { const i = it(l.itemId); return [i.name, i.code, E.CAT_NAME[i.cat] || '', E.whName(l.wh), l.code, i.unit === 'kg' ? kg(l.qty) : l.qty, i.unit === 'kg' ? 'كجم' : 'قطعة', l.packSize || '', l.expDate || '', egp(l.value)]; }), [9]) });

  // 8. production
  sheets.push({ name: 'التشغيلات', rows: withTotal(['الرقم', 'التاريخ', 'المنتج', 'الحالة', 'الخامات (كجم)', 'الناتج (كجم)', 'الهدر (كجم)', 'التكلفة'],
    S.docs.batches.map(b => [b.no, b.date, it(b.productId).name, { open: 'لحوم', spice: 'توابل', packing: 'تقفيل', closed: 'مقفولة', cancelled: 'ملغية' }[b.status] || b.status, kg(b.status === 'closed' ? b.inputKg : E.batchKg(b)), b.status === 'closed' ? kg(b.output) : '', b.status === 'closed' ? kg(b.waste) : '', egp(b.status === 'closed' ? b.cost : E.batchCostNow(b))]), [4, 5, 6, 7]) });
  sheets.push({ name: 'الجزارة', rows: withTotal(['الرقم', 'التاريخ', 'الحالة', 'الداخل (كجم)', 'الناتج (كجم)', 'الفقد (كجم)', 'التكلفة'],
    (S.docs.butcheries || []).map(r => [r.no, r.date, { open: 'شغالة', cancelled: 'ملغية' }[r.status] || 'مقفولة', kg(E.butIn(r)), kg(E.butOut(r)), kg(E.butIn(r) - E.butOut(r)), egp(E.butCost(r))]), [3, 4, 5, 6]) });

  // 9. advances & custody
  const people = (S.staff || []).map(p => [p.name, egp(E.personBalance('advance', p.id)), egp(E.personBalance('custody', p.id))]).filter(r => r[1] || r[2]);
  sheets.push({ name: 'السلف والعهد', rows: withTotal(['الاسم', 'سلف عليه', 'عهدة معاه'], people, [1, 2]) });

  // 10. full journal, line by line
  sheets.push({ name: 'القيود', rows: withTotal(['التاريخ', 'رقم القيد', 'البيان', 'كود الحساب', 'الحساب', 'الطرف', 'مدين', 'دائن'],
    S.journal.flatMap(j => j.lines.map(l => [j.date, j.no, j.memo, l.acc, E.accLabel(l.acc), l.partner ? name(l.partner) : '', egp(l.dr), egp(l.cr)])), [6, 7]) });

  // 11. trial balance
  sheets.push({ name: 'ميزان المراجعة', rows: withTotal(['الكود', 'الحساب', 'مدين', 'دائن'], [...E.LEAF].sort().map(c => { const a = L[c] || { dr: 0, cr: 0 }; const n = a.dr - a.cr; return [c, E.accLabel(c), egp(Math.max(n, 0)), egp(Math.max(-n, 0))]; }).filter(r => r[2] || r[3]), [2, 3]) });
  return sheets;
}

// should the hourly trigger send now? 11:00 Cairo, once per day
// due from 11:00 Cairo until it goes out: a failed hour (Telegram down) is retried the next hour, not skipped for the day
const backupDue = (cairo, lastDay) => cairo.time.slice(0, 2) >= '11' && lastDay !== cairo.date;
window.BOOM_BACKUP = { backupSheets, backupDue };
})();
/* END backup-sheets */
