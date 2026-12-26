/* Boom Meat ERP — sales, customers, items, accounting, reports, admin */
(function () {
'use strict';
const U = window.UI, E = U.E, S = U.S;
const { esc, tx, fm, fm0, kgf, qtyf, pct, df, tf, packName, toG, toP, toI, canCost, isOwner, ic, PAGES, ACTS, page, modal, run, toast, val, table, bars, hbars, partnerOptions, methodOptions, chatter, periodBar, period, tabs, searchBox, match, sumBy, accName } = U;

/* ========== WHATSAPP ORDERS (placed by the bot, approved here → invoice on account; collected on delivery) ========== */
const OSTAT = { pending: ['warn', 'مستني موافقة'], approved: ['ok', 'متوافق عليه'], rejected: ['bad', 'مرفوض'] };
const opack = g => g >= 1000 ? `${g / 1000} كجم` : `${g} جم`;
const olw = l => (l.unit === 'pc' ? `${l.qty} قطعة` : `${kgf(l.qty)} كجم`); // a raw cut ordered by weight
const ofee = o => o.fee != null ? o.fee : (o.delivery && o.delivery.fee) || 0; // new orders carry the fixed delivery fee
const ogrand = o => o.total + ofee(o);
const ostage = o => o.deliveredAt ? '<span class="pill ok">اتسلّم ✓</span>' : o.outAt ? '<span class="pill info">في الطريق 🚚</span>' : '';
// what the customer thought of the delivery (asked by the bot after «الأوردر وصل», or typed in by the team)
const FBR = { 3: ['ok', '😍 ممتاز'], 2: ['info', '🙂 كويس'], 1: ['bad', '😕 محتاج يتحسن'] };
const fbPill = o => !o.feedback ? '' : o.feedback.rating ? `<span class="pill ${FBR[o.feedback.rating][0]}">${FBR[o.feedback.rating][1]}</span>` : '<span class="pill mut">💬 كتب رأيه</span>';
PAGES.orders = () => {
  const s = S(), all = (s.docs.orders || []).slice().reverse();
  const tb = tabs('ord', [['all', 'الكل'], ['pending', 'مستنية'], ['approved', 'متوافق عليها'], ['rejected', 'مرفوضة']], 'pending');
  const rows = all.filter(o => (tb.cur === 'all' || o.status === tb.cur) && match('oq', o.no, o.name, o.phone, o.address));
  const pend = all.filter(o => o.status === 'pending'), unpaid = all.filter(o => o.status === 'approved' && !o.receiptNo && E.orderDue(o) > 0);
  const card = o => `<a class="oc ${o.status}" href="#order/${esc(o.id)}">
      <div class="oc-a"><b class="mono">${esc(o.no)}</b>${o.test ? '<span class="pill mut">تجربة</span>' : ''}${o.channel === 'messenger' ? '<span class="pill info">ماسنجر</span>' : o.channel === 'instagram' ? '<span class="pill info">إنستجرام</span>' : ''}<small>${tf(o.at)}</small></div>
      <div class="oc-b"><b>${esc(o.name)}</b>${o.kind === 'wholesale' ? ' <span class="pill red">جملة</span>' : ''}<small class="mono">${esc(o.phone)}</small></div>
      <div class="oc-c">${o.lines.map(l => `<span>${l.raw ? `${esc(l.name)} <em>${olw(l)}</em>` : `${l.count} × ${esc(l.name)} <em>${opack(l.packSize)}</em>`}</span>`).join('')}</div>
      <div class="oc-d"><b>${fm(ogrand(o))} ج</b><small>${E.ORDER_METHODS[o.method] || ''}${o.proof ? (o.proof.status === 'ok' ? ' · ✅ التحويل وصل' : o.proof.status === 'rejected' ? ' · ❌ التحويل موصلش' : ' · 📎 صورة تحويل مستنية') : ''}${o.card && o.card.status === 'paid' ? ' · 💳 الفيزا اتدفعت' : ''}</small></div>
      <div class="oc-e"><span class="pill ${OSTAT[o.status][0]}">${OSTAT[o.status][1]}</span>${o.status === 'approved' ? (o.receiptNo ? '<span class="pill ok">اتحصّل</span>' : !E.orderDue(o) ? '<span class="pill mut">مفيش باقي</span>' : o.paidAmount ? '<span class="pill warn">باقي التوصيل</span>' : '<span class="pill warn">لسه متحصلش</span>') : ''}${o.status === 'approved' && !o.sentAt ? '<span class="pill info">مستني الإرسال</span>' : ''}${ostage(o)}${fbPill(o)}</div>
      <span class="oc-go" aria-hidden="true">${ic('menu')}</span></a>`;
  page('طلبات واتساب', `<div class="kpis"><div class="kpi main"><small>مستنية موافقة</small><b>${pend.length}</b><span class="t">${fm0(sumBy(pend, ogrand))} ج شامل التوصيل</span></div>
      <div class="kpi"><small>متوافق عليها ولسه متحصلتش</small><b>${unpaid.length}</b><span class="t">${fm0(sumBy(unpaid, E.orderDue))} ج</span></div></div>
    <div class="bar">${tb.html}${searchBox('oq', 'ابحث برقم الطلب أو الاسم أو التليفون')}</div>
    <div class="ocs">${rows.map(card).join('') || '<div class="card"><div class="bd"><div class="empty">مفيش طلبات هنا</div></div></div>'}</div>
    <p class="crumb" style="margin-top:12px">دوس على أي طلب تشوف تفاصيله وصورة التحويل ومين وافق عليه.${all.some(o => o.test) ? ' الطلبات اللي عليها «تجربة» جاية من رقم تجربة البوت: مبتتحولش لفاتورة، فمفيهاش موافقة.' : ''}</p>`);
};
/* ========== CUSTOMER OPINIONS: every delivered order the customer rated or wrote about ========== */
PAGES.reviews = () => {
  const done = (S().docs.orders || []).filter(o => o.deliveredAt && !o.test).slice().reverse();
  const got = done.filter(o => o.feedback), rated = got.filter(o => o.feedback.rating), asked = done.filter(o => o.fbAskedAt);
  const cnt = r => rated.filter(o => o.feedback.rating === r).length, happy = cnt(3) + cnt(2);
  const tb = tabs('rev', [['all', 'الكل'], ['3', FBR[3][1]], ['2', FBR[2][1]], ['1', FBR[1][1]], ['wait', 'لسه مردوش']], 'all');
  const rows = (tb.cur === 'wait' ? asked.filter(o => !o.feedback) : tb.cur === 'all' ? got : got.filter(o => String(o.feedback.rating) === tb.cur)).filter(o => match('rvq', o.no, o.name, o.phone, o.feedback ? o.feedback.text : ''));
  const cols = [{ t: 'الطلب', f: o => `<b class="mono">${esc(o.no)}</b>` }, { t: 'العميل', f: o => `<b>${esc(o.name)}</b><br><small class="mono">${esc(o.phone)}</small>` },
    { t: 'التقييم', f: o => fbPill(o) || '<span class="pill warn">مستنيين رده</span>' }, { t: 'قال إيه', w: 1, f: o => o.feedback && o.feedback.text ? esc(o.feedback.text) : '<span class="crumb">—</span>' },
    { t: 'اتسلّم', f: o => tf(o.deliveredAt) }, { t: 'الرأي', f: o => o.feedback ? tf(o.feedback.at) + (o.feedback.via === 'staff' ? '<br><small class="crumb">سجّله الفريق</small>' : '') : '—' }];
  page('آراء العملاء', `<div class="kpis"><div class="kpi main"><small>العملاء الراضيين</small><b>${rated.length ? Math.round(happy * 100 / rated.length) + '٪' : '—'}</b><span class="t">${rated.length ? `${happy} من ${rated.length} قيّموا` : 'مفيش تقييمات لسه'}</span></div>
      <div class="kpi"><small>${FBR[3][1]}</small><b>${cnt(3)}</b></div><div class="kpi"><small>${FBR[2][1]}</small><b>${cnt(2)}</b></div><div class="kpi"><small>${FBR[1][1]}</small><b>${cnt(1)}</b><span class="t">${cnt(1) ? 'كلّمهم وحلّ المشكلة' : ''}</span></div></div>
    <div class="bar">${tb.html}${searchBox('rvq', 'ابحث بالاسم أو رقم الطلب أو كلمة من الرأي')}</div>
    <p class="crumb" style="margin:0 0 12px">البوت بيسأل العميل عن رأيه على الواتساب أول ما تدوس «الأوردر وصل».${asked.length ? ` لحد دلوقتي اتسأل ${asked.length}، وردّ منهم ${asked.filter(o => o.feedback).length}.` : ''}</p>
    <div class="card"><div class="bd">${table('rev', cols, rows, { onRow: o => 'order/' + o.id, empty: tb.cur === 'wait' ? 'مفيش حد مستنيين رده' : 'مفيش آراء هنا لسه. البوت بيسأل العميل عن رأيه أول ما تدوس «الأوردر وصل».' })}</div></div>`);
};
const OACT = { placed: 'وصل الطلب من الواتساب', delivery: 'اتحدد التوصيل', send: 'اتبعت للعميل', proof: 'العميل بعت صورة التحويل', proof_rejected: 'التحويل موصلش، واتطلب من العميل يبعته تاني', approved: 'اتوافق على الطلب واتعملت الفاتورة', rejected: 'اترفض الطلب', paid: 'اتسجل إن الفلوس اتحصّلت', proof_ok: 'التحويل وصل', out: 'الأوردر خرج للتوصيل', delivered: 'الأوردر وصل للعميل واتقفل', invoice_sent: 'الفاتورة اتبعتت للعميل على الواتساب', confirm_sent: 'تأكيد الأوردر اتبعت للعميل', edited: 'اتعدّل الطلب', deleted: 'اتمسح', fb_asked: 'البوت سأل العميل عن رأيه', feedback: 'رأي العميل' };
const PSTAT = { pending: '<span class="pill warn">مستنية مراجعة</span>', ok: '<span class="pill ok">التحويل وصل</span>', rejected: '<span class="pill bad">التحويل موصلش</span>' };
const whoName = by => by === 'bot' ? 'بوت الواتساب' : by === 'telegram' ? 'المالك من تليجرام' : by ? E.userName(by) : '—';
function orderTimeline(o) {
  let ev = (o.log || []).map(x => ({ at: x.at, by: x.by, action: x.action, note: x.note }));
  if (!ev.length) { // older orders: rebuild what we know
    ev.push({ at: o.at, by: 'bot', action: 'placed' });
    if (o.proof) ev.push({ at: o.proof.at, by: 'bot', action: 'proof' });
    if (o.status === 'approved') ev.push({ at: o.decidedAt, by: o.decidedBy, action: 'approved', note: o.invoiceNo });
    if (o.status === 'rejected') ev.push({ at: o.decidedAt, by: o.decidedBy, action: 'rejected', note: o.reason });
    if (o.receiptNo) ev.push({ at: o.paidAt, by: o.paidBy, action: 'paid', note: o.receiptNo });
  }
  return `<ol class="tl">${ev.map(x => `<li class="tl-${esc(x.action)}"><b>${esc(OACT[x.action] || x.action)}</b><small>${x.at ? tf(x.at) : ''} · ${esc(whoName(x.by))}${x.note ? ' · ' + esc(x.note) : ''}</small></li>`).join('')}</ol>`;
}
async function proofSrc(o) {
  if (!o.proof) return '';
  if (o.proof.dataUrl) return o.proof.dataUrl;
  try { const r = await U.api('orderProofUrl', [{ id: o.id }]); const u = r && r.result ? (r.result.url || r.result) : (r && r.url); return typeof u === 'string' ? u : ''; }
  catch (_) { return ''; }
}
/* ---------- order review: delivery fee + time, live receipt preview, send ---------- */
const ODRAFT = {};
const ETA_CHIPS = ['خلال ساعة', 'خلال ساعتين', 'النهارده بالليل', 'بكرة الصبح'];
const dlv = o => o.delivery || {};
const draftOf = o => ODRAFT[o.id] || (ODRAFT[o.id] = { fee: dlv(o).fee != null ? String(dlv(o).fee / 100) : '', eta: (dlv(o).eta && dlv(o).eta.text) || '', at: (dlv(o).eta && dlv(o).eta.at) || '', note: dlv(o).note || '' });
const egp2 = p => (p / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// The receipt the customer gets, rendered from the order (+ the draft while reviewing)
function receiptHTML(o, d) {
  const co = S().settings.company || {}, rate = S().settings.vatRate || 0;
  const fee = o.fee != null ? o.fee : d ? Math.round((parseFloat(d.fee) || 0) * 100) : (dlv(o).fee || 0);
  const total = o.total + fee;
  const transferOk = o.proof && o.proof.status === 'ok';
  const inv = o.invoiceId && S().docs.invoices.find(v => v.id === o.invoiceId), back = inv ? E.invoiceReturned(inv) : 0;
  const net = Math.round((total - back) * 100 / (100 + rate)), vat = total - back - net;
  const paid = o.receiptNo ? (back && o.paidAmount) || total : o.paidAmount ? o.paidAmount : transferOk ? ogrand(o) : 0, due = o.receiptNo ? 0 : inv && !d ? E.orderDue(o) : total - back - paid;
  const eta = d ? (d.eta || '') : (dlv(o).eta && dlv(o).eta.text) || '', note = d ? d.note : dlv(o).note;
  const when = new Date((o.at || '').replace(' ', 'T'));
  const dt = isNaN(when) ? '' : when.toLocaleString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  return `<div class="rcp" dir="rtl">
    <div class="rcp-h"><div class="lg"><img src="boom-logo.png" alt=""></div><div><b>${esc(co.name || 'بوم ميت للحوم')}</b><small>${rate ? 'فاتورة ضريبية مبسطة' : 'فاتورة'}</small></div>${paid && !due ? '<div class="stamp">✓ مدفوع</div>' : ''}</div>
    <div class="rcp-b">
      <div class="r"><span>رقم الفاتورة</span><span class="mono">${esc(o.invoiceNo || 'بعد الموافقة')}</span></div>
      <div class="r"><span>الطلب</span><span class="mono">${esc(o.no)}</span></div>
      ${dt ? `<div class="r"><span>التاريخ</span><b>${esc(dt)}</b></div>` : ''}
      <div class="r"><span>العميل</span><b>${esc(o.name)}</b></div>
      <hr>
      ${o.lines.map(l => `<div class="it"><span>${esc(l.name)}<small>${l.raw ? olw(l) : `${l.count} × ${opack(l.packSize)}`} · ${fm0(l.pricePerKg)} ج ${l.unit === 'pc' ? 'للقطعة' : 'للكيلو'}</small></span><b>${egp2(l.amount)}</b></div>`).join('')}
      ${fee ? `<div class="it"><span>التوصيل</span><b>${egp2(fee)}</b></div>` : ''}
      ${back ? `<div class="it"><span>مرتجع</span><b>−${egp2(back)}</b></div>` : ''}
      <hr>
      <div class="r"><span>الصافي</span><b>${egp2(net)}</b></div>
      ${vat ? `<div class="r"><span>ضريبة القيمة المضافة ${rate}٪</span><b>${egp2(vat)}</b></div>` : ''}
      <div class="r"><span>الدفع</span><b>${esc(E.ORDER_METHODS[o.method] || '')}</b></div>
      <div class="grand"><span>الإجمالي</span><b>${egp2(total - back)} ج</b></div>
      ${paid && due ? `<div class="r due"><span>مدفوع ${egp2(paid)} ج</span><b>باقي ${egp2(due)} ج عند الاستلام</b></div>` : ''}
      ${eta ? `<div class="eta">🚚 ميعاد التوصيل: <b>${esc(eta)}</b></div>` : ''}
      ${note ? `<div class="eta note">${esc(note)}</div>` : ''}
    </div>
    <div class="rcp-f"><b>شكراً إنك اخترت بوم ميت</b><br>${esc(co.address || '')} · ${esc((co.phone || '').replace(/[()+\s]/g, '').replace(/^2/, ''))}<br>رقم التسجيل الضريبي ${esc(co.taxId || '')}</div>
  </div>`;
}
function reviewPanel(o) {
  const d = draftOf(o), approved = o.status === 'approved', sent = !!o.sentAt;
  const cash = o.method !== 'instapay' && o.method !== 'card', fullyPaid = !!o.receiptNo;
  const head = !approved ? 'راجع الطلب قبل الموافقة' : sent ? 'اتبعت للعميل' : 'جاهز يتبعت للعميل';
  const sub = !approved ? 'حدد التوصيل وشوف الفاتورة زي ما العميل هيستلمها' : cash && !fullyPaid ? 'الكاش: العميل بيستلم التأكيد وميعاد التوصيل دلوقتي، والفاتورة بتتبعتله بعد التحصيل' : 'العميل هيستلم التأكيد وميعاد التوصيل والفاتورة';
  const form = `<div class="rv-form">
      ${!approved && o.fee == null ? `<label class="fld"><span>التوصيل (ج)</span><input class="f" id="rv-fee" type="number" inputmode="decimal" min="0" step="1" placeholder="0" value="${esc(d.fee)}"></label>` : `<div class="kv"><div><span>التوصيل</span><b>${ofee(o) ? fm(ofee(o)) + ' ج' : 'مجاني'}</b></div></div>`}
      <label class="fld"><span>ميعاد التوصيل</span><input class="f" id="rv-eta" maxlength="80" placeholder="مثلاً: خلال ساعتين" value="${esc(d.eta)}"></label>
      <div class="chips rv-chips">${ETA_CHIPS.map(t => `<button type="button" class="chip ${d.eta === t ? 'on' : ''}" data-act="rv-eta" data-arg="${esc(t)}">${t}</button>`).join('')}</div>
      <label class="fld"><span>ملاحظة للعميل (اختياري)</span><input class="f" id="rv-note" maxlength="160" placeholder="مثلاً: المندوب هيكلمك قبلها بنص ساعة" value="${esc(d.note)}"></label>
      <div class="rv-acts">${!approved
        ? (o.test ? '<div class="note">ده طلب تجربة: مينفعش يتوافق عليه.</div>' : `<button class="btn p lg" data-act="rv-approve" data-arg="${o.id}">${ic('check')} وافق واعمل الفاتورة</button>`)
        : `<button class="btn p lg" data-act="rv-send" data-arg="${o.id}">${ic('send')} ${sent ? 'ابعت للعميل تاني' : 'ابعت للعميل'}</button>${dlv(o).setAt ? `<button class="btn" data-act="rv-eta-save" data-arg="${o.id}">غيّر ميعاد التوصيل بس</button>` : ''}`}</div>
      ${approved && cash && !fullyPaid ? '<div class="note info">الفاتورة لسه متبعتتش. بتتبعت للعميل لوحدها أول ما تدوس «الأوردر وصل» (الكاش بيتسجل ساعتها).</div>' : ''}
    </div>`;
  return `<div class="card rv"><div class="hd"><h3>${head}</h3><span class="sub">${sub}</span></div><div class="bd rv-grid">${form}<div class="rv-prev"><small class="crumb">اللي العميل هيستلمه على الواتساب</small><div id="rv-receipt">${receiptHTML(o, d)}</div></div></div></div>`;
}
PAGES.order = id => {
  const o = ordOf(id); if (!o) { U.go('orders'); return; }
  const c = o.customerId ? S().partners.find(p => p.id === o.customerId) : null;
  const canAct = ['owner', 'sales', 'accountant'].includes(U.role());
  const proofWaiting = o.proof && o.proof.status === 'pending' && !o.receiptNo;
  const canShip = o.status === 'approved' && !o.test && !o.deliveredAt && ((o.method !== 'instapay' && o.method !== 'card') || !!o.receiptNo); // InstaPay / Paymob card ship once the money is in
  const acts = !canAct ? '' : (proofWaiting ? `<button class="btn p" data-act="ord-proof-ok" data-arg="${o.id}">${ic('check')} التحويل وصل</button><button class="btn" data-act="ord-nopay" data-arg="${o.id}">التحويل موصلش</button>` : '')
    + (o.status === 'approved' && !o.receiptNo && o.method === 'instapay' && !proofWaiting && E.orderDue(o) > 0 ? `<button class="btn" data-act="ord-paid" data-arg="${o.id}">${ic('cash')} الفلوس اتحصّلت</button>` : '')
    + (canShip && !o.outAt ? `<button class="btn ${proofWaiting ? '' : 'p'}" data-act="ord-out" data-arg="${o.id}">🚚 الأوردر خرج</button>` : '')
    + (canShip ? `<button class="btn ${o.outAt ? 'p' : ''}" data-act="ord-delivered" data-arg="${o.id}">${ic('check')} الأوردر وصل</button>` : '')
    + (o.status === 'pending' ? `<button class="btn" data-act="ord-no" data-arg="${o.id}">ارفض الطلب</button>` : '')
    + (o.test ? `<button class="btn dan" data-act="ord-del" data-arg="${o.id}">امسح طلب التجربة</button>` : '');
  const wa = U.waLink(o.phone);
  page(`طلب ${esc(o.no)}`, `<div class="bar"><span class="pill ${OSTAT[o.status][0]}">${OSTAT[o.status][1]}</span>${o.receiptNo ? '<span class="pill ok">اتحصّل</span>' : ''}${ostage(o)}${o.test ? '<span class="pill mut">تجربة</span>' : ''}<span class="grow"></span>${acts}</div>
    ${canAct && o.status !== 'rejected' && !o.deliveredAt ? reviewPanel(o) : ''}
    <div class="grid g-main">
      <div style="display:grid;gap:16px;align-content:start">
      <div class="card"><div class="hd"><h3>الطلب</h3><span class="sub">${tf(o.at)}</span></div><div class="bd">
        <div class="tw"><table class="t"><thead><tr><th>المنتج</th><th>العبوة</th><th class="n">العدد</th><th class="n">الكمية</th><th class="n">سعر الكيلو</th><th class="n">القيمة</th></tr></thead><tbody>
          ${o.lines.map(l => `<tr><td class="nm"><b>${esc(l.name)}</b></td><td>${l.raw ? 'بالوزن' : opack(l.packSize)}</td><td class="n">${l.raw ? '—' : l.count}</td><td class="n">${l.raw && l.unit === 'pc' ? l.qty + ' قطعة' : kgf(l.qty) + ' كجم'}</td><td class="n">${fm(l.pricePerKg)}</td><td class="n"><b>${fm(l.amount)}</b></td></tr>`).join('')}
          ${ofee(o) ? `<tr><td class="nm">التوصيل</td><td></td><td></td><td></td><td></td><td class="n">${fm(ofee(o))}</td></tr>` : ''}
          <tr class="tot"><td colspan="5">الإجمالي${ofee(o) ? ' والتوصيل' : ''}</td><td class="n">${fm(ogrand(o))}</td></tr></tbody></table></div>
        ${o.note ? `<div class="note" style="margin-top:12px"><b>ملاحظة العميل:</b> ${esc(o.note)}</div>` : ''}
        ${o.reason ? `<div class="note bad" style="margin-top:12px"><b>سبب الرفض:</b> ${esc(o.reason)}</div>` : ''}
      </div></div>
      <div class="card"><div class="hd"><h3>اللي حصل في الطلب</h3><span class="sub">مين عمل إيه وإمتى</span></div><div class="bd">${orderTimeline(o)}</div></div>
      </div>
      <div style="display:grid;gap:16px;align-content:start">
        <div class="card"><div class="hd"><h3>العميل</h3></div><div class="bd">
          <div class="kv"><div><span>الاسم</span><b>${c ? `<a href="#customer/${esc(c.id)}">${esc(o.name)}</a>` : esc(o.name)}</b></div><div><span>التليفون</span><b class="mono">${esc(o.phone)}</b></div><div><span>النوع</span><b>${o.kind === 'wholesale' ? 'جملة' : 'قطاعي'}</b></div><div><span>الدفع</span><b>${E.ORDER_METHODS[o.method] || '—'}</b></div></div>
          <p style="margin:12px 0 10px"><b>العنوان:</b> ${esc(o.address)}</p>
          <div class="bar" style="margin:0">${wa}${o.location && o.location.lat ? `<a class="btn" href="https://maps.google.com/?q=${encodeURIComponent(o.location.lat + ',' + o.location.lng)}" target="_blank" rel="noopener">${ic('send')} افتح اللوكيشن</a>` : ''}${o.invoiceId ? `<a class="btn" href="#invoice/${esc(o.invoiceId)}">${ic('bill')} الفاتورة ${esc(o.invoiceNo)}</a>` : ''}</div>
        </div></div>
        ${o.deliveredAt ? `<div class="card"><div class="hd"><h3>رأي العميل</h3>${o.feedback ? `<span class="sub">${tf(o.feedback.at)}</span><div class="tools">${fbPill(o)}</div>` : ''}</div><div class="bd">
          ${o.feedback ? `${o.feedback.text ? `<p class="fb-q">«${esc(o.feedback.text)}»</p>` : '<p class="crumb" style="margin:0 0 10px">اختار التقييم ومكتبش تفاصيل.</p>'}<small class="crumb">${o.feedback.via === 'staff' ? 'سجّله ' + esc(whoName(o.feedback.by)) : 'من العميل على الواتساب'}</small>` : `<div class="empty">${o.fbAskedAt ? 'البوت سأل العميل عن رأيه، ولسه مردش.' : 'العميل لسه متسألش عن رأيه.'}</div>`}
          ${canAct ? `<div class="bar" style="margin:12px 0 0"><button class="btn" data-act="ord-fb" data-arg="${o.id}">${o.feedback ? 'عدّل أو زوّد على الرأي' : 'سجّل رأي العميل'}</button></div>` : ''}
        </div></div>` : ''}
        <div class="card"><div class="hd"><h3>صورة التحويل</h3>${o.proof ? `<span class="sub">${tf(o.proof.at)}</span><div class="tools">${PSTAT[o.proof.status || 'pending']}</div>` : ''}</div><div class="bd" id="proof-box">${o.proof ? '<div class="empty">بتحمّل الصورة…</div>' : `<div class="empty">${o.method === 'instapay' ? 'العميل لسه مبعتش صورة التحويل.' : 'الدفع كاش عند الاستلام، مفيش تحويل.'}</div>`}</div></div>
      </div>
    </div>`, { crumb: '<a href="#orders">طلبات واتساب</a> / ' + esc(o.no) });
  // live preview while typing (no full re-render, so focus stays in the field)
  const d = draftOf(o), redraw = () => { const box = document.getElementById('rv-receipt'); if (box) box.innerHTML = receiptHTML(o, d); };
  [['rv-fee', 'fee'], ['rv-eta', 'eta'], ['rv-note', 'note']].forEach(([elId, k]) => { const el = document.getElementById(elId); if (el) el.oninput = () => { d[k] = el.value; redraw(); document.querySelectorAll('.rv-chips .chip').forEach(ch => ch.classList.toggle('on', ch.dataset.arg === d.eta)); }; });
  if (o.proof) proofSrc(o).then(src => { const box = document.getElementById('proof-box'); if (!box) return; box.innerHTML = src ? `<a href="${esc(src)}" target="_blank" rel="noopener" class="proof"><img src="${esc(src)}" alt="صورة التحويل"></a><small class="crumb">دوس على الصورة تفتحها كبيرة.</small>` : '<div class="note bad">الصورة مش متاحة دلوقتي. جرّب تحدّث الصفحة.</div>'; });
};
const etaOf = d => d.eta ? { text: d.eta.trim(), ...(d.at ? { at: d.at } : {}) } : null;
ACTS['rv-eta'] = t => { const o = ordOf(U.route ? U.route().id : location.hash.split('/')[1]); const id = location.hash.split('/')[1]; const d = ODRAFT[id]; if (!d) return; d.eta = t; const el = document.getElementById('rv-eta'); if (el) el.value = t; document.querySelectorAll('.rv-chips .chip').forEach(ch => ch.classList.toggle('on', ch.dataset.arg === t)); const box = document.getElementById('rv-receipt'); if (box) box.innerHTML = receiptHTML(ordOf(id), d); };
ACTS['rv-approve'] = async id => {
  const o = ordOf(id), d = draftOf(o), fee = Math.round((parseFloat(d.fee) || 0) * 100);
  if (fee < 0 || fee > 100000) return toast('رسوم التوصيل مش منطقية', 'bad');
  if (!d.eta.trim()) { const el = document.getElementById('rv-eta'); if (el) el.focus(); toast('اكتب ميعاد التوصيل أو اختار واحد', 'bad'); return; }
  const r = await run(() => E.decideOrder({ id, action: 'approve', deliveryFee: fee, eta: etaOf(d), note: d.note.trim() }), 'اتوافق على الطلب. راجع وابعت للعميل');
  if (r) delete ODRAFT[id];
};
ACTS['rv-send'] = async id => { const o = ordOf(id), d = draftOf(o);
  if (d.eta.trim() && (!dlv(o).eta || dlv(o).eta.text !== d.eta.trim() || (dlv(o).note || '') !== d.note.trim())) { const ok = await run(() => E.decideOrder({ id, action: 'eta', eta: etaOf(d), note: d.note.trim() })); if (!ok) return; }
  const r = await run(() => E.decideOrder({ id, action: 'send' }), o.method !== 'instapay' && !o.receiptNo ? 'اتبعت التأكيد وميعاد التوصيل. الفاتورة بتتبعت بعد التحصيل' : 'اتبعتت الفاتورة وميعاد التوصيل للعميل');
  if (r) delete ODRAFT[id];
};
ACTS['rv-eta-save'] = async id => { const o = ordOf(id), d = draftOf(o); if (!d.eta.trim()) return toast('اكتب ميعاد التوصيل', 'bad');
  const r = await run(() => E.decideOrder({ id, action: 'eta', eta: etaOf(d), note: d.note.trim() }), 'اتغير الميعاد' + (o.sentAt ? ' والعميل هيجيله رسالة' : ''));
  if (r) delete ODRAFT[id]; };
ACTS['ord-proof-ok'] = id => modal('التحويل وصل؟', `<p>اتأكدت إن التحويل وصل حسابك؟ العميل هيجيله «التحويل وصل ✅، هنراجع طلبك ونبعتلك الفاتورة وميعاد التوصيل».</p>`, { saveText: 'أيوه، وصل', save: async () => { await E.decideOrder({ id, action: 'proofok' }); U.afterChange(); toast('اتسجل إن التحويل وصل', 'ok'); } });


const ordOf = id => (S().docs.orders || []).find(o => o.id === id);
ACTS['ord-ok'] = id => { const o = ordOf(id); modal(`موافقة على ${esc(o.no)}`, `<p>هتتعمل فاتورة <b>آجل</b> بـ <b>${fm(o.total)}</b> على <b>${esc(o.name)}</b>، وهيتخصم من الفريزر:</p><p>${o.lines.map(l => l.raw ? `${esc(l.name)} ${olw(l)}` : `${l.count} × ${esc(l.name)} ${opack(l.packSize)}`).join('<br>')}</p><p>الدفع عند التسليم: ${E.ORDER_METHODS[o.method]}.</p>`, { saveText: 'وافق واعمل الفاتورة', save: async () => { await E.decideOrder({ id, action: 'approve' }); U.afterChange(); toast('اتوافق على الطلب واتعملت الفاتورة', 'ok'); } }); };
ACTS['ord-no'] = id => { const o = ordOf(id), paidIn = E.orderPaidIn(o); modal(`رفض ${esc(o.no)}`, `${paidIn ? `<div class="note bad">الطلب ده <b>مدفوع</b>: وصل <b>${fm(paidIn)} ج</b> ${o.card && o.card.status === 'paid' ? `فيزا (عملية Paymob <span class="mono">${esc(o.card.txId)}</span>). لو رفضته لازم ترجّع الفلوس للعميل من Paymob Dashboard.` : 'إنستاباي. لو رفضته لازم ترجّع الفلوس للعميل بتحويل.'}</div>` : ''}<p class="crumb">البوت هيبلغ العميل على الواتساب بلطف إن الطلب مش هيكمل.</p><label class="fld"><span>السبب (اختياري)</span><input class="f" id="ord-reason" maxlength="200" placeholder="مثلاً: العنوان برا منطقة التوصيل"></label>`, { saveText: 'ارفض الطلب', save: async () => { await E.decideOrder({ id, action: 'reject', reason: val('ord-reason') }); U.afterChange(); toast('اترفض الطلب', 'ok'); } }); };
ACTS['ord-paid'] = id => { const o = ordOf(id); const insta = o.method === 'instapay';
  modal(insta ? `التحويل وصل · ${esc(o.no)}` : `تحصيل ${esc(o.no)}`, `<p>${insta ? 'اتأكدت إن التحويل وصل حسابك؟' : 'الفلوس اتحصّلت من العميل؟'} هيتسجل تحصيل <b>${fm(E.orderDue(o))} ج</b> من <b>${esc(o.name)}</b> (${E.ORDER_METHODS[o.method]})${o.status === 'pending' ? '، والطلب هيتوافق عليه وتتعمل فاتورته' : ''}.</p><p class="crumb">العميل هيجيله على الواتساب «تم دفع الأوردر» وفاتورته.</p>`,
  { saveText: insta ? 'أيوه، التحويل وصل' : 'سجّل التحصيل', save: async () => { await E.decideOrder({ id, action: 'paid' }); U.afterChange(); toast('اتسجل الدفع والعميل هيجيله التأكيد', 'ok'); } }); };
ACTS['ord-nopay'] = id => { const o = ordOf(id); modal(`التحويل موصلش · ${esc(o.no)}`, `<p>البوت هيقول لـ <b>${esc(o.name)}</b> إن التحويل موصلش، ويطلب منه يبعت صورة التحويل تاني.</p><label class="fld"><span>السبب (اختياري)</span><input class="f" id="np-reason" maxlength="200" placeholder="مثلاً: المبلغ مش مطابق"></label>`,
  { saveText: 'ابعت للعميل', save: async () => { await E.decideOrder({ id, action: 'nopay', reason: val('np-reason') }); U.afterChange(); toast('اتبعت للعميل يبعت التحويل تاني', 'ok'); } }); };
ACTS['ord-out'] = id => { const o = ordOf(id), due = E.orderDue(o);
  modal(`الأوردر خرج · ${esc(o.no)}`, `<p>الأوردر خرج مع المندوب؟ <b>${esc(o.name)}</b> هيجيله على الواتساب «طلبك في الطريق 🚚»${due > 0 ? `، ونفكّره يجهّز <b>${fm(due)} ج</b> عند الاستلام` : ''}.</p>`,
  { saveText: 'أيوه، خرج', save: async () => { await E.decideOrder({ id, action: 'out' }); U.afterChange(); toast('اتسجل إن الأوردر خرج والعميل هيجيله رسالة', 'ok'); } }); };
ACTS['ord-delivered'] = id => { const o = ordOf(id), cashDue = E.orderDue(o);
  modal(`الأوردر وصل · ${esc(o.no)}`, `<p>الأوردر وصل لـ <b>${esc(o.name)}</b>؟ الطلب هيتقفل.</p>${cashDue > 0 ? `<p>هيتسجل تحصيل <b>${fm(cashDue)} ج</b> كاش، والعميل هيجيله «تم الدفع» وفاتورته على الواتساب.</p>` : ''}`,
  { saveText: cashDue > 0 ? 'أيوه، وصل واتحصّل' : 'أيوه، وصل', save: async () => { await E.decideOrder({ id, action: 'delivered' }); U.afterChange(); toast('الأوردر اتقفل', 'ok'); } }); };
ACTS['ord-fb'] = id => { const o = ordOf(id), f = o.feedback || {};
  modal(`رأي العميل · ${esc(o.no)}`, `<p class="crumb">لو العميل قال رأيه في التليفون أو للمندوب، سجّله هنا عشان يفضل على الطلب.</p>
    <label class="fld"><span>التقييم</span><select class="f" id="fb-rate"><option value="">من غير تقييم</option>${[3, 2, 1].map(r => `<option value="${r}" ${f.rating === r ? 'selected' : ''}>${FBR[r][1]}</option>`).join('')}</select></label>
    <label class="fld fld-wide"><span>قال إيه؟ (اختياري)</span><textarea class="f" id="fb-text" rows="3" maxlength="500" placeholder="مثلاً: اللحمة ممتازة بس التوصيل اتأخر"></textarea></label>`,
  { saveText: 'سجّل الرأي', save: async () => { const r = val('fb-rate'), t = val('fb-text').trim(); if (!r && t.length < 2) throw new Error('اختار التقييم أو اكتب الرأي'); await E.decideOrder({ id, action: 'feedback', rating: r ? +r : null, note: t }); U.afterChange(); toast('اتسجل رأي العميل', 'ok'); } }); };
ACTS['ord-resend'] = id => run(() => E.decideOrder({ id, action: 'resend' }), 'الفاتورة هتتبعت للعميل تاني');
ACTS['ord-del'] = id => run(() => E.decideOrder({ id, action: 'delete' }), 'اتمسح طلب التجربة');

/* ========== INVOICES ========== */
PAGES.invoices = () => {
  const s = S(), cost = canCost();
  const p = period('inv', 'month');
  const rows = s.docs.invoices.filter(v => v.date >= p.from && v.date <= p.to && match('iq', v.no, E.partner(v.customerId).name)).slice().reverse();
  const cols = [{ t: 'الرقم', f: v => `<b class="mono">${esc(v.no)}</b>` }, { t: 'التاريخ', f: v => df(v.date) }, { t: 'العميل', f: v => esc(E.partner(v.customerId).name) + (v.branchName ? ` <small class="crumb">· ${esc(v.branchName)}</small>` : '') },
    { t: 'النوع', f: v => v.kind === 'wholesale' ? '<span class="pill red">جملة</span>' : '<span class="pill yel">قطاعي</span>' }, { t: 'الدفع', f: v => v.method === 'credit' ? '<span class="pill warn">آجل</span>' : `<span class="pill ok">${E.payLabel(v.method)}</span>` },
    { t: 'الكمية', n: 1, f: v => kgf(sumBy(v.lines, l => l.qty)) + ' كجم' },  { t: 'الإجمالي', n: 1, f: v => `<b>${fm(v.total)}</b>${v.returned ? `<br><small style="color:#b45309">مرتجع ${fm(v.returned)}</small>` : ''}` }];
  const gain = v => v.net - v.cost - (v.returned || 0) + (v.returnedVat || 0) + sumBy(v.lines, l => l.retCost || 0);
  if (U.isOwner()) cols.push({ t: 'الربح', n: 1, f: v => `<span style="color:var(--${gain(v) >= 0 ? 'ok' : 'bad'})">${fm(gain(v))}</span>` });
  const flow = E.salesFlow({ from: p.from, to: p.to }).filter(v => match('iq', v.no, E.partner(v.customerId).name)), backT = -sumBy(flow.filter(v => v.back), v => v.net);
  const net = sumBy(flow, v => v.net), cst = sumBy(flow, v => v.cost);
  page('الفواتير', `<div class="kpis"><div class="kpi main"><small>المبيعات (${p.label})</small><b>${fm0(net)} <em>ج</em></b><span class="t">${rows.length} فاتورة${backT ? ` · بعد مرتجعات ${fm0(backT)} ج` : ''}</span></div>
      <div class="kpi"><small>جملة</small><b>${fm0(sumBy(flow.filter(v => v.kind === 'wholesale'), v => v.net))} <em>ج</em></b></div><div class="kpi"><small>قطاعي</small><b>${fm0(sumBy(flow.filter(v => v.kind === 'retail'), v => v.net))} <em>ج</em></b></div>
      ${U.isOwner() ? `<div class="kpi"><small>مجمل الربح</small><b>${fm0(net - cst)} <em>ج</em></b><span class="t up">هامش ${pct(net - cst, net)}</span></div>` : ''}</div>
    <div class="bar">${periodBar('inv', p.k)}${searchBox('iq', 'ابحث برقم الفاتورة أو العميل')}<span class="grow"></span>${['owner', 'sales', 'accountant'].includes(U.role()) ? `<button class="btn p" data-go="newinvoice">${ic('plus')} بيع جديد</button>` : ''}</div>
    <div class="card"><div class="bd">${table('inv', cols, rows, { onRow: v => 'invoice/' + v.id })}</div></div>`);
};

/* ===== Sales screen (point of sale): products in stock → cart → confirm → invoice ===== */
const NI = { cust: null, lines: [], method: null, discount: '', q: '', grp: '', branch: '', date: '' }; // date: only when it is not today
const fgAvail = (id, z) => Math.floor(E.freeToSell(id, z) / z); // stock held for pending WhatsApp orders is not offered
PAGES.newinvoice = () => {
  const s = S();
  const custs = s.partners.filter(p => p.type === 'customer');
  if (!custs.length) { page('بيع جديد', `<div class="card"><div class="bd"><div class="empty">لسه مفيش عملاء. ضيف أول عميل عشان تعمل فاتورة.<br><button class="btn p" style="margin-top:12px" data-act="partner-new" data-arg="customer">${ic('plus')} عميل جديد</button></div></div></div>`, { crumb: '<a href="#invoices">الفواتير</a> / بيع جديد' }); return; }
  if (!NI.cust || !custs.some(c => c.id === NI.cust)) NI.cust = custs[0].id;
  const c = E.partner(NI.cust);
  const brs = c.branches || []; if (!brs.some(b => b.id === NI.branch)) NI.branch = '';
  const methods = c.terms === 'credit' ? ['credit', ...U.moneyAccs('in')] : U.moneyAccs('in');
  if (!methods.includes(NI.method)) NI.method = methods[0];
  // catalog
  const prods = s.items.filter(i => i.cat === 'product');
  const groups = [...new Set(prods.map(p => p.group).filter(Boolean))];
  const q = NI.q.trim();
  const shown = prods.filter(p => (!NI.grp || p.group === NI.grp) && U.hit(q, p.name, p.code));
  const dead = {}; s.lots.filter(U.expired).forEach(l => { dead[l.itemId] = (dead[l.itemId] || 0) + l.qty; });
  const deadTxt = it => dead[it.id] ? `<div class="pc-out" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="pill bad">منتهي الصلاحية</span> <span>${qtyf(dead[it.id], it.unit)} مش بيتباع</span>${U.sees('stock') ? ` <button class="btn sm" data-act="stock-exp">شوفه في المخزون</button>` : ''}</div>` : '';
  const inCart = (id, z) => (NI.lines.find(l => l.productId === id && l.packSize === z) || {}).count || 0;
  const card = p => {
    const sizes = E.packsOf(p).filter(z => fgAvail(p.id, z) > 0);
    const price = E.priceFor(p, c);
    return `<div class="pc ${sizes.length || dead[p.id] ? '' : 'out'}"><div class="pc-h"><b>${esc(p.name)}</b><span>${fm0(price)} ج للكيلو</span></div>${U.costSale(p, price, { short: true })}
      ${sizes.length ? `<div class="pc-z">${sizes.map(z => { const n = inCart(p.id, z), left = fgAvail(p.id, z) - n; return `<button class="pz ${n ? 'on' : ''}" data-act="ni-plus" data-arg="${p.id}|${z}" ${left > 0 ? '' : 'disabled'} aria-label="ضيف ${esc(p.name)} ${packName(z)}"><b>${packName(z)}</b><small>${n ? `${n} في السلة` : `متاح ${left}`}</small></button>`; }).join('')}</div>`
        : E.available(p.id, E.whs('fg'), null, E.today()) > 0 ? '<div class="pc-out">الرصيد كله محجوز لطلبات واتساب مستنية.</div>' : dead[p.id] ? '' : `<div class="pc-out">مفيش رصيد في الفريزرات. بيتملا لما تتقفل تشغيلة للمنتج ده.</div>`}${deadTxt(p)}</div>`;
  };
  const free = new Set(shown.filter(p => E.packsOf(p).some(z => fgAvail(p.id, z) > 0)).map(p => p.id)); // what can be sold now comes first
  const sorted = NI.grp === '__stock' || NI.grp === '__raw' ? [] : shown.slice().sort((a, b) => (free.has(b.id) - free.has(a.id)));
  // any stock item sells as it is too (raw cuts, صرة، عضم، توابل… by weight; packaging by piece): its own tab, or when searching
  const stockAv = it => E.freeToSell(it.id);
  const isCut = i => ['meat', 'carcass', 'byproduct'].includes(i.cat) && i.priceRetail > 100; // raw cuts with a sale price, e.g. صره
  const rawShown = (NI.grp === '__stock' || NI.grp === '__raw' || !NI.grp || q) ? s.items.filter(i => E.rawSellable(i) && i.active !== false && (stockAv(i) > 0 || dead[i.id]) && (NI.grp === '__stock' || q || isCut(i)) && U.hit(q, i.name, i.code)) : [];
  const unitTxt = it => (it.unit === 'kg' ? 'للكيلو' : 'للقطعة');
  const rawCard = it => { const n = NI.lines.find(l => l.productId === it.id); return `<div class="pc"><div class="pc-h"><b>${esc(it.name)}</b><span>${E.priceFor(it, c) ? fm0(E.priceFor(it, c)) + ' ج ' + unitTxt(it) : 'السعر في السلة'}</span></div>${U.costSale(it, E.priceFor(it, c), { short: true })}
    ${stockAv(it) > 0 || n ? `<div class="pc-z"><button class="pz ${n ? 'on' : ''}" data-act="ni-raw" data-arg="${it.id}"><b>${it.unit === 'kg' ? 'بالوزن' : 'بالعدد'}</b><small>${n ? 'في السلة' : `متاح ${qtyf(stockAv(it), it.unit)}`}</small></button></div>` : ''}${deadTxt(it)}</div>`; };
  // cart
  let gross = 0, cst = 0, err = '';
  NI.lines = NI.lines.filter(l => l.count > 0);
  const costOf = (p, qty, whs, size) => { // the lots the engine will take: not expired, nearest expiry first
    let left = qty, v = 0; const on = NI.date || E.today();
    for (const x of s.lots.filter(x => x.itemId === p.id && x.qty > 0 && whs.includes(x.wh) && (!size || x.packSize === size) && !(x.expDate && x.expDate < on)).sort((a, b) => a.expDate < b.expDate ? -1 : a.expDate > b.expDate ? 1 : a.inDate < b.inDate ? -1 : a.inDate > b.inDate ? 1 : a.n - b.n)) { const t = Math.min(left, x.qty); v += t === x.qty ? x.value : E.mulDiv(x.value, t, x.qty); left -= t; if (!left) break; }
    return v; };
  const rows = NI.lines.map((l, k) => {
    const p = E.item(l.productId), list = E.priceFor(p, c), price = l.price > 0 ? l.price : list;
    if (p.cat !== 'product') { // stock item by weight / piece
      const av = stockAv(p), amt = E.mulDiv(l.count, price, p.unit === 'kg' ? 1000 : 1); gross += amt;
      if (l.count > av) err = `${p.name}: المتاح ${qtyf(av, p.unit)} بس`;
      if (!price) err = `اكتب سعر ${p.name}`;
      if (canCost()) cst += costOf(p, l.count, E.sellStores(p));
      return `<div class="ci"><div class="ci-t"><b>${esc(p.name)}</b><small>${p.unit === 'kg' ? 'بالوزن' : 'بالعدد'} · من المخزن</small>${U.costSale(p, price, { short: true })}<label class="ci-p"><span>${p.unit === 'kg' ? 'سعر الكيلو' : 'سعر القطعة'}</span><input class="f ni-p" data-k="${k}" type="number" inputmode="decimal" min="0" step="0.5" value="${price / 100}" aria-label="السعر">${price !== list && list ? `<small>الأساسي ${fm0(list)}</small>` : ''}</label></div>
      <div class="ci-q"><input class="f ni-w" data-k="${k}" data-u="${p.unit}" type="number" inputmode="decimal" min="0" step="${p.unit === 'kg' ? '0.1' : '1'}" value="${p.unit === 'kg' ? l.count / 1000 : l.count}" aria-label="${p.unit === 'kg' ? 'الوزن بالكيلو' : 'العدد'}" style="width:90px"><small>${p.unit === 'kg' ? 'كجم' : 'قطعة'}</small></div>
      <b class="ci-a">${fm(amt)}</b><button class="ci-x" data-act="ni-del" data-arg="${k}" aria-label="شيل من السلة">${ic('x')}</button></div>`;
    }
    const avail = fgAvail(p.id, l.packSize);
    const amt = E.mulDiv(l.count * l.packSize, price, 1000); gross += amt;
    if (l.count > avail) err = `${p.name} ${packName(l.packSize)}: المتاح ${avail} عبوة بس`;
    if (canCost()) cst += costOf(p, l.count * l.packSize, E.whs('fg'), l.packSize);
    return `<div class="ci"><div class="ci-t"><b>${esc(p.name)}</b><small>${packName(l.packSize)} · ${kgf(l.count * l.packSize)} كجم${c.prices && c.prices[p.id] && price === c.prices[p.id] ? ' · <b class="cs-own">سعر العميل</b>' : ''}</small>${U.costSale(p, price, { short: true })}<label class="ci-p"><span>سعر الكيلو</span><input class="f ni-p" data-k="${k}" type="number" inputmode="decimal" min="0" step="0.5" value="${price / 100}" aria-label="سعر الكيلو">${price !== list ? `<small>الأساسي ${fm0(list)}</small>` : ''}</label></div>
      <div class="ci-q"><button class="qb" data-act="ni-minus" data-arg="${k}" aria-label="قلّل">−</button><input class="f ni-c" data-k="${k}" type="number" inputmode="numeric" min="1" step="1" value="${l.count}" aria-label="العدد"><button class="qb" data-act="ni-plus" data-arg="${p.id}|${l.packSize}" ${l.count < avail ? '' : 'disabled'} aria-label="زوّد">+</button></div>
      <b class="ci-a">${fm(amt)}</b><button class="ci-x" data-act="ni-del" data-arg="${k}" aria-label="شيل من السلة">${ic('x')}</button></div>`;
  }).join('');
  const disc = toP(NI.discount || '0') || 0;
  if (!err && disc > gross) err = 'الخصم أكبر من قيمة الفاتورة';
  const net = gross - disc, vat = Math.round(Math.max(net, 0) * s.settings.vatRate / 100), total = net + vat;
  const count = NI.lines.reduce((a, l) => a + (E.item(l.productId).cat === 'product' ? l.count : 1), 0);
  const cartN = NI.lines.every(l => E.item(l.productId).cat === 'product') ? `${count} عبوة` : `${NI.lines.length} صنف`;
  page('بيع جديد', `<div class="pos">
    <section class="pos-cat card"><div class="bd">
      <div class="pos-tools"><input class="f" id="ni-q" type="search" placeholder="ابحث باسم المنتج" value="${esc(NI.q)}" aria-label="ابحث باسم المنتج">
        <div class="seg pos-g"><button class="${NI.grp ? '' : 'on'}" data-act="ni-grp" data-arg="">الكل</button>${groups.map(g => `<button class="${NI.grp === g ? 'on' : ''}" data-act="ni-grp" data-arg="${esc(g)}">${esc(g)}</button>`).join('')}<button class="${NI.grp === '__raw' ? 'on' : ''}" data-act="ni-grp" data-arg="__raw">قطعيات خام (بالوزن)</button><button class="${NI.grp === '__stock' ? 'on' : ''}" data-act="ni-grp" data-arg="__stock">من المخزن (أي صنف)</button></div></div>
      <div class="pcs">${sorted.map(card).join('')}${rawShown.map(rawCard).join('')}${sorted.length || rawShown.length ? '' : `<div class="empty">${NI.grp === '__stock' || NI.grp === '__raw' ? 'مفيش أصناف في المخزن' : 'مفيش منتج بالاسم ده'}</div>`}</div>
    </div></section>
    <aside class="pos-cart card" id="cart"><div class="bd">
      <div class="hd" style="padding:0 0 10px"><h3>السلة</h3><span class="sub">${count ? cartN : 'فاضية'}</span>${count ? '<div class="tools"><button class="btn sm" data-act="ni-reset">فضّي السلة</button></div>' : ''}</div>
      <div class="fgrid one"><label class="fld"><span>العميل</span><select class="f" id="ni-c">${partnerOptions('customer', NI.cust)}</select></label>
        ${brs.length ? `<label class="fld"><span>الفرع</span><select class="f" id="ni-b" required><option value="">اختار الفرع…</option>${brs.map(b => `<option value="${b.id}" ${b.id === NI.branch ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>` : ''}
        <div class="pos-meta"><span class="pill ${c.kind === 'wholesale' ? 'info' : 'warn'}">${c.kind === 'wholesale' ? 'أسعار الجملة' : 'أسعار القطاعي'}</span>${c.prices && Object.keys(c.prices).length ? `<span class="pill ok">قايمة أسعار خاصة (${Object.keys(c.prices).length})</span>` : ''}${E.partnerBalance && c.terms === 'credit' ? `<span class="pill mut">عليه ${fm0(E.partnerBalance(c.id))} ج</span>` : ''}</div>
        <div class="fgrid two"><label class="fld"><span>الدفع</span><select class="f" id="ni-m">${methodOptions(methods, NI.method)}</select></label>
        <label class="fld"><span>التاريخ</span><input class="f" id="ni-d" type="date" value="${NI.date || E.today()}" max="${E.today()}"></label></div>${NI.date ? `<div class="note">الفاتورة هتتسجل بتاريخ <b>${df(NI.date)}</b>، مش النهارده.</div>` : ''}</div>
      <div class="cis">${rows || '<div class="empty cart-empty">دوس على حجم العبوة في أي منتج عشان يتضاف هنا.</div>'}</div>
      ${count ? `<label class="fld"><span>خصم (ج)</span><input class="f" id="ni-x" type="number" inputmode="decimal" min="0" step="1" value="${esc(NI.discount)}"></label>
      <div class="tl cart-tl"><div><span>الإجمالي</span><b>${fm(gross)}</b></div>${disc ? `<div><span>الخصم</span><b class="neg">− ${fm(disc)}</b></div>` : ''}${vat ? `<div><span>ضريبة ${s.settings.vatRate}%</span><b>${fm(vat)}</b></div>` : ''}
        ${U.isOwner() ? `<div class="sep"><span>التكلفة · الربح</span><b>${fm0(cst)} · <span style="color:var(--${net - cst >= 0 ? 'ok' : 'bad'})">${fm0(net - cst)} (${pct(net - cst, net)})</span></b></div>` : ''}</div>
      <div class="due"><small>المطلوب من العميل</small><b>${fm(total)} <em>ج</em></b></div>
      ${err ? `<div class="note bad">${esc(err)}</div>` : ''}
      <button class="btn p lg pos-ok" data-act="ni-save" ${err ? 'disabled' : ''}>${ic('check')} تأكيد الأوردر وطباعة الفاتورة</button>` : ''}
    </div></aside>
    ${count ? `<button class="pos-bar" data-act="ni-cart"><span>${ic('bill')} السلة · ${cartN}</span><b>${fm(total)} ج</b></button>` : ''}
  </div>`, { crumb: '<a href="#invoices">الفواتير</a> / بيع جديد' });
  const mb = U.content();
  document.getElementById('ni-c').onchange = e => { NI.cust = e.target.value; NI.method = null; NI.branch = ''; U.render(); };
  const nb = document.getElementById('ni-b'); if (nb) nb.onchange = e => { NI.branch = e.target.value; };
  document.getElementById('ni-m').onchange = e => { NI.method = e.target.value; };
  document.getElementById('ni-d').onchange = e => { const d = e.target.value; NI.date = d && d < E.today() ? d : ''; U.render(); };
  const x = document.getElementById('ni-x'); if (x) x.onchange = e => { NI.discount = e.target.value; U.render(); };
  const qi = document.getElementById('ni-q'); let tq; qi.oninput = e => { clearTimeout(tq); tq = setTimeout(() => { NI.q = e.target.value; U.render(); const n = document.getElementById('ni-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
  mb.querySelectorAll('.ni-p').forEach(el => { el.onchange = () => { const v = toP(el.value); NI.lines[el.dataset.k].price = v > 0 ? v : null; U.render(); }; });
  mb.querySelectorAll('.ni-w').forEach(el => { el.onchange = () => { const v = el.dataset.u === 'kg' ? toG(el.value) : toI(el.value); NI.lines[el.dataset.k].count = Math.max(0, v || 0); U.render(); }; });
  mb.querySelectorAll('.ni-c').forEach(el => { el.onchange = () => { NI.lines[el.dataset.k].count = Math.max(0, toI(el.value) || 0); U.render(); }; });
};
ACTS['sale-to'] = id => { NI.cust = id; NI.method = null; U.go('newinvoice'); };
ACTS['ni-plus'] = arg => { const [id, z] = arg.split('|'); const l = NI.lines.find(x => x.productId === id && x.packSize === +z); if (l) l.count++; else NI.lines.push({ productId: id, packSize: +z, count: 1 }); U.render(); };
ACTS['ni-raw'] = id => { const it = E.item(id); if (!NI.lines.some(l => l.productId === id)) NI.lines.push({ productId: id, packSize: 1, count: it.unit === 'kg' ? 1000 : 1 }); U.render(); setTimeout(() => { const el = [...document.querySelectorAll('.ni-w')].pop(); if (el) { el.focus(); el.select(); } }, 50); };
ACTS['ni-minus'] = k => { const l = NI.lines[+k]; if (l) l.count--; U.render(); };
ACTS['ni-del'] = k => { NI.lines.splice(+k, 1); U.render(); };
ACTS['ni-grp'] = g => { NI.grp = g || ''; U.render(); };
ACTS['ni-reset'] = () => { NI.lines = []; NI.discount = ''; NI.date = ''; U.render(); };
ACTS['ni-cart'] = () => document.getElementById('cart').scrollIntoView({ behavior: 'smooth', block: 'start' });
ACTS['ni-save'] = async () => {
  const lines = NI.lines.map(l => ({ productId: l.productId, packSize: l.packSize, count: l.count, ...(l.price > 0 ? { pricePerKg: l.price } : {}) }));
  const nb = document.getElementById('ni-b'); if (nb && !nb.value) { nb.focus(); toast('اختار الفرع الأول', 'bad'); return; }
  const v = await run(() => E.invoice({ date: val('ni-d'), customerId: NI.cust, lines, discount: toP(NI.discount || '0') || 0, method: NI.method, ...(nb ? { branchId: nb.value } : {}) }), 'اتأكد الأوردر واتعملت الفاتورة');
  if (v) { NI.lines = []; NI.discount = ''; NI.date = ''; INV_PRINT = v.id; U.go('invoice', v.id); }
};
let INV_PRINT = null; // open the print dialog once, right after a sale is confirmed

// an invoice line is packs (products) or a stock item sold as it is (count = grams for kg items, pieces otherwise)
const lnUnit = l => (l.raw ? (E.item(l.productId).unit === 'pc' ? 'pc' : 'kg') : 'pack');
const lnPack = l => (l.raw ? (lnUnit(l) === 'kg' ? 'بالوزن' : 'بالعدد') : packName(l.packSize));
const lnCount = (l, n) => (l.raw ? (lnUnit(l) === 'kg' ? `${kgf(n)} كجم` : `${n} قطعة`) : `${n}`);
const lnText = (l, n) => `${esc(E.item(l.productId).name)} ${l.raw ? lnCount(l, n) : `${n}×${packName(l.packSize)}`}`;
const lnQty = l => (lnUnit(l) === 'pc' ? `${l.qty} قطعة` : `${kgf(l.qty)} كجم`);
PAGES.invoice = id => {
  const s = S(), v = s.docs.invoices.find(x => x.id === id); if (!v) { U.go('invoices'); return; }
  if (INV_PRINT === id) { INV_PRINT = null; setTimeout(() => window.print(), 450); }
  const c = E.partner(v.customerId), co = s.settings.company, paid = E.invoicePaid(v), back = E.invoiceReturned(v), left = E.invoiceDue(v);
  const rets = (s.docs.returns || []).filter(r => r.invoiceId === v.id), canEdit = ['owner', 'accountant', 'sales'].includes(U.role()), canRet = canEdit && v.lines.some(l => (l.returned || 0) < l.count);
  const ord = (s.docs.orders || []).find(o => o.invoiceId === v.id), viaOrder = !!ord, canCollect = ['owner', 'accountant', 'sales'].includes(U.role());
  page(`فاتورة ${esc(v.no)}`, `<div class="bar no-print"><button class="btn p" data-act="print">${ic('print')} طباعة</button>${left > 0 && !viaOrder && canCollect ? `<button class="btn" data-act="inv-collect" data-arg="${v.id}">${ic('cash')} تحصيل</button>` : ''}${canRet ? `<button class="btn" data-act="inv-return" data-arg="${v.id}">مرتجع</button>` : ''}${canEdit && !v.vat && !v.vatIncluded && v.lines.some(l => !l.returned) ? `<button class="btn" data-act="inv-price" data-arg="${v.id}">تعديل سعر</button>` : ''}${back ? `<span class="pill info">مرتجع ${fm(back)}</span>` : ''}<span class="pill ${left > 0 ? 'warn' : 'ok'}">اتحصل ${fm(paid)}${left > 0 ? ` · الباقي ${fm(left)}` : ' · خالصة'}</span><button class="btn" data-go="newinvoice">بيع جديدة</button>${U.isOwner() ? `<span class="pill mut">التكلفة ${fm(v.cost)} · الربح ${fm(v.net - v.cost)}</span>` : ''}<span class="pill mut">القيد ${esc(v.je)}${v.paidJe ? ' · ' + esc(v.paidJe) : ''}</span></div>
    <div class="inv">
      <div class="inv-h"><div><img src="boom-logo.png" alt="Boom Meat"><div><b>${esc(co.name)}</b></div><small>${esc(co.address)}</small><br><small>رقم التسجيل الضريبي: ${esc(co.taxId)}</small><br><small dir="ltr">${esc(co.phone)}</small></div>
        <div class="r"><b style="font-size:20px">${v.vat ? 'فاتورة ضريبية' : 'فاتورة'}</b><div>رقم: <span class="mono">${esc(v.no)}</span></div><div>التاريخ: ${esc(v.date)}</div><div>${esc(v.at.slice(11, 16))}</div></div></div>
      <div class="inv-m"><div><small>العميل</small><b>${esc(c.name)}</b>${v.branchName ? `<br>فرع: <b>${esc(v.branchName)}</b>` : ''}<br>${c.kind === 'wholesale' ? 'جملة' : 'قطاعي'} · ${ord ? ({ cash: 'كاش عند الاستلام', instapay: 'إنستاباي', card: 'فيزا أونلاين' })[ord.method] || E.payLabel(v.method) : E.payLabel(v.method)}${c.taxId ? `<br>رقم ضريبي: ${esc(c.taxId)}` : ''}${c.phone ? `<br><span dir="ltr">${esc(c.phone)}</span>` : ''}</div>
        <div><small>بيانات الطلب</small>${ord ? `توصيل · طلب ${esc(ord.no)}${ord.address ? `<br><span data-raw>${esc(ord.address)}</span>` : ''}` : 'استلام من المصنع'}<br>بواسطة: ${esc(E.userName(v.by))}<br>تشغيلات: ${[...new Set(v.lines.flatMap(l => l.parts.map(p => (s.lots.find(x => x.id === p.lotId) || {}).src).filter(Boolean).map(x => x.no)))].map(esc).join('، ')}</div></div>
      <table><thead><tr><th>#</th><th>الصنف</th><th>العبوة</th><th class="n">العدد</th><th class="n">الكمية</th><th class="n">سعر الكيلو</th><th class="n">الإجمالي</th></tr></thead>
        <tbody>${v.lines.map((l, k) => `<tr><td>${k + 1}</td><td>${esc(E.item(l.productId).name)}</td><td>${lnPack(l)}</td><td class="n">${l.raw ? '—' : l.count}</td><td class="n">${lnQty(l)}</td><td class="n">${fm(l.pricePerKg)}${lnUnit(l) === 'pc' ? ' <small>للقطعة</small>' : ''}</td><td class="n">${fm(l.amount)}${l.returned ? `<br><small style="color:#b45309">رجع ${lnCount(l, l.returned)}</small>` : ''}</td></tr>`).join('')}</tbody></table>
      <div class="inv-f"><div style="display:flex;gap:12px;align-items:flex-end"><div class="qr">QR<br>الفاتورة<br>الإلكترونية</div><div style="font-size:12px;color:#666">الرقم الإلكتروني (UUID)<br><span class="mono">${esc(v.eta.uuid.slice(0, 8))}…${esc(v.eta.uuid.slice(-6))}</span><br>حالة المنظومة: مقبولة (محاكاة)</div></div>
        <div class="inv-t"><div><span>الإجمالي</span><span>${fm(v.gross)}</span></div><div><span>خصم</span><span>${fm(v.discount)}</span></div>${v.deliveryFee ? `<div><span>التوصيل</span><span>${fm(v.deliveryFee)}</span></div>` : ''}${v.vat ? `<div><span>الصافي</span><span>${fm(v.net)}</span></div><div><span>ضريبة القيمة المضافة</span><span>${fm(v.vat)}</span></div>` : ''}<div class="g"><span>الإجمالي المستحق</span><span>${fm(v.total)} ج</span></div></div></div>
      <div style="display:flex;gap:40px;font-size:13px;color:#666;padding-top:10px"><span style="border-top:1px solid #999;padding-top:4px;flex:0 1 140px">توقيع المستلم</span><span style="border-top:1px solid #999;padding-top:4px;flex:0 1 140px">توقيع المسؤول</span></div>
    </div>
    ${rets.length || (v.edits || []).length ? `<div class="card no-print"><div class="hd"><h3>المرتجعات والتعديلات</h3></div><div class="bd">${table('inv-rt-' + v.id, [{ t: 'الرقم', f: r => `<span class="mono">${esc(r.no)}</span>` }, { t: 'التاريخ', f: r => r.date ? df(r.date) : tf(r.at) }, { t: 'التفاصيل', f: r => r.lines ? r.lines.map(l => lnText(v.lines[l.idx], l.count)).join('، ') + (r.restock ? '' : ' <span class="pill bad">هالك</span>') + (r.refund ? ' <span class="pill mut">اترد فلوس</span>' : '') : `سعر ${esc(E.item(v.lines[r.idx].productId).name)}: ${fm(r.from)} ← ${fm(r.to)}` }, { t: 'المبلغ', n: 1, f: r => r.total != null ? fm(r.total) : '' }, { t: 'بواسطة', f: r => esc(E.userName(r.by)) }, { t: 'السبب', f: r => esc(r.reason || '') }], [...rets, ...(v.edits || []).map(e => ({ ...e, no: 'تعديل' }))])}</div></div>` : ''}`, { crumb: '<a href="#invoices">الفواتير</a> / ' + esc(v.no) });
};
const ownerNote = () => U.isOwner() ? '<div class="note">إنت المالك: التعديل هيتنفذ على طول ويتسجل في سجل الحركات. متأكد؟</div>' : '<div class="note info">التعديل هيتبعت للمالك يوافق عليه (من السيستم أو تليجرام)، ومش هيتنفذ قبل موافقته.</div>';
const reasonField = id => `<label class="fld"><span>السبب${U.isOwner() ? ' (اختياري)' : ''}</span><input class="f" id="${id}" placeholder="مثلًا: العميل رجّع كرتونة"></label>`;
const doneMsg = (r, ok) => (r && r.requested ? `اتبعت للمالك (${r.no})` : ok);
ACTS['inv-return'] = id => {
  const v = S().docs.invoices.find(x => x.id === id);
  modal('مرتجع على فاتورة ' + esc(v.no), `${ownerNote()}
    <div class="tw"><table class="t"><thead><tr><th>الصنف</th><th>العبوة</th><th class="n">اتباع</th><th class="n">راجع</th></tr></thead><tbody>${v.lines.map((l, k) => { const left = l.count - (l.returned || 0), kgLine = lnUnit(l) === 'kg' && l.raw; return `<tr><td>${esc(E.item(l.productId).name)}</td><td>${lnPack(l)}</td><td class="n">${lnCount(l, l.count)}${l.returned ? ` <small>(رجع ${lnCount(l, l.returned)})</small>` : ''}</td><td class="n"><input class="f rt-c" data-k="${k}" data-kg="${kgLine ? 1 : 0}" type="number" min="0" max="${kgLine ? left / 1000 : left}" step="${kgLine ? '0.1' : '1'}" value="0" style="width:90px" ${left ? '' : 'disabled'}>${kgLine ? ' <small>كجم</small>' : ''}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="fgrid"><label class="fld"><span>البضاعة اللي راجعة</span><select class="f" id="rt-s"><option value="1">ترجع الفريزر وتتباع تاني</option><option value="0">هالك (مش هتتباع)</option></select></label>
      <label class="fld"><span>الفلوس</span><select class="f" id="rt-m"><option value="">تتخصم من حساب العميل</option>${U.moneyAccs('cash').map(c => `<option value="${c}">ترجع للعميل من ${esc(accName(c))}</option>`).join('')}</select></label>
      <label class="fld"><span>التاريخ</span><input class="f" id="rt-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>${reasonField('rt-r')}`,
  { wide: true, saveText: U.isOwner() ? 'تأكيد المرتجع' : 'ابعت للمالك', save: async () => {
    const lines = [...document.querySelectorAll('.rt-c')].map(el => ({ idx: +el.dataset.k, count: (el.dataset.kg === '1' ? toG(el.value || '0') : toI(el.value || '0')) || 0 })).filter(l => l.count > 0);
    const r = await E.invoiceReturn({ invoiceId: id, lines, restock: val('rt-s') === '1', refund: val('rt-m') || null, date: val('rt-d'), reason: val('rt-r') });
    toast(doneMsg(r, `اتسجل المرتجع ${r.no || ''}`), 'ok'); } });
};
ACTS['inv-price'] = id => {
  const v = S().docs.invoices.find(x => x.id === id);
  modal('تعديل سعر في فاتورة ' + esc(v.no), `${ownerNote()}
    <div class="fgrid"><label class="fld"><span>الصنف</span><select class="f" id="ip-l">${v.lines.map((l, k) => `<option value="${k}" ${l.returned ? 'disabled' : ''} ${k === v.lines.findIndex(x => !x.returned) ? 'selected' : ''}>${esc(E.item(l.productId).name)} ${lnPack(l)} · ${lnQty(l)} · ${fm0(l.pricePerKg)} ج ${lnUnit(l) === 'pc' ? 'للقطعة' : 'للكيلو'}</option>`).join('')}</select></label>
      <label class="fld"><span>السعر الجديد (ج)</span><input class="f" id="ip-p" type="number" min="0" step="0.5"></label></div>
    <div class="crumb">الفرق بيتسجل على حساب العميل (زيادة أو نقص).</div>${reasonField('ip-r')}`,
  { saveText: U.isOwner() ? 'تأكيد التعديل' : 'ابعت للمالك', save: async () => { const r = await E.invoicePrice({ invoiceId: id, idx: toI(val('ip-l')), pricePerKg: toP(val('ip-p')), reason: val('ip-r') }); toast(doneMsg(r, 'اتعدل السعر'), 'ok'); } });
};

ACTS['inv-collect'] = id => {
  const v = S().docs.invoices.find(x => x.id === id), left = E.invoiceDue(v);
  modal('تحصيل فاتورة ' + esc(v.no), `<div class="note info">${esc(E.partner(v.customerId).name)} · الباقي على الفاتورة <b>${fm(left)} ج</b>. اكتب المبلغ اللي اتحصل فعلاً.</div>
  <div class="fgrid"><label class="fld"><span>المبلغ اللي اتحصل (ج)</span><input class="f" id="ic-a" type="number" min="0" step="0.01" value="${left / 100}"></label><label class="fld"><span>الطريقة</span><select class="f" id="ic-m">${U.moneyOptions('in', '1101')}</select></label><label class="fld"><span>التاريخ</span><input class="f" id="ic-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>
  <label class="fld"><span>ملاحظة</span><input class="f" id="ic-n"></label>`, { saveText: 'تسجيل التحصيل', save: async () => { await E.receipt({ date: val('ic-d'), customerId: v.customerId, amount: toP(val('ic-a')), method: val('ic-m'), memo: val('ic-n'), invoiceId: v.id }); toast('اتسجل التحصيل', 'ok'); } });
};

/* ========== CONSOLIDATED BILL (customer with branches) ========== */
const BILL = { from: '', to: '' };
ACTS['bill-open'] = id => modal('فاتورة مجمعة للفروع', `<div class="note info">فاتورة واحدة فيها مسحوبات كل فرع في الفترة دي، وإجمالي كل فرع، والإجمالي الكلي.</div>
  <div class="fgrid"><label class="fld"><span>من</span><input class="f" id="bl-f" type="date" value="${E.monthStart(E.today())}" max="${E.today()}"></label><label class="fld"><span>إلى</span><input class="f" id="bl-t" type="date" value="${E.today()}" max="${E.today()}"></label></div>`,
  { saveText: 'اعرض الفاتورة', save: async () => { const from = val('bl-f'), to = val('bl-t'); if (!from || !to || from > to) throw new Error('الفترة غير صحيحة'); BILL.from = from; BILL.to = to; setTimeout(() => U.go('bill', id)); } });
PAGES.bill = id => {
  const s = S(); if (!s.partners.some(x => x.id === id && x.type === 'customer')) { U.go('customers'); return; } if (!BILL.from) { BILL.from = E.monthStart(E.today()); BILL.to = E.today(); }
  const b = E.branchBill({ customerId: id, from: BILL.from, to: BILL.to }), co = s.settings.company;
  page(`فاتورة مجمعة · ${esc(b.customer.name)}`, `<div class="bar no-print"><button class="btn p" data-act="print">${ic('print')} طباعة</button><button class="btn" data-act="bill-open" data-arg="${id}">غيّر الفترة</button><span class="pill ${b.due > 0 ? 'warn' : 'ok'}">اتحصل ${fm(b.paid)}${b.due > 0 ? ` · الباقي ${fm(b.due)}` : ''}</span></div>
    <div class="inv">
      <div class="inv-h"><div><img src="boom-logo.png" alt="Boom Meat"><div><b>${esc(co.name)}</b></div><small>${esc(co.address)}</small><br><small dir="ltr">${esc(co.phone)}</small></div>
        <div class="r"><b style="font-size:20px">فاتورة مجمعة</b><div>الفترة: ${esc(b.from)} ← ${esc(b.to)}</div><div>${b.count} توريدة · ${b.branches.length} فرع</div></div></div>
      <div class="inv-m"><div><small>العميل</small><b>${esc(b.customer.name)}</b>${b.customer.taxId ? `<br>رقم ضريبي: ${esc(b.customer.taxId)}` : ''}${b.customer.phone ? `<br><span dir="ltr">${esc(b.customer.phone)}</span>` : ''}</div>
        <div><small>رصيد الحساب كله النهارده</small><b>${fm(b.balance)} ج</b></div></div>
      ${b.branches.length ? b.branches.map(br => `<table class="bill-br"><thead><tr><th colspan="4">فرع ${esc(br.name)}</th></tr><tr><th>الفاتورة</th><th>التاريخ</th><th class="n">الكمية</th><th class="n">الإجمالي</th></tr></thead>
        <tbody>${br.invoices.map(v => `<tr><td class="mono">${esc(v.no)}</td><td>${esc(v.date)}</td><td class="n">${kgf(v.kg)} كجم</td><td class="n">${fm(v.total)}${v.returned ? `<br><small style="color:#b45309">بعد مرتجع ${fm(v.returned)}</small>` : ''}</td></tr>`).join('')}
        <tr class="sub"><td colspan="2"><b>إجمالي ${esc(br.name)}</b></td><td class="n"><b>${kgf(br.kg)} كجم</b></td><td class="n"><b>${fm(br.total)}</b></td></tr></tbody></table>`).join('') : '<div class="empty">مفيش توريدات للفروع في الفترة دي.</div>'}
      <div class="inv-f"><div></div><div class="inv-t"><div><span>عدد الفروع</span><span>${b.branches.length}</span></div>${b.returned ? `<div><span>مرتجعات (مخصومة)</span><span>${fm(b.returned)}</span></div>` : ''}<div><span>اتحصل</span><span>${fm(b.paid)}</span></div><div class="g"><span>إجمالي مسحوبات كل الفروع</span><span>${fm(b.total)} ج</span></div>${b.due > 0 ? `<div><span>الباقي على الفترة</span><span>${fm(b.due)}</span></div>` : ''}</div></div>
      <div style="display:flex;gap:40px;font-size:13px;color:#666;padding-top:10px"><span style="border-top:1px solid #999;padding-top:4px;flex:0 1 140px">توقيع المستلم</span><span style="border-top:1px solid #999;padding-top:4px;flex:0 1 140px">توقيع المسؤول</span></div>
    </div>`, { crumb: `<a href="#customers">العملاء</a> / <a href="#customer/${id}">${esc(b.customer.name)}</a> / فاتورة مجمعة` });
};

/* ========== CUSTOMERS ========== */
PAGES.customers = () => {
  const s = S(), flowM = E.salesFlow({ from: E.monthStart(E.today()) });
  const rows = s.partners.filter(p => p.type === 'customer' && match('cq', p.name, p.phone)).map(p => ({ p, ...E.partnerTotals(p.id), bal: E.partnerBalance(p.id), m: sumBy(flowM.filter(v => v.customerId === p.id), v => v.total), last: s.docs.invoices.filter(v => v.customerId === p.id).slice(-1)[0] }));
  const cus = s.partners.filter(p => p.type === 'customer'), owe = cus.map(p => E.partnerBalance(p.id)).filter(v => v > 0);
  page('العملاء', `${U.k4([['مديونيات العملاء', `${fm0(sumBy(owe, v => v))} <em>ج</em>`, 'كل العملاء'], ['مبيعات الشهر', `${fm0(sumBy(flowM, v => v.total))} <em>ج</em>`, 'بعد المرتجعات'], ['عدد العملاء', cus.length], ['عملاء عليهم فلوس', owe.length]])}<div class="bar">${searchBox('cq', 'ابحث بالاسم أو التليفون')}<span class="grow"></span><button class="btn" data-act="cust-import">استيراد من شيت</button><button class="btn p" data-act="partner-new" data-arg="customer">${ic('plus')} عميل جديد</button></div>
    <div class="card"><div class="bd">${table('cu', [{ t: 'العميل', f: r => `<b>${esc(r.p.name)}</b>` }, { t: 'النوع', f: r => r.p.kind === 'wholesale' ? '<span class="pill red">جملة</span>' : '<span class="pill yel">قطاعي</span>' }, { t: 'التعامل', f: r => r.p.terms === 'credit' ? 'آجل' : 'كاش' },
      { t: 'التليفون', f: r => `<span class="mono">${esc(r.p.phone)}</span>` }, { t: 'مشتريات الشهر', n: 1, f: r => fm(r.m) }, { t: 'آخر فاتورة', f: r => r.last ? df(r.last.date) : '—' }, { t: 'إجمالي الفواتير', n: 1, f: r => fm(r.billed) }, { t: 'اتحصل', n: 1, f: r => fm(r.settled) }, { t: 'عليه', n: 1, f: r => r.bal ? `<b style="color:var(--warn)">${fm(r.bal)}</b>` : '0.00' }], rows, { onRow: r => 'customer/' + r.p.id })}</div></div>`);
};
PAGES.customer = id => {
  if (!S().partners.some(x => x.id === id)) { U.go('customers'); return; }
  const s = S(), p = E.partner(id), invs = s.docs.invoices.filter(v => v.customerId === id), flow = E.salesFlow({}).filter(v => v.customerId === id), ms = E.monthStart(E.today());
  const st = E.partnerStatement(id);
  const prod = {}; flow.forEach(v => v.lines.forEach(l => { if (E.item(l.productId).unit === 'kg') prod[l.productId] = (prod[l.productId] || 0) + l.qty; }));
  page(esc(p.name), `<div class="kpis"><div class="kpi main"><small>الرصيد المستحق عليه</small><b>${fm0(E.partnerBalance(id))} <em>ج</em></b><span class="t">${p.terms === 'credit' ? 'عميل آجل' : 'عميل كاش'}</span></div>
      <div class="kpi"><small>مشتريات الشهر</small><b>${fm0(sumBy(flow.filter(v => v.date >= ms), v => v.total))} <em>ج</em></b></div><div class="kpi"><small>إجمالي المشتريات</small><b>${fm0(sumBy(flow, v => v.total))} <em>ج</em></b><span class="t">${invs.length} فاتورة</span></div></div>
    <div class="bar"><span class="grow"></span>${['owner', 'accountant', 'sales'].includes(U.role()) ? `<button class="btn p" data-act="sale-to" data-arg="${id}">${ic('plus')} بيع للعميل ده</button><button class="btn" data-act="rc-new" data-arg="${id}">${ic('cash')} تحصيل</button>` : ''}${U.waLink(p.phone)}${(p.branches || []).length ? `<button class="btn" data-act="bill-open" data-arg="${id}">${ic('bill')} فاتورة مجمعة للفروع</button>` : ''}<button class="btn" data-act="partner-edit" data-arg="${id}">تعديل البيانات</button></div>
    <div class="grid g-main"><div class="card"><div class="hd"><h3>الفواتير</h3></div><div class="bd">${table('cinv', [{ t: 'الرقم', f: v => `<span class="mono">${esc(v.no)}</span>` }, { t: 'التاريخ', f: v => df(v.date) }, ...((p.branches || []).length ? [{ t: 'الفرع', f: v => esc(v.branchName || '') }] : []), { t: 'الأصناف', f: v => v.lines.map(l => lnText(l, l.count)).join('، ') }, { t: 'الدفع', f: v => E.payLabel(v.method) }, { t: 'الإجمالي', n: 1, f: v => `<b>${fm(v.total)}</b>` }], invs.slice().reverse(), { onRow: v => 'invoice/' + v.id })}</div></div>
      <div class="card"><div class="hd"><h3>بيشتري إيه</h3><span class="sub">كجم</span></div><div class="bd">${hbars(Object.entries(prod).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).map(([k, q]) => ({ label: E.item(k).name, v: q })), v => kgf(v))}
        <div class="kv" style="margin-top:14px"><div><span>التليفون</span><b class="mono">${esc(p.phone || '—')}</b></div><div><span>رقم ضريبي</span><b>${esc(p.taxId || '—')}</b></div></div></div></div></div>
    ${(() => { const pr = p.prices || {}, rows = Object.entries(pr).map(([iid, v]) => ({ it: E.item(iid), v })), canP = ['owner', 'accountant'].includes(U.role());
      return `<div class="card"><div class="hd"><h3>قايمة أسعار العميل</h3><span class="sub">${rows.length ? 'الفاتورة بتاخد السعر ده لوحدها، وتقدر تغيّره وقت البيع' : 'بيتحاسب بأسعار ' + (p.kind === 'wholesale' ? 'الجملة' : 'القطاعي') + ' العادية'}</span>${canP ? `<div class="tools"><button class="btn sm p" data-act="cp-edit" data-arg="${id}">${ic('plus')} تعديل الأسعار</button></div>` : ''}</div><div class="bd">${rows.length ? table('cpr-' + id, [{ t: 'الصنف', f: r => esc(r.it.name) }, { t: 'سعره العادي', n: 1, f: r => fm(p.kind === 'wholesale' ? (r.it.priceWholesale || r.it.priceRetail) : r.it.priceRetail) }, { t: 'سعر العميل', n: 1, f: r => `<b>${fm(r.v)}</b> ${r.it.unit === 'pc' ? '<small>للقطعة</small>' : '<small>للكيلو</small>'}` }, ...(U.isOwner() ? [{ t: 'التكلفة والهامش', f: r => U.costSale(r.it, r.v, { short: true }) }] : [])], rows) : '<div class="empty">مفيش أسعار خاصة</div>'}</div></div>`; })()}
    <div class="card"><div class="hd"><h3>كشف الحساب</h3></div><div class="bd">${table('cst', [{ t: 'التاريخ', f: r => df(r.date) }, { t: 'القيد', f: r => `<span class="mono">${esc(r.no)}</span>` }, ...((p.branches || []).length ? [{ t: 'الفرع', f: r => esc(r.branch || '') }] : []), { t: 'البيان', f: r => tx(r.memo) }, { t: 'مدين', n: 1, f: r => r.dr ? fm(r.dr) : '' }, { t: 'دائن', n: 1, f: r => r.cr ? fm(r.cr) : '' }, { t: 'الرصيد', n: 1, f: r => `<b>${fm(r.run)}</b>` }], st.slice().reverse())}</div></div>`, { crumb: '<a href="#customers">العملاء</a>' });
};
ACTS['cp-edit'] = id => {
  const p = E.partner(id), pr = { ...(p.prices || {}) }, all = S().items.filter(i => (i.cat === 'product' || E.rawSellable(i)) && i.active !== false);
  const draw = () => { const el = document.getElementById('cp-rows'); el.innerHTML = Object.keys(pr).length ? Object.entries(pr).map(([iid, v]) => `<div class="fgrid cp-r" data-id="${iid}"><label class="fld"><span>${esc(E.item(iid).name)}</span><input class="f cp-v" type="number" min="0" step="0.5" value="${v / 100}"></label><div class="fld"><span>&nbsp;</span><button class="btn sm dan" type="button" data-rm="${iid}">شيل</button></div></div>`).join('') : '<div class="empty">ضيف صنف من فوق</div>';
    el.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { read(); delete pr[b.dataset.rm]; draw(); }; }); };
  const read = () => document.querySelectorAll('.cp-r').forEach(r => { const v = toP(r.querySelector('.cp-v').value); pr[r.dataset.id] = v > 0 ? v : 0; });
  modal('قايمة أسعار ' + esc(p.name), `<div class="note info">الأسعار دي بتتحط لوحدها في أي فاتورة للعميل ده${(p.branches || []).length ? ' ولكل فروعه' : ''}، ومع كده تقدر تغيّر السعر وقت البيع.</div>
    <div class="fgrid"><label class="fld"><span>صنف</span><input class="f" id="cp-q" list="cp-l" placeholder="اكتب اسم الصنف"><datalist id="cp-l">${all.map(i => `<option value="${esc(i.name)}">`).join('')}</datalist></label><label class="fld"><span>السعر (ج ${''}للكيلو أو القطعة)</span><input class="f" id="cp-n" type="number" min="0" step="0.5"></label><div class="fld"><span>&nbsp;</span><button class="btn" type="button" id="cp-add">${ic('plus')} ضيف</button></div></div>
    <div id="cp-rows"></div>`,
  { wide: true, saveText: 'حفظ الأسعار', save: async () => { read(); U.priceCheck(Object.entries(pr).filter(([, v]) => v > 0).map(([iid, v]) => { const x = E.item(iid); return { name: x.name, price: v, refs: [E.itemCost(iid).v, x.priceRetail] }; })); await E.setCustomerPrices({ customerId: id, prices: Object.fromEntries(Object.entries(pr).filter(([, v]) => v > 0)) }); toast('اتحفظت قايمة الأسعار', 'ok'); } });
  draw();
  document.getElementById('cp-add').onclick = () => { read(); const it = all.find(i => i.name === val('cp-q').trim()); const v = toP(val('cp-n')); if (!it) { toast('اختار صنف من القايمة', 'bad'); return; } if (!(v > 0)) { toast('اكتب السعر', 'bad'); return; } pr[it.id] = v; document.getElementById('cp-q').value = ''; document.getElementById('cp-n').value = ''; draw(); };
};
function partnerForm(p, type) {
  p = p || { type, kind: 'wholesale', terms: 'credit', items: [] };
  const supItems = () => {
    const groups = [['carcass', 'meat'], ['spice'], ['pack']];
    const names = ['لحوم وقطعيات', 'توابل وإضافات', 'مواد تعبئة'];
    return groups.map((cats, g) => { const its = S().items.filter(i => cats.includes(i.cat)); return `<div><div class="bar" style="margin:6px 0"><b style="font-size:13px">${names[g]}</b><button class="btn sm" type="button" data-act="pf-all" data-arg="${g}">الكل</button></div><div class="pf-grid" data-g="${g}" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px">${its.map(i => `<label style="display:flex;gap:8px;align-items:center;padding:6px 10px;border:1px solid var(--line);border-radius:10px;background:var(--glass2);cursor:pointer"><input type="checkbox" class="pf-i" value="${i.id}" ${(p.items || []).includes(i.id) ? 'checked' : ''}> <span>${esc(i.name)}</span></label>`).join('')}</div></div>`; }).join('');
  };
  return `<div class="fgrid"><label class="fld"><span>الاسم</span><input class="f" id="pf-n" value="${esc(p.name || '')}"></label><label class="fld"><span>التليفون</span><input class="f" id="pf-ph" value="${esc(p.phone || '')}" dir="ltr"></label>
    ${p.type === 'customer' ? `<label class="fld"><span>النوع (قايمة الأسعار)</span><select class="f" id="pf-k"><option value="wholesale" ${p.kind === 'wholesale' ? 'selected' : ''}>جملة · مطعم أو محل</option><option value="retail" ${p.kind === 'retail' ? 'selected' : ''}>قطاعي · فرد</option></select></label>
    <label class="fld"><span>التعامل</span><select class="f" id="pf-t"><option value="credit" ${p.terms === 'credit' ? 'selected' : ''}>آجل</option><option value="cash" ${p.terms === 'cash' ? 'selected' : ''}>كاش</option></select></label>` : ''}
    <label class="fld"><span>الرقم الضريبي</span><input class="f" id="pf-tx" value="${esc(p.taxId || '')}" dir="ltr"></label></div>
    ${p.type === 'customer' ? `<label class="fld"><span>الفروع (لو العميل ليه أكتر من فرع)</span><textarea class="f" id="pf-br" style="min-height:90px" placeholder="المقطم شارع 9 | العنوان | التليفون">${esc((p.branches || []).map(b => [b.name, b.address, b.phone].filter((x, i) => x || i === 0).join(' | ')).join('\n'))}</textarea></label><div class="crumb">كل فرع في سطر: <b>الاسم</b> وبعدين العنوان والتليفون لو موجودين. كل الفروع على حساب واحد، وفي البيع بتختار الفرع، وتقدر تطلع فاتورة مجمعة بكل الفروع.</div>` : ''}
    ${p.type === 'supplier' ? `<div><b>الأصناف اللي بيورّدها</b><div class="crumb">في الاستلام هتظهر الأصناف دي بس، فمحدش يسجل صنف من مورد غلط.</div>${supItems()}${U.isOwner() ? `
      <div class="pf-new" style="margin-top:12px;padding:12px;border:1px dashed var(--line);border-radius:12px">
        <b style="font-size:13px">صنف جديد مش في القايمة؟</b><div class="crumb">اكتب اسمه ونوعه، وهيتضاف للأصناف ويتعلّم للمورد ده على طول.</div>
        <div class="fgrid" style="margin-top:8px"><label class="fld"><span>اسم الصنف</span><input class="f" id="pf-ni-n" placeholder="مثلًا: كتف ضاني"></label>
          <label class="fld"><span>النوع</span><select class="f" id="pf-ni-c"><option value="meat">لحوم وقطعيات (بالكيلو)</option><option value="carcass">لحوم بالعضم (بالكيلو)</option><option value="spice">توابل وإضافات (بالكيلو)</option><option value="pack">مواد تعبئة ومستلزمات (بالقطعة)</option></select></label>
          <label class="fld"><span>القسم (اختياري)</span><input class="f" id="pf-ni-s" placeholder="مثلًا: برازيلى"></label></div>
        <button class="btn" type="button" data-act="pf-newitem">${ic('plus')} ضيف الصنف</button></div>` : ''}</div>` : ''}`;
}
const readPartner = (type, id) => ({ id, type, name: val('pf-n'), phone: val('pf-ph'), kind: type === 'customer' ? val('pf-k') : null, terms: type === 'customer' ? val('pf-t') : 'credit', taxId: val('pf-tx'), ...(type === 'customer' && document.getElementById('pf-br') ? { branches: val('pf-br').split(/\r?\n/).map(l => l.split('|').map(x => x.trim())).filter(c => c[0]).map(c => ({ name: c[0], address: c[1] || '', phone: c[2] || '' })) } : {}), items: type === 'supplier' ? [...document.querySelectorAll('.pf-i:checked')].map(x => x.value) : [] });
// a supplier brings something new: create the item from the supplier form and tick it right away
ACTS['pf-newitem'] = async () => {
  const name = val('pf-ni-n').trim(), cat = val('pf-ni-c'), sub = val('pf-ni-s').trim();
  if (!name) { document.getElementById('pf-ni-n').focus(); toast('اكتب اسم الصنف', 'bad'); return; }
  try {
    const it = await E.saveItem({ name, cat, unit: cat === 'pack' ? 'pc' : 'kg', priceRetail: 0, priceWholesale: 0, minQty: 0, vat: 0, ...(sub && ['meat', 'carcass'].includes(cat) ? { sub } : {}) });
    const made = (it && it.id ? it : S().items.find(i => i.name === name));
    const g = ['carcass', 'meat'].includes(cat) ? 0 : cat === 'spice' ? 1 : 2;
    const grid = document.querySelector(`.pf-grid[data-g="${g}"]`);
    if (grid && made) grid.insertAdjacentHTML('beforeend', `<label style="display:flex;gap:8px;align-items:center;padding:6px 10px;border:1px solid var(--ok);border-radius:10px;background:var(--glass2);cursor:pointer"><input type="checkbox" class="pf-i" value="${made.id}" checked> <span>${esc(made.name)}</span></label>`);
    ['pf-ni-n', 'pf-ni-s'].forEach(id => { document.getElementById(id).value = ''; });
    toast('اتضاف الصنف واتعلّم للمورد', 'ok');
  } catch (e) { toast(e.message, 'bad'); }
};
ACTS['pf-all'] = g => { const boxes = [...document.querySelectorAll(`.pf-grid[data-g="${g}"] .pf-i`)]; const on = !boxes.every(b => b.checked); boxes.forEach(b => { b.checked = on; }); };
ACTS['partner-new'] = type => modal(type === 'customer' ? 'عميل جديد' : 'مورد جديد', partnerForm(null, type), { wide: type === 'supplier', save: async () => { await E.savePartner(readPartner(type)); toast('اتضاف', 'ok'); } });
ACTS['partner-edit'] = id => { const p = E.partner(id); modal('تعديل ' + esc(p.name), partnerForm(p), { wide: p.type === 'supplier', save: async () => { await E.savePartner(readPartner(p.type, id)); toast('اتحفظ', 'ok'); } }); };
ACTS['cust-import'] = () => modal('استيراد عملاء من شيت', `<div class="note info">انسخ الأعمدة من Excel أو Google Sheets والصقها هنا، كل عميل في سطر: <b>الاسم، التليفون، النوع (جملة/قطاعي)، التعامل (آجل/كاش)</b>.</div>
  <textarea class="f" id="ci-t" style="min-height:160px" placeholder="مطعم الشيف&#9;01012345678&#9;جملة&#9;آجل"></textarea>`, { saveText: 'استيراد', save: async () => {
  const lines = val('ci-t').split(/\r?\n/).map(l => l.split(/\t|,|،/).map(x => x.trim())).filter(c => c[0]);
  if (!lines.length) throw new Error('الصق بيانات الأول');
  let n = 0, skip = 0;
  for (const c of lines) { if (S().partners.some(p => p.type === 'customer' && p.name === c[0])) { skip++; continue; } await E.savePartner({ type: 'customer', name: c[0], phone: c[1] || '', kind: /قطاعي|فرد|retail/i.test(c[2] || '') ? 'retail' : 'wholesale', terms: /كاش|نقد|cash/i.test(c[3] || '') ? 'cash' : 'credit' }); n++; }
  toast(`اتضاف ${n} عميل${skip ? ` · ${skip} موجودين قبل كده` : ''}`, 'ok'); } });
ACTS['rc-new'] = id => !id || !S().partners.some(p => p.id === id) ? ACTS['rc-pick']() : modal('تحصيل من ' + esc(E.partner(id).name), `<div class="note info">الرصيد المستحق: <b>${fm(E.partnerBalance(id))} ج</b></div>
  <div class="fgrid"><label class="fld"><span>المبلغ (ج)</span><input class="f" id="rc-a" type="number" min="0" step="0.01" value="${E.partnerBalance(id) / 100}"></label><label class="fld"><span>الطريقة</span><select class="f" id="rc-m">${U.moneyOptions('in', '1101')}</select></label><label class="fld"><span>التاريخ</span><input class="f" id="rc-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>
  <label class="fld"><span>ملاحظة</span><input class="f" id="rc-n"></label>`, { saveText: 'تسجيل التحصيل', save: async () => { await E.receipt({ date: val('rc-d'), customerId: id, amount: toP(val('rc-a')), method: val('rc-m'), memo: val('rc-n') }); toast('اتسجل التحصيل', 'ok'); } });
ACTS['pay-new'] = id => !id || !S().partners.some(p => p.id === id) ? U.go('suppliers') : modal('سداد لـ ' + esc(E.partner(id).name), `<div class="note info">المستحق له: <b>${fm(E.partnerBalance(id))} ج</b></div>
  <div class="fgrid"><label class="fld"><span>المبلغ (ج)</span><input class="f" id="py-a" type="number" min="0" step="0.01" value="${E.partnerBalance(id) / 100}"></label><label class="fld"><span>الطريقة</span><select class="f" id="py-m">${U.moneyOptions('pay', '1101')}</select></label><label class="fld"><span>التاريخ</span><input class="f" id="py-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>
  <label class="fld"><span>ملاحظة</span><input class="f" id="py-n"></label>`, { saveText: 'تسجيل السداد', save: async () => { await E.supplierPayment({ date: val('py-d'), supplierId: id, amount: toP(val('py-a')), method: val('py-m'), memo: val('py-n') }); toast('اتسجل السداد', 'ok'); } });

/* ========== ITEMS & PRICES ========== */
PAGES.items = () => {
  const s = S(), own = isOwner();
  const tb = tabs('it', [['product', 'المنتجات'], ['meat', 'اللحوم'], ['spice', 'التوابل والإضافات'], ['pack', 'مواد التعبئة'], ['hist', 'سجل تعديل الأسعار']], 'product');
  let body;
  if (tb.cur === 'hist') body = table('ph', [{ t: 'الوقت', f: h => tf(h.at) }, { t: 'الصنف', f: h => esc(E.item(h.itemId).name) }, { t: 'السعر', f: h => h.field === 'priceRetail' ? 'قطاعي' : 'جملة' }, { t: 'قبل', n: 1, f: h => fm(h.old) }, { t: 'بعد', n: 1, f: h => `<b>${fm(h.new)}</b>` }, { t: 'التغيير', n: 1, f: h => h.old ? `<span style="color:var(--${h.new >= h.old ? 'bad' : 'ok'})">${h.new >= h.old ? '▲' : '▼'} ${pct(Math.abs(h.new - h.old), h.old)}</span>` : '' }, { t: 'بواسطة', f: h => esc(E.userName(h.user)) }], s.priceHistory.slice().reverse(), { empty: 'مفيش تعديلات أسعار لسه' });
  else {
    const cats = tb.cur === 'meat' ? ['meat', 'carcass', 'byproduct'] : [tb.cur];
    const rows = s.items.filter(i => cats.includes(i.cat) && match('itq', i.name, i.code));
    const cols = [{ t: 'الكود', f: i => `<span class="mono">${esc(i.code)}</span>` }, { t: 'الصنف', f: i => `<b>${esc(i.name)}</b>` }, { t: 'النوع', f: i => E.CAT_NAME[i.cat] }, { t: 'الوحدة', f: i => i.unit === 'kg' ? 'كجم' : 'قطعة' },
      { t: 'الرصيد', n: 1, f: i => qtyf(sumBy(s.lots.filter(l => l.itemId === i.id), l => l.qty), i.unit) }, { t: 'الحد الأدنى', n: 1, f: i => i.minQty ? qtyf(i.minQty, i.unit) : '—' }];
    if (tb.cur === 'product') cols.splice(2, 1, { t: 'القسم', f: i => esc(i.group || '—') }, { t: 'العبوات', f: i => E.packsOf(i).map(packName).join('، ') });
    if (tb.cur === 'product' || tb.cur === 'meat') cols.push({ t: 'قطاعي / كجم', n: 1, f: i => i.priceRetail ? `<b>${fm(i.priceRetail)}</b>` : '—' }, { t: 'جملة / كجم', n: 1, f: i => i.priceWholesale ? `<b>${fm(i.priceWholesale)}</b>` : '—' });
    if (own) cols.push({ t: 'التكلفة · البيع · الهامش', f: i => U.costSale(i, null, { short: true }) }, { t: '', f: i => `<button class="btn sm" data-act="item-edit" data-arg="${i.id}">تعديل</button>` });
    body = table('it-' + tb.cur, cols, rows);
  }
  page('الأصناف والأسعار', `<div class="bar">${tb.html}${searchBox('itq', 'ابحث')}<span class="grow"></span>${own ? `<button class="btn p" data-act="item-edit">${ic('plus')} صنف جديد</button>` : ''}</div>
    ${own ? '<div class="note info">أي تعديل في السعر بيتطبق على الفواتير الجاية بس، والفواتير القديمة بتفضل بسعرها. وكل تعديل بيتسجل في "سجل تعديل الأسعار".</div>' : '<div class="note">تعديل الأسعار والأصناف للمالك بس.</div>'}
    <div class="card"><div class="bd">${body}</div></div>`);
};
ACTS['item-edit'] = id => {
  const it = id ? E.item(id) : { code: '', name: '', cat: 'spice', unit: 'kg', priceRetail: 0, priceWholesale: 0, minQty: 0, vat: 0 };
  const used = id && S().lots.some(l => l.itemId === id);
  modal(id ? 'تعديل ' + esc(it.name) : 'صنف جديد', `<div class="fgrid"><label class="fld"><span>الكود</span><input class="f" value="${id ? esc(it.code) : 'بيتعمل تلقائي'}" disabled dir="${id ? 'ltr' : 'auto'}"></label><label class="fld"><span>الاسم</span><input class="f" id="ie-n" value="${esc(it.name)}"></label>
    <label class="fld"><span>النوع</span><select class="f" id="ie-t" ${used ? 'disabled' : ''}>${Object.entries(E.CAT_NAME).map(([k, n]) => `<option value="${k}" ${it.cat === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="fld"><span>القسم (للمنتجات)</span><select class="f" id="ie-g">${[...new Set([...(it.group ? [it.group] : []), 'مصنعات', 'قطعيات', 'قطعيات مميزة', 'مقبلات', 'لحوم باردة'])].map(g => `<option ${it.group === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
    ${it.cat === 'product' || !id ? `<label class="fld"><span>البوت (للمنتجات)</span><select class="f" id="ie-b"><option value="1">يظهر في البوت</option><option value="0" ${it.bot === false ? 'selected' : ''}>مخفي من البوت</option></select><small class="crumb">المخفي بيفضل يتباع من السيستم عادي، بس البوت مش بيعرضه ولا بياخد عليه طلبات.</small></label>` : ''}
    ${it.cat === 'product' || !id ? `<div class="fld"><span>العبوات المتاحة (للمنتجات)</span><div class="pk-opts">${[...new Set([...E.PACK_SIZES, ...(it.packs || [])])].sort((a, b) => a - b).map(z => `<label><input type="checkbox" class="ie-pk" value="${z}" ${(it.packs || E.PACK_SIZES).includes(z) ? 'checked' : ''}> ${packName(z)}</label>`).join('')}</div></div>` : ''}
    <label class="fld"><span>رقم ثابت للكيلو: التكلفة وسعر البيع (ج) — اختياري</span><input class="f" id="ie-fc" type="number" min="0" step="0.5" value="${it.fixedCost != null ? it.fixedCost / 100 : ''}" placeholder="مثلًا مفاريم 350، غضاريف 35، بوش 150، عضم 0"><small class="crumb">لو اتكتب، الصنف ده بيتحسب وبيتباع بالرقم ده بس (من غير قطاعي وجملة)</small></label>
    <label class="fld"><span>القسم في شاشة العامل (للحوم)</span><input class="f" id="ie-s" list="ie-sl" value="${esc(it.sub || '')}" placeholder="بلدي فريش، برازيلي، دهون…"><datalist id="ie-sl">${[...new Set([...E.MEAT_SECTIONS, ...S().items.map(i => i.sub).filter(Boolean)])].map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
    <label class="fld"><span>الوحدة</span><select class="f" id="ie-u" ${used ? 'disabled' : ''}><option value="kg" ${it.unit === 'kg' ? 'selected' : ''}>كجم</option><option value="pc" ${it.unit === 'pc' ? 'selected' : ''}>قطعة</option></select></label>
    <label class="fld"><span>سعر القطاعي للكيلو (ج)</span><input class="f" id="ie-r" type="number" min="0" step="0.01" value="${it.priceRetail / 100}"></label><label class="fld"><span>سعر الجملة للكيلو (ج)</span><input class="f" id="ie-w" type="number" min="0" step="0.01" value="${it.priceWholesale / 100}"></label>
    <label class="fld"><span>الحد الأدنى (${it.unit === 'kg' ? 'كجم' : 'قطعة'})</span><input class="f" id="ie-m" type="number" min="0" step="1" value="${it.unit === 'kg' ? it.minQty / 1000 : it.minQty}"></label>${!id || it.cat === 'pack' ? `<label class="fld"><span>كيس لعبوة (لمواد التعبئة)</span><select class="f" id="ie-pf"><option value="">مش كيس عبوة</option>${[...new Set([...E.PACK_SIZES, ...(it.packFor ? [it.packFor] : [])])].sort((x, y) => x - y).map(z => { const cur = S().items.find(x => x.packFor === z && x.id !== id); return `<option value="${z}" ${it.packFor === z ? 'selected' : ''}>${packName(z)}${cur ? ` (بدل ${esc(cur.name)})` : ''}</option>`; }).join('')}</select></label><label class="fld"><span>استيكر العبوات</span><select class="f" id="ie-st"><option value="">لأ</option><option value="1" ${it.sticker ? 'selected' : ''}>أيوه، ده الاستيكر اللي بيتلزق على كل عبوة</option></select></label>` : ''}</div>
    ${used ? '<div class="crumb">النوع والوحدة مقفولين لأن الصنف عليه حركات.</div>' : ''}<div class="crumb">سعر القطاعي للقطعيات بيستخدم كمان في توزيع تكلفة التقطيع.</div>`,
  { save: async () => { const unit = val('ie-u'), r_ = toP(val('ie-r')) || 0, w_ = toP(val('ie-w')) || 0, c_ = id ? E.itemCost(id).v : 0, nm_ = val('ie-n');
    if (val('ie-t') !== 'pack' && val('ie-fc') === '') U.priceCheck([{ name: nm_ + ' قطاعي', price: r_, refs: [c_, w_ < r_ * 3 && w_ * 3 > r_ ? w_ : 0] }, { name: nm_ + ' جملة', price: w_, refs: [c_, r_] }]);
    await E.saveItem({ id, name: val('ie-n'), group: val('ie-g'), cat: val('ie-t'), unit, priceRetail: toP(val('ie-r')) || 0, priceWholesale: toP(val('ie-w')) || 0, minQty: unit === 'kg' ? toG(val('ie-m')) || 0 : toI(val('ie-m')) || 0, vat: 0, sub: val('ie-s'), fixedCost: val('ie-fc') === '' ? null : toP(val('ie-fc')), ...(val('ie-t') === 'product' ? { packs: [...document.querySelectorAll('.ie-pk:checked')].map(x => +x.value), ...(document.getElementById('ie-b') ? { bot: val('ie-b') !== '0' } : {}) } : {}), ...(val('ie-t') === 'pack' && document.getElementById('ie-pf') ? { packFor: toI(val('ie-pf')) || 0, sticker: val('ie-st') === '1' } : {}) }); toast('اتحفظ', 'ok'); } });
  const fc = document.getElementById('ie-fc'), lock = () => { const on = fc.value !== ''; for (const k of ['ie-r', 'ie-w']) { const el = document.getElementById(k); el.disabled = on; if (on) el.value = fc.value; } };
  fc.oninput = lock; lock();
};

/* ========== TREASURY ========== */
const MONEY_GROUPS = [['cash', 'الخزن'], ['bank', 'البنوك'], ['wallet', 'المحافظ'], ['gateway', 'الدفع الأونلاين'], ['credit', 'الكريدت (علينا)'], ['loan', 'القروض (علينا)']];
const seenAccs = () => E.ACCOUNTS.filter(a => E.LEAF.has(a.code) && a.money && !U.ownerOnlyAcc(a.code) && !(['1102', '1103', '1104'].includes(a.code) && !E.cashBalance(a.code))).map(a => a.code);
const owed = c => 0 - E.cashBalance(c) || 0; // credit cards and loans are liabilities: show what we owe as a positive number
PAGES.treasury = () => {
  const s = S(), accs = seenAccs(), f = U.FILTER.tacc || '';
  const rows = []; s.journal.forEach(j => { if (!hidMain(j)) return; j.lines.forEach(l => { if (accs.includes(l.acc)) rows.push({ j, l }); }); });
  const cashLike = accs.filter(c => !['credit', 'loan'].includes(E.moneyKind(c)));
  const groups = MONEY_GROUPS.map(([k, t]) => [t, accs.filter(c => E.moneyKind(c) === k)]).filter(([, l]) => l.length);
  page('الخزنة والبنوك', `<div class="kpis"><div class="kpi main"><small>الفلوس المتاحة (خزن + بنوك + محافظ)</small><b>${fm0(sumBy(cashLike, c => E.cashBalance(c)))} <em>ج</em></b></div>
      ${accs.some(c => E.moneyKind(c) === 'credit') ? `<div class="kpi"><small>علينا للكريدت</small><b>${fm0(sumBy(accs.filter(c => E.moneyKind(c) === 'credit'), owed))} <em>ج</em></b></div>` : ''}
      ${accs.some(c => E.moneyKind(c) === 'loan') ? `<div class="kpi"><small>علينا قروض</small><b>${fm0(sumBy(accs.filter(c => E.moneyKind(c) === 'loan'), owed))} <em>ج</em></b></div>` : ''}</div>
    <div class="bar"><span class="grow"></span><button class="btn p" data-act="dp-new">${ic('plus')} إضافة فلوس</button>${U.isOwner() ? '<button class="btn" data-act="ct-new">تحويل بين الحسابات</button>' : ''}<button class="btn" data-act="rc-pick">تحصيل من عميل</button><button class="btn" data-act="py-pick">سداد لمورد</button><button class="btn" data-act="ex-new">مصروف</button>${U.isOwner() ? '<button class="btn" data-act="lp-new">سداد قرض / كريدت</button>' : ''}<button class="btn" data-go="staff">السلف والعهد</button></div>
    <div class="money-groups">${groups.map(([t, l]) => `<div class="card"><div class="hd"><h3>${t}</h3></div><div class="bd"><div class="mrows">${l.map(c => { const k = E.moneyKind(c), v = ['credit', 'loan'].includes(k) ? owed(c) : E.cashBalance(c); return `<button class="mrow ${f === c ? 'on' : ''}" data-act="t-acc" data-arg="${f === c ? '' : c}"><span>${esc(accName(c))}</span><b>${fm(v)} ج</b></button>`; }).join('')}</div></div></div>`).join('')}</div>
    <div class="card"><div class="hd"><h3>${f ? 'حركة ' + esc(accName(f)) : 'كل الحركات'}</h3>${f ? '<div class="tools"><button class="btn sm" data-act="t-acc" data-arg="">كل الحسابات</button></div>' : ''}</div><div class="bd">${table('tr', [{ t: 'التاريخ', f: r => df(r.j.date) }, { t: 'القيد', f: r => `<span class="mono">${esc(r.j.no)}</span>` }, { t: 'الحساب', f: r => accName(r.l.acc) }, { t: 'البيان', f: r => tx(r.j.memo) }, { t: 'وارد', n: 1, f: r => r.l.dr ? `<span style="color:var(--ok)">${fm(r.l.dr)}</span>` : '' }, { t: 'منصرف', n: 1, f: r => r.l.cr ? `<span style="color:var(--bad)">${fm(r.l.cr)}</span>` : '' }, { t: 'بواسطة', f: r => esc(E.userName(r.j.by)) }], rows.filter(r => !f || r.l.acc === f).reverse())}</div></div>`);
};
ACTS['t-acc'] = c => { U.FILTER.tacc = c || ''; U.render(); };
ACTS['dp-new'] = () => {
  const src = E.depositSources().filter(c => !U.ownerOnlyAcc(c) && c !== '1101' && !(['1102', '1103', '1104'].includes(c) && !E.cashBalance(c)));
  const grp = (t, l) => l.length ? `<optgroup label="${t}">${l.map(c => `<option value="${c}">${esc(accName(c))}</option>`).join('')}</optgroup>` : '';
  modal('إضافة فلوس', `<div class="note info">أي فلوس داخلة من برّه البيع والتحصيل: شيك اتصرف، فلوس من الشركاء، قرض، أو أي إيراد تاني.</div>
  <div class="fgrid"><label class="fld"><span>داخلة في</span><select class="f" id="dp-t">${U.moneyOptions('move', U.isOwner() ? '1107' : '1101', U.moneyAccs('move').filter(c => c !== '1104'))}</select></label>
    <label class="fld"><span>جاية منين</span><select class="f" id="dp-s">${grp('الشركاء ورأس المال', src.filter(c => c[0] === '3'))}${grp('قروض', src.filter(c => E.moneyKind(c) === 'loan'))}${grp('إيرادات', src.filter(c => c[0] === '4'))}${grp('صرف من حساب تاني (شيك من البنك…)', src.filter(c => c[0] === '1'))}</select></label>
    <label class="fld"><span>النوع</span><select class="f" id="dp-k">${Object.entries(E.DEPOSIT_KINDS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
    <label class="fld"><span>رقم الشيك / المرجع (اختياري)</span><input class="f" id="dp-r"></label>
    <label class="fld"><span>المبلغ (ج)</span><input class="f" id="dp-a" type="number" min="0" step="0.01"></label>
    <label class="fld"><span>التاريخ</span><input class="f" id="dp-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>
  <label class="fld"><span>البيان (الفلوس دي إيه؟)</span><input class="f" id="dp-n" placeholder="مثلًا: صرف شيك العميل فلان"></label>`,
  { saveText: 'إضافة', save: async () => { await E.deposit({ date: val('dp-d'), to: val('dp-t'), source: val('dp-s'), kind: val('dp-k'), ref: val('dp-r'), amount: toP(val('dp-a')), memo: val('dp-n') }); toast('اتضافت الفلوس', 'ok'); } });
};
ACTS['lp-new'] = () => {
  const L = E.ACCOUNTS.filter(a => E.LEAF.has(a.code) && ['loan', 'credit'].includes(a.money)).map(a => a.code);
  modal('سداد قرض أو كريدت', `<div class="note info">اكتب الأصل اللي بيتسدد، وفوائد/عمولة البنك لوحدها عشان تظهر في المصروفات التمويلية في قائمة الدخل.</div>
  <div class="fgrid"><label class="fld"><span>القرض / الكريدت</span><select class="f" id="lp-a">${L.map(c => `<option value="${c}">${esc(accName(c))} · علينا ${fm0(owed(c))} ج</option>`).join('')}</select></label>
    <label class="fld"><span>الدفع من</span><select class="f" id="lp-f">${U.moneyOptions('cash', '1112')}</select></label>
    <label class="fld"><span>الأصل اللي اتسدد (ج)</span><input class="f" id="lp-v" type="number" min="0" step="0.01"></label>
    <label class="fld"><span>فوائد / عمولة البنك (ج)</span><input class="f" id="lp-c" type="number" min="0" step="0.01" value="0"></label>
    <label class="fld"><span>التاريخ</span><input class="f" id="lp-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>
  <label class="fld"><span>ملاحظة</span><input class="f" id="lp-n" placeholder="مثلًا: قسط شهر ١١"></label>`,
  { saveText: 'تسجيل السداد', save: async () => { await E.payLiability({ date: val('lp-d'), acc: val('lp-a'), from: val('lp-f'), amount: toP(val('lp-v') || '0') || 0, cost: toP(val('lp-c') || '0') || 0, memo: val('lp-n') }); toast('اتسجل السداد', 'ok'); } });
};

/* ========== STAFF ADVANCES & CUSTODY ========== */
PAGES.staff = () => {
  const s = S(), tb = tabs('sf', [['adv', 'السلف'], ['cus', 'العهد']], 'adv'), kind = tb.cur === 'adv' ? 'advance' : 'custody';
  const docs = (kind === 'advance' ? s.docs.advances : s.docs.custody).filter(d => match('sfq', E.staffName(d.staffId), d.memo, d.no));
  const people = s.staff.map(p => ({ p, bal: E.personBalance(kind, p.id), out: sumBy((kind === 'advance' ? s.docs.advances : s.docs.custody).filter(d => d.staffId === p.id), d => d.out || 0) })).filter(r => r.out);
  const who = U.FILTER.sfp || '';
  page('السلف والعهد', `${tb.html}<div class="kpis"><div class="kpi main"><small>${kind === 'advance' ? 'سلف لسه على العمال' : 'عهد لسه مع السواقين'}</small><b>${fm0(sumBy(people, r => r.bal))} <em>ج</em></b></div><div class="kpi"><small>عدد الأشخاص</small><b>${people.filter(r => r.bal).length}</b></div></div>
    <div class="bar">${searchBox('sfq', 'ابحث بالاسم')}<span class="grow"></span>${kind === 'advance' ? `<button class="btn" data-act="adv-back">رد سلفة</button><button class="btn p" data-act="adv-new">${ic('plus')} سلفة جديدة</button>` : `<button class="btn" data-act="cus-settle">تسوية عهدة</button><button class="btn p" data-act="cus-new">${ic('plus')} عهدة جديدة</button>`}</div>
    <div class="grid g-main"><div class="card"><div class="hd"><h3>${who ? esc(E.staffName(who)) : 'كل الحركات'}</h3>${who ? '<div class="tools"><button class="btn sm" data-act="sf-p" data-arg="">الكل</button></div>' : ''}</div><div class="bd">${table('sf-' + kind, [{ t: 'الرقم', f: d => `<span class="mono">${esc(d.no)}</span>` }, { t: 'التاريخ', f: d => df(d.date) }, { t: 'الاسم', f: d => `<b>${esc(E.staffName(d.staffId))}</b>` }, { t: 'البيان', f: d => esc(d.memo) },
      { t: kind === 'advance' ? 'اتصرف له' : 'اتسلم', n: 1, f: d => d.out ? fm(d.out) : '' }, { t: 'رجع', n: 1, f: d => d.back ? fm(d.back) : '' }, ...(kind === 'custody' ? [{ t: 'اتصرف (مصروف)', n: 1, f: d => d.spent ? `${fm(d.spent)} <small>${esc(accName(d.acc))}</small>` : '' }] : []), { t: 'بواسطة', f: d => esc(E.userName(d.by)) }],
      docs.filter(d => !who || d.staffId === who).slice().reverse(), { empty: kind === 'advance' ? 'لسه مفيش سلف' : 'لسه مفيش عهد' })}</div></div>
      <div class="card"><div class="hd"><h3>الرصيد لكل شخص</h3></div><div class="bd"><div class="mrows">${people.map(r => `<button class="mrow ${who === r.p.id ? 'on' : ''}" data-act="sf-p" data-arg="${r.p.id}"><span>${esc(r.p.name)}</span><b>${fm(r.bal)} ج</b></button>`).join('') || '<div class="empty">مفيش</div>'}</div></div></div></div>`);
};
ACTS['sf-p'] = id => { U.FILTER.sfp = id || ''; U.render(); };
const staffList = () => `<datalist id="sf-names">${S().staff.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>`;
const personForm = (pre, extra = '') => `<div class="fgrid"><label class="fld"><span>الاسم</span><input class="f" id="${pre}-p" list="sf-names" placeholder="اكتب أو اختار الاسم">${staffList()}</label>
  <label class="fld"><span>المبلغ (ج)</span><input class="f" id="${pre}-a" type="number" min="0" step="0.01"></label>${extra}
  <label class="fld"><span>التاريخ</span><input class="f" id="${pre}-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>
  <label class="fld"><span>البيان</span><input class="f" id="${pre}-n"></label>`;
ACTS['adv-new'] = () => modal('سلفة جديدة', personForm('av', `<label class="fld"><span>تتصرف من</span><select class="f" id="av-m">${U.moneyOptions('cash', '1101')}</select></label>`), { saveText: 'تسجيل السلفة', save: async () => { await E.advance({ date: val('av-d'), name: val('av-p'), amount: toP(val('av-a')), method: val('av-m'), memo: val('av-n') }); toast('اتسجلت السلفة', 'ok'); } });
ACTS['adv-back'] = () => modal('رد سلفة', personForm('ab', `<label class="fld"><span>رجعت في</span><select class="f" id="ab-m">${U.moneyOptions('cash', '1101')}</select></label>`), { saveText: 'تسجيل', save: async () => { await E.advanceBack({ date: val('ab-d'), name: val('ab-p'), amount: toP(val('ab-a')), method: val('ab-m'), memo: val('ab-n') }); toast('اتسجل', 'ok'); } });
ACTS['cus-new'] = () => modal('عهدة جديدة', `<div class="note info">فلوس مع سواق أو مندوب طالع مشوار. لما يرجع اعمل «تسوية عهدة»: اللي رجع واللي اتصرف.</div>` + personForm('cn', `<label class="fld"><span>تتصرف من</span><select class="f" id="cn-m">${U.moneyOptions('cash', '1101')}</select></label>`), { saveText: 'تسجيل العهدة', save: async () => { await E.custody({ date: val('cn-d'), name: val('cn-p'), amount: toP(val('cn-a')), method: val('cn-m'), memo: val('cn-n') }); toast('اتسجلت العهدة', 'ok'); } });
ACTS['cus-settle'] = () => modal('تسوية عهدة', `<div class="fgrid"><label class="fld"><span>الاسم</span><input class="f" id="cs-p" list="sf-names">${staffList()}</label><label class="fld"><span>التاريخ</span><input class="f" id="cs-d" type="date" value="${E.today()}" max="${E.today()}"></label>
  <label class="fld"><span>فلوس رجعت (ج)</span><input class="f" id="cs-b" type="number" min="0" step="0.01" value="0"></label><label class="fld"><span>رجعت في</span><select class="f" id="cs-m">${U.moneyOptions('cash', '1101')}</select></label>
  <label class="fld"><span>اتصرف على (ج)</span><input class="f" id="cs-s" type="number" min="0" step="0.01" value="0"></label><label class="fld"><span>نوع المصروف</span><select class="f" id="cs-x">${E.EXPENSE_ACCS.map(a => `<option value="${a}" ${a === '5302' ? 'selected' : ''}>${accName(a)}</option>`).join('')}</select></label></div>
  <label class="fld"><span>البيان</span><input class="f" id="cs-n"></label>`, { saveText: 'تسوية', save: async () => { await E.settleCustody({ date: val('cs-d'), name: val('cs-p'), back: toP(val('cs-b') || '0') || 0, method: val('cs-m'), spent: toP(val('cs-s') || '0') || 0, acc: val('cs-x'), memo: val('cs-n') }); toast('اتسوت العهدة', 'ok'); } });
ACTS['rc-pick'] = () => !S().partners.some(p => p.type === 'customer') ? toast('لسه مفيش عملاء', 'bad') : modal('تحصيل من عميل', `<label class="fld"><span>العميل</span><select class="f" id="pk-c">${S().partners.filter(p => p.type === 'customer').map(p => `<option value="${p.id}">${esc(p.name)} · عليه ${fm(E.partnerBalance(p.id))}</option>`).join('')}</select></label>`, { saveText: 'التالي', save: async () => { const id = val('pk-c'); setTimeout(() => ACTS['rc-new'](id)); } });
ACTS['py-pick'] = () => !S().partners.some(p => p.type === 'supplier') ? toast('ضيف مورد الأول من شاشة الموردين', 'bad') : modal('سداد لمورد', `<label class="fld"><span>المورد</span><select class="f" id="pk-s">${S().partners.filter(p => p.type === 'supplier').map(p => `<option value="${p.id}">${esc(p.name)} · له ${fm(E.partnerBalance(p.id))}</option>`).join('')}</select></label>`, { saveText: 'التالي', save: async () => { const id = val('pk-s'); setTimeout(() => ACTS['pay-new'](id)); } });
ACTS['ct-new'] = () => modal('تحويل بين الحسابات', `<div class="fgrid"><label class="fld"><span>من</span><select class="f" id="ct-f">${U.moneyOptions('move', '1101')}</select></label><label class="fld"><span>إلى</span><select class="f" id="ct-t">${U.moneyOptions('move', '1106', U.moneyAccs('move').filter(c => !['1103', '1104'].includes(c)))}</select></label><label class="fld"><span>المبلغ (ج)</span><input class="f" id="ct-a" type="number" min="0" step="0.01"></label><label class="fld"><span>التاريخ</span><input class="f" id="ct-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>`,
  { saveText: 'تحويل', save: async () => { await E.cashTransfer({ date: val('ct-d'), from: val('ct-f'), to: val('ct-t'), amount: toP(val('ct-a')) }); toast('اتحول', 'ok'); } });

/* ========== EXPENSES ========== */
PAGES.expenses = () => {
  const s = S(), p = period('ex', 'month');
  const rows = s.docs.expenses.filter(x => x.date >= p.from && x.date <= p.to).slice().reverse();
  const by = {}; rows.forEach(x => { by[x.acc] = (by[x.acc] || 0) + x.amount; });
  const months = []; const first = s.journal[0] ? s.journal[0].date : E.today();
  for (let m = first.slice(0, 7); E.monthEnd(m + '-01') < E.today(); m = E.addDays(E.monthEnd(m + '-01'), 1).slice(0, 7)) months.push(m);
  const missing = months.filter(m => !s.docs.depreciation.some(d => d.month === m));
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  page('المصروفات والإهلاك', `${U.k4([['إجمالي المصروفات', `${fm0(sumBy(rows, x => x.amount))} <em>ج</em>`, p.label], ['عدد المصروفات', rows.length], ['أكبر بند', top ? `${fm0(top[1])} <em>ج</em>` : '—', top ? accName(top[0]) : ''], ['الإهلاك الشهري', `${fm0(E.monthlyDepreciation(s))} <em>ج</em>`]])}<div class="bar">${periodBar('ex', p.k)}<span class="grow"></span><button class="btn p" data-act="ex-new">${ic('plus')} مصروف جديد</button></div>
    <div class="grid g-main"><div class="card"><div class="bd">${table('ex', [{ t: 'الرقم', f: x => `<span class="mono">${esc(x.no)}</span>` }, { t: 'التاريخ', f: x => df(x.date) }, { t: 'النوع', f: x => accName(x.acc) }, { t: 'البيان', f: x => esc(x.memo) }, { t: 'الدفع', f: x => E.methodName(x.method) }, { t: 'المبلغ', n: 1, f: x => `<b>${fm(x.amount)}</b>` }, { t: 'بواسطة', f: x => esc(E.userName(x.by)) }], rows,
      { foot: `<tr class="tot"><td colspan="5">الإجمالي</td><td class="n">${fm(sumBy(rows, x => x.amount))}</td><td></td></tr>` })}</div></div>
      <div class="card"><div class="hd"><h3>حسب النوع</h3></div><div class="bd">${hbars(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([a, v]) => ({ label: accName(a), v })), v => fm0(v))}</div></div></div>
    <div class="card"><div class="hd"><h3>إهلاك الأصول الثابتة</h3><span class="sub">قسط شهري ${fm(E.monthlyDepreciation(s))} ج</span>${missing.length ? `<div class="tools">${missing.map(m => `<button class="btn sm p" data-act="dep" data-arg="${m}">تسجيل إهلاك ${m}</button>`).join('')}</div>` : ''}</div><div class="bd">
      ${table('fa', [{ t: 'الأصل', f: a => esc(a.name) }, { t: 'الحساب', f: a => accName(a.acc) }, { t: 'القيمة', n: 1, f: a => fm(a.value) }, { t: 'نسبة الإهلاك السنوي', n: 1, f: a => a.rate + '%' }, { t: 'القسط الشهري', n: 1, f: a => fm(Math.round(a.value * a.rate / 100 / 12)) }], s.assets)}
      <div class="crumb" style="margin-top:8px">الأصول وقيمتها افتراضية لحد ما توصل القايمة الحقيقية. اتسجل إهلاك: ${s.docs.depreciation.map(d => d.month).join('، ') || 'لسه'}.</div></div></div>`);
};
ACTS.dep = m => run(() => E.depreciate({ month: m }), 'اتسجل الإهلاك');
ACTS['ex-new'] = () => modal('مصروف جديد', `<div class="fgrid"><label class="fld"><span>النوع</span><select class="f" id="ex-a">${E.EXPENSE_ACCS.map(a => `<option value="${a}">${accName(a)}</option>`).join('')}</select></label><label class="fld"><span>المبلغ (ج)</span><input class="f" id="ex-v" type="number" min="0" step="0.01"></label>
  <label class="fld"><span>الدفع من</span><select class="f" id="ex-m">${U.moneyOptions('pay', '1101')}</select></label><label class="fld"><span>التاريخ</span><input class="f" id="ex-d" type="date" value="${E.today()}" max="${E.today()}"></label></div>
  <label class="fld"><span>البيان</span><input class="f" id="ex-n"></label>`, { save: async () => { await E.expense({ date: val('ex-d'), acc: val('ex-a'), amount: toP(val('ex-v')), method: val('ex-m'), memo: val('ex-n') }); toast('اتسجل المصروف', 'ok'); } });

/* ========== JOURNAL / COA ========== */
const hidMain = j => U.isOwner() || !j.lines.some(l => U.ownerOnlyAcc(l.acc)); // staff see only the sub treasury's money
const JT = { opening: 'افتتاحي', purchase: 'شراء', issue: 'صرف إنتاج', issue_reverse: 'عكس صرف', batch_close: 'قفل تشغيلة', sale: 'بيع', receipt: 'تحصيل', payment: 'سداد', expense: 'مصروف', cash: 'تحويل نقدية', depreciation: 'إهلاك', writeoff: 'إعدام', deposit: 'إضافة فلوس', liability: 'سداد قرض/كريدت', advance: 'سلفة', custody: 'عهدة', return: 'مرتجع', refund: 'رد فلوس مرتجع', rework: 'إعادة تصنيع', butchery: 'تشغيلة جزارة', butchery_close: 'قفل جزارة', butchery_reopen: 'فتح جزارة تاني', butchery_cancel: 'إلغاء جزارة', batch_reopen: 'فتح تشغيلة تاني', purchase_edit: 'تعديل شراء', invoice_edit: 'تعديل سعر فاتورة' };
PAGES.journal = () => {
  const s = S(), p = period('jr', 'month'), ty = U.FILTER.jt || '';
  const rows = s.journal.filter(j => j.date >= p.from && j.date <= p.to && (!ty || j.type === ty) && match('jq', j.no, j.memo) && hidMain(j)).slice().reverse();
  const open = U.FILTER.jopen;
  const tr = rows.slice(0, 200).map(j => `<tr class="click" tabindex="0" data-act="jopen" data-arg="${j.id}"><td class="mono">${esc(j.no)}</td><td>${df(j.date)}</td><td><span class="pill mut">${JT[j.type] || j.type}</span></td><td>${tx(j.memo)}</td><td class="n">${fm(j.total)}</td><td>${esc(E.userName(j.by))}</td><td><span class="pill ok">متوازن</span></td></tr>
    ${open === j.id ? `<tr><td colspan="7" style="background:var(--glass2)"><table class="t"><thead><tr><th>الحساب</th><th>الطرف</th><th class="n">مدين</th><th class="n">دائن</th></tr></thead><tbody>${j.lines.map(l => `<tr><td><span class="mono">${l.acc}</span> ${esc(accName(l.acc))}</td><td>${l.partner ? esc(E.partner(l.partner).name) : ''}</td><td class="n">${l.dr ? fm(l.dr) : ''}</td><td class="n">${l.cr ? fm(l.cr) : ''}</td></tr>`).join('')}<tr class="tot"><td colspan="2">الإجمالي</td><td class="n">${fm(sumBy(j.lines, l => l.dr))}</td><td class="n">${fm(sumBy(j.lines, l => l.cr))}</td></tr></tbody></table></td></tr>` : ''}`).join('');
  page('القيود اليومية', `<div class="note info">القيود بتتعمل تلقائي من العمليات، ومحدش بيكتبها بإيده. ممنوع المسح، والتصحيح بيتعمل بقيد عكسي.</div>
    <div class="bar">${periodBar('jr', p.k)}<select class="f" id="j-t" style="width:auto"><option value="">كل الأنواع</option>${Object.entries(JT).map(([k, n]) => `<option value="${k}" ${ty === k ? 'selected' : ''}>${n}</option>`).join('')}</select>${searchBox('jq', 'ابحث في البيان أو الرقم')}</div>
    <div class="card"><div class="bd"><div class="tw"><table class="t"><thead><tr><th>القيد</th><th>التاريخ</th><th>النوع</th><th>البيان</th><th class="n">المبلغ</th><th>بواسطة</th><th></th></tr></thead><tbody>${tr || '<tr><td colspan="7"><div class="empty">مفيش قيود</div></td></tr>'}</tbody></table></div>${rows.length > 200 ? `<div class="crumb">ظاهر أحدث ٢٠٠ قيد من ${rows.length}. ضيّق الفترة أو استخدم البحث.</div>` : ''}</div></div>`);
  document.getElementById('j-t').onchange = e => { U.FILTER.jt = e.target.value; U.render(); };
};
U.journalRows = () => {
  const p = period('jr', 'month'), ty = U.FILTER.jt || '';
  const head = ['التاريخ', 'رقم القيد', 'النوع', 'البيان', 'كود الحساب', 'الحساب', 'الطرف', 'مدين', 'دائن', 'بواسطة'];
  const out = [head];
  S().journal.filter(j => j.date >= p.from && j.date <= p.to && (!ty || j.type === ty) && match('jq', j.no, j.memo) && hidMain(j)).forEach(j => j.lines.forEach(l => out.push([j.date, j.no, JT[j.type] || j.type, j.memo, l.acc, accName(l.acc), l.partner ? E.partner(l.partner).name : '', l.dr / 100, l.cr / 100, E.userName(j.by)])));
  return out;
};
ACTS.jopen = id => { U.FILTER.jopen = U.FILTER.jopen === id ? null : id; U.render(); };
PAGES.coa = () => {
  const L = E.ledger({}), own = U.isOwner();
  const shown = c => !U.ownerOnlyAcc(c);
  const node = (code, depth) => {
    const a = E.ACCOUNTS.find(x => x.code === code); const kids = E.ACCOUNTS.filter(x => x.parent === code && shown(x.code));
    const leafs = (E.LEAF.has(code) ? [code] : E.leafUnder(code)).filter(shown);
    const b = sumBy(leafs, c => E.bal(L, c) * (E.debitNature(c) === E.debitNature(code) ? 1 : -1));
    const used = E.LEAF.has(code) && S().journal.some(j => j.lines.some(l => l.acc === code));
    const tools = own ? `<button class="btn sm" data-act="acc-edit" data-arg="${code}" aria-label="تغيير الاسم">تعديل</button>${!a.sys && !used ? `<button class="btn sm dan" data-act="acc-del" data-arg="${code}" aria-label="مسح">✕</button>` : ''}${ADDABLE[code] ? `<button class="btn sm" data-act="acc-new" data-arg="${code}">${ic('plus')} حساب</button>` : ''}` : '';
    return `<tr class="${kids.length ? 'sec' : ''}"><td style="padding-inline-start:${10 + depth * 22}px"><span class="mono">${code}</span> ${esc(a.name)}${a.sys ? '' : ' <span class="pill mut">مضاف</span>'}</td><td>${{ asset: 'أصول', liability: 'خصوم', equity: 'حقوق ملكية', income: 'إيرادات', expense: 'مصروفات' }[E.accType(code)]}${a.money ? ` · ${MONEY_KIND[a.money] || ''}` : ''}</td><td class="n">${fm(b)}</td>${own ? `<td class="no-print" style="white-space:nowrap">${tools}</td>` : ''}</tr>` + kids.map(k => node(k.code, depth + 1)).join('');
  };
  page('دليل الحسابات', `<div class="note">${own ? 'تقدر تضيف حساب جديد (بنك، مصروف، قرض…) أو تغيّر اسم أي حساب. الكود والنوع مبيتغيروش، فالشغل القديم بيفضل في مكانه. الحساب الأساسي أو اللي عليه قيود مينفعش يتمسح.' : 'الأرصدة لحد النهارده. المالك بس يقدر يعدّل الحسابات.'}</div>
    <div class="card"><div class="bd"><div class="tw"><table class="t"><thead><tr><th>الحساب</th><th>النوع</th><th class="n">الرصيد</th>${own ? '<th></th>' : ''}</tr></thead><tbody>${E.ACCOUNTS.filter(a => !a.parent).map(a => node(a.code, 0)).join('')}</tbody></table></div></div></div>`);
};
const ADDABLE = { '11': 1, '12': 1, '21': 1, '22': 1, '3': 1, '4': 1, '52': 1, '53': 1, '54': 1, '56': 1 };
const MONEY_KIND = { cash: 'خزنة', bank: 'بنك', wallet: 'محفظة', gateway: 'دفع أونلاين', credit: 'كريدت', loan: 'قرض' };
ACTS['acc-new'] = parent => {
  const kinds = { '12': [['', 'حساب عادي'], ['bank', 'حساب بنك'], ['cash', 'خزنة'], ['wallet', 'محفظة']], '21': [['', 'حساب عادي'], ['credit', 'كريدت']] }[parent];
  modal('حساب جديد تحت ' + esc(accName(parent)), `<div class="fgrid"><label class="fld"><span>اسم الحساب</span><input class="f" id="ac-n"></label>${kinds ? `<label class="fld"><span>النوع</span><select class="f" id="ac-k">${kinds.map(([k, n]) => `<option value="${k}" ${parent === '12' && k === 'bank' ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}</div>
    <div class="crumb">${parent === '22' ? 'هيتعمل كقرض: بتصرفه من «إضافة فلوس» وبتسدده من «سداد قرض / كريدت».' : 'بعد الحفظ بيظهر في الشاشات اللي بتستخدمه (المصروفات، الخزنة…).'}</div>`,
  { saveText: 'إضافة', save: async () => { const a = await E.saveAccount({ name: val('ac-n'), parent, money: kinds ? val('ac-k') : '' }); toast(`اتضاف ${a.code}`, 'ok'); } });
};
ACTS['acc-edit'] = code => modal('تغيير اسم الحساب ' + code, `<label class="fld"><span>الاسم</span><input class="f" id="ac-n" value="${esc(accName(code))}"></label><div class="crumb">الكود والقيود القديمة مبيتغيروش.</div>`, { saveText: 'حفظ', save: async () => { await E.saveAccount({ code, name: val('ac-n') }); toast('اتغير الاسم', 'ok'); } });
ACTS['acc-del'] = code => modal('مسح الحساب', `<p>هتمسح الحساب <b>${esc(accName(code))}</b> (${code}). مفيش عليه أي قيود.</p>`, { saveText: 'امسح', save: async () => { await E.deleteAccount(code); toast('اتمسح', 'ok'); } });

/* ========== REPORTS ========== */
PAGES.reports = () => {
  const tb = tabs('rp', [['is', 'قائمة الدخل'], ['bs', 'الميزانية'], ['ma', 'حساب التشغيل والمتاجرة'], ['tb', 'ميزان المراجعة'], ['chk', 'فحص الدقة']], 'is');
  const p = period('rp', 'month');
  const row = (l, v, cls = '', indent = 0) => `<tr class="${cls}"><td style="padding-inline-start:${10 + indent * 22}px">${l}</td><td class="n">${v == null ? '' : fm(v)}</td></tr>`;
  let body = '', top = ''; const g = v => `${fm0(v)} <em>ج</em>`;
  if (tb.cur === 'is') {
    const r = E.incomeStatement(p);
    top = U.k4([[r.net >= 0 ? 'صافي الربح' : 'صافي الخسارة', g(Math.abs(r.net)), 'بعد كل المصروفات'], ['صافي الإيرادات', g(r.revenue)], ['مجمل الربح', g(r.gross), `هامش ${pct(r.gross, r.revenue)}`], ['إجمالي المصروفات', g(r.opex)]]);
    body = `<table class="t fs"><tbody>${row('الإيرادات', null, 'sec')}${row('مبيعات جملة (مطاعم ومحلات)', r.wholesale, '', 1)}${row('مبيعات قطاعي (أفراد)', r.retail, '', 1)}${r.delivery ? row('إيراد التوصيل', r.delivery, '', 1) : ''}${r.other.filter(x => x.amount).map(x => row(accName(x.code), x.amount, '', 1)).join('')}${row('صافي الإيرادات', r.revenue, 'tot')}
      ${row('(−) تكلفة البضاعة المباعة', r.cogs, '', 1)}${row(`مجمل الربح · هامش ${pct(r.gross, r.revenue)}`, r.gross, 'tot')}
      ${row('مصروفات المصنع', null, 'sec')}${r.factory.map(x => row(accName(x.code), x.amount, '', 1)).join('')}
      ${row('مصروفات البيع والتسويق', null, 'sec')}${r.selling.map(x => row(accName(x.code), x.amount, '', 1)).join('')}
      ${row('مصروفات إدارية وعمومية', null, 'sec')}${r.admin.map(x => row(accName(x.code), x.amount, '', 1)).join('')}
      ${row('مصروفات تمويلية وبنكية', null, 'sec')}${r.finance.map(x => row(accName(x.code), x.amount, '', 1)).join('')}
      ${row('إجمالي المصروفات', r.opex, 'tot')}<tr class="tot"><td style="font-size:16px">${r.net >= 0 ? 'صافي الربح' : 'صافي الخسارة'}</td><td class="n" style="font-size:16px;color:var(--${r.net >= 0 ? 'ok' : 'bad'})">${fm(r.net)}</td></tr></tbody></table>
      <div class="crumb" style="margin-top:8px">الأجور والكهربا مش داخلة في تكلفة التشغيلة (حسب الاتفاق)، فبتظهر هنا كمصروفات مصنع. والإهلاك بيتسجل آخر كل شهر.</div>`;
  } else if (tb.cur === 'bs') {
    const r = E.balanceSheet({ asOf: p.to });
    top = U.k4([['إجمالي الأصول', g(r.assets)], ['إجمالي الخصوم', g(r.liabT)], ['إجمالي حقوق الملكية', g(r.equityT)]]);
    body = `<div class="grid g2"><table class="t fs"><tbody>${row('الأصول الثابتة', null, 'sec')}${r.fixed.map(x => row(accName(x.code), x.amount, '', 1)).join('')}${row('(−) مجمع الإهلاك', -r.dep, '', 1)}${row('صافي الأصول الثابتة', r.fixedNet, 'tot')}
      ${row('الأصول المتداولة', null, 'sec')}${r.current.map(x => row(accName(x.code), x.amount, '', 1)).join('')}${row('إجمالي الأصول المتداولة', r.currentT, 'tot')}<tr class="tot"><td style="font-size:16px">إجمالي الأصول</td><td class="n" style="font-size:16px">${fm(r.assets)}</td></tr></tbody></table>
      <table class="t fs"><tbody>${row('الخصوم المتداولة', null, 'sec')}${r.liab.map(x => row(accName(x.code), x.amount, '', 1)).join('')}${row('القروض', null, 'sec')}${r.loans.map(x => row(accName(x.code), x.amount, '', 1)).join('')}${row('إجمالي الخصوم', r.liabT, 'tot')}
      ${row('حقوق الملكية', null, 'sec')}${r.equity.map(x => row(accName(x.code), x.amount, '', 1)).join('')}${row('ربح (خسارة) الفترة الحالية', r.earnings, '', 1)}${row('إجمالي حقوق الملكية', r.equityT, 'tot')}
      <tr class="tot"><td style="font-size:16px">إجمالي الخصوم وحقوق الملكية</td><td class="n" style="font-size:16px">${fm(r.liabT + r.equityT)}</td></tr></tbody></table></div>
      <div class="note ${r.balanced ? 'ok' : 'bad'}" style="margin-top:12px">${r.balanced ? '✓ الميزانية متوازنة: الأصول = الخصوم + حقوق الملكية' : '✗ فرق ' + fm(r.diff)} · لحد ${df(p.to)}</div>`;
  } else if (tb.cur === 'ma') {
    const r = E.manufacturingAccount(p);
    body = `<table class="t fs"><tbody>${row('الخامات (لحوم وتوابل)', null, 'sec')}${row('رصيد أول المدة', r.rawOpen, '', 1)}${row('(+) المشتريات', r.rawPurch, '', 1)}${row('(−) الهالك والتالف', r.rawLost, '', 1)}${row('(−) رصيد آخر المدة', r.rawClose, '', 1)}${row('الخامات المستخدمة في الإنتاج', r.rawUsed, 'tot')}
      ${row('مواد التعبئة', null, 'sec')}${row('رصيد أول المدة', r.packOpen, '', 1)}${row('(+) المشتريات', r.packPurch, '', 1)}${row('(−) الهالك والتالف', r.packLost, '', 1)}${row('(−) رصيد آخر المدة', r.packClose, '', 1)}${row('مواد التعبئة المستخدمة', r.packUsed, 'tot')}
      ${row('(+) إنتاج تحت التشغيل أول المدة', r.wipOpen, '', 1)}${row('(−) إنتاج تحت التشغيل آخر المدة', r.wipClose, '', 1)}${row('تكلفة الإنتاج التام', r.production, 'tot')}
      ${row('المتاجرة', null, 'sec')}${row('(+) مخزون منتج تام أول المدة', r.fgOpen, '', 1)}${row('(−) هالك منتج تام', r.fgLost, '', 1)}${row('(−) مخزون منتج تام آخر المدة', r.fgClose, '', 1)}${r.costFix ? row('(+) فروق تعديل سعر شراء لبضاعة اتصرفت', r.costFix, '', 1) : ''}${row('تكلفة المبيعات', r.cogs, 'tot')}
      ${row('صافي المبيعات', r.revenue, '', 1)}<tr class="tot"><td style="font-size:16px">مجمل الربح</td><td class="n" style="font-size:16px">${fm(r.gross)}</td></tr></tbody></table>
      <div class="note ${r.check ? 'ok' : 'bad'}" style="margin-top:12px">${r.check ? '✓ تكلفة الإنتاج وتكلفة المبيعات المحسوبة هنا = المسجلة في القيود بالظبط' : '✗ فيه فرق بين الحساب والقيود'}</div>`;
  } else if (tb.cur === 'tb') {
    const r = E.trialBalance(p);
    body = `<div class="tw"><table class="t"><thead><tr><th>الحساب</th><th class="n">أول المدة مدين</th><th class="n">أول المدة دائن</th><th class="n">حركة مدين</th><th class="n">حركة دائن</th><th class="n">آخر المدة مدين</th><th class="n">آخر المدة دائن</th></tr></thead><tbody>
      ${r.rows.map(x => `<tr><td><span class="mono">${x.code}</span> ${esc(x.name)}</td>${['openDr', 'openCr', 'dr', 'cr', 'endDr', 'endCr'].map(k => `<td class="n">${x[k] ? fm(x[k]) : ''}</td>`).join('')}</tr>`).join('')}
      <tr class="tot"><td>الإجمالي</td>${['openDr', 'openCr', 'dr', 'cr', 'endDr', 'endCr'].map(k => `<td class="n">${fm(r.totals[k])}</td>`).join('')}</tr></tbody></table></div>
      <div class="note ${r.totals.endDr === r.totals.endCr && r.totals.dr === r.totals.cr ? 'ok' : 'bad'}" style="margin-top:12px">${r.totals.endDr === r.totals.endCr ? '✓ الميزان متوازن' : '✗ الميزان مش متوازن'}</div>`;
  } else {
    const c = E.integrity();
    body = `<div class="list">${c.map(x => `<div class="li"><span class="pill ${x.ok ? 'ok' : 'bad'}">${x.ok ? '✓ سليم' : '✗ فرق'}</span><div class="x"><b>${esc(x.name)}</b>${x.detail ? `<small>${esc(x.detail)}</small>` : ''}</div></div>`).join('')}</div>
      <div class="crumb" style="margin-top:8px">الفحص ده بيتعمل على كل البيانات في كل مرة: بيطابق دفتر الأستاذ مع المخازن والتشغيلات وكشوف حساب العملاء والموردين.</div>`;
  }
  page('القوائم المالية', `<div class="bar">${tb.html}</div>${tb.cur !== 'chk' ? `<div class="bar">${periodBar('rp', p.k)}<span class="crumb">${tb.cur === 'bs' ? 'لحد ' + df(p.to) : 'من ' + df(p.from) + ' لحد ' + df(p.to)}</span><span class="grow"></span><button class="btn" data-act="print">${ic('print')} طباعة</button></div>` : ''}${top}<div class="card"><div class="bd">${body}</div></div>`);
};

/* ========== ADMIN ========== */
PAGES.audit = () => {
  const s = S(), uf = U.FILTER.au || '';
  const rows = s.audit.filter(a => (!uf || a.user === uf) && match('aq', a.text, a.ref)).slice().reverse();
  page('سجل الحركات', `<div class="note info">كل حركة في السيستم متسجلة باسم اللي عملها ووقتها، ومحدش يقدر يمسحها.</div>
    <div class="bar"><select class="f" id="au-u" style="width:auto"><option value="">كل المستخدمين</option>${s.users.map(u => `<option value="${u.id}" ${uf === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>${searchBox('aq', 'ابحث')}</div>
    <div class="card"><div class="bd">${table('au', [{ t: 'الوقت', f: a => tf(a.at) }, { t: 'المستخدم', f: a => `<b>${esc(E.userName(a.user))}</b>` }, { t: 'المرجع', f: a => `<span class="mono">${esc(a.ref || '')}</span>` }, { t: 'الحركة', f: a => tx(a.text) }], rows)}</div></div>`);
  document.getElementById('au-u').onchange = e => { U.FILTER.au = e.target.value; U.render(); };
};
PAGES.users = () => {
  const s = S(), live = U.LIVE;
  const cols = [{ t: 'الاسم', f: u => `<span style="display:inline-flex;gap:10px;align-items:center">${U.avatar(u, 'av-sm')}<b>${esc(u.name)}</b></span>` }, { t: 'اسم الدخول', f: u => `<span class="mono">${esc(u.username || '—')}</span>` }, { t: 'الدور', f: u => E.ROLES[u.role].name }, { t: 'الحالة', f: u => u.active === false ? '<span class="pill bad">موقوف</span>' : '<span class="pill ok">شغال</span>' }];
  cols.push({ t: '', f: u => live ? (u.id === s.currentUser ? `<span class="pill red">حسابك</span> <button class="btn sm" data-act="usr-pw" data-arg="${u.id}">غيّر الباسورد</button>` : `<button class="btn sm" data-act="usr-edit" data-arg="${u.id}">تعديل</button> <button class="btn sm" data-act="usr-pw" data-arg="${u.id}">باسورد جديد</button>`) : (u.id === s.currentUser ? '<span class="pill red">الحساب الحالي</span>' : `<button class="btn sm" data-act="as-user" data-arg="${u.id}">جرّب كـ ${esc(u.name)}</button>`) });
  if (live) setTimeout(loadRequests);
  page('المستخدمين والصلاحيات', `${live ? '<div id="req-box"></div>' : ''}<div class="card"><div class="hd"><h3>المستخدمين</h3><span class="sub">${live ? 'كل واحد يدخل باسم المستخدم والباسورد بتوعه' : 'في نسخة التدريب جرّب أي حساب من "جرّب كـ" فوق'}</span>${live ? `<div class="tools"><button class="btn p" data-act="usr-new">${ic('plus')} مستخدم جديد</button></div>` : ''}</div><div class="bd">${table('us', cols, s.users)}</div></div>
    <div class="card"><div class="hd"><h3>مين يشوف إيه</h3><span class="sub">حسب الدور. اللي متحدد له شاشات باسمه بيمشي على شاشاته هو</span><div class="tools"><button class="btn sm" data-go="access">غيّر الصلاحيات</button></div></div><div class="bd"><div class="tw"><table class="t"><thead><tr><th>الشاشة</th>${['owner', ...ACC_ROLES].map(r => `<th>${E.ROLES[r].name}</th>`).join('')}</tr></thead><tbody>${accRows().map(x => `<tr><td>${x.t}</td>${['owner', ...ACC_ROLES].map(r => `<td>${r === 'owner' || roleDefault(r, x) ? '<span class="pill ok">✓</span>' : '<span style="color:var(--muted)">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <ul class="crumb" style="margin:10px 0 0;padding-inline-start:18px"><li>العامل بيصرف بس، ومينفعش يعدّل بعد التأكيد. التصحيح بطلب، والمالك بس اللي يوافق.</li><li>تعديل الأسعار والأصناف والإعدادات والمستخدمين للمالك بس.</li><li>المشرف والعامل والمبيعات مش بيشوفوا التكاليف والأرباح في الشاشات.</li></ul></div></div>`);
};
async function loadRequests() {
  const box = document.getElementById('req-box'); if (!box) return;
  const { data, error } = await U.sb().from('profiles').select('*').eq('role', 'pending').order('created_at');
  if (!document.getElementById('req-box')) return;
  if (error) { box.innerHTML = '<div class="note bad">طلبات الحسابات متحملتش. حدّث الصفحة وجرّب تاني.</div>'; return; }
  if (!data || !data.length) { box.innerHTML = ''; return; }
  const roleSel = id => `<select class="f" id="rr-${id}" style="width:auto;min-width:170px">${roleChoices('sales')}</select>`;
  box.innerHTML = `<div class="card" style="border-color:var(--red)"><div class="hd"><h3>طلبات الحسابات</h3><span class="sub">${data.length} طلب · اختار الصلاحية ودوس قبول</span></div><div class="bd"><div class="list">${data.map(p => `<div class="li" style="flex-wrap:wrap;gap:10px"><div class="x" style="min-width:180px"><b>${esc(p.name)}</b> <span class="mono">${esc(p.username)}</span><small>${esc(p.phone || '')} · ${p.active ? '<span class="pill warn">اتقبل ومستني صلاحية</span>' : '<span class="pill info">طلب جديد</span>'}</small></div>${roleSel(p.user_id)}<button class="btn sm p" data-act="req-ok" data-arg="${p.user_id}">${p.active ? 'حدد الصلاحية' : 'قبول بالصلاحية دي'}</button>${p.active ? '' : `<button class="btn sm dan" data-act="req-no" data-arg="${p.user_id}">رفض</button>`}</div>`).join('')}</div></div></div>`;
}
const approveReq = id => run(async () => { await U.api('approveRequest', { id, role: val('rr-' + id) }); await reloadLive(); await U.countRequests(); }, 'اتقبل واتحددت الصلاحية');
ACTS['req-ok'] = id => { if (val('rr-' + id) !== 'owner') return approveReq(id); const role = val('rr-' + id);
  modal('صلاحية أدمن', '<div class="note bad">الأدمن بيشوف ويعدّل <b>كل حاجة</b>: الأسعار، والحسابات، والمستخدمين، والإعدادات، وتصفير الحسابات. اديها لحد واثق فيه بس.</div>', { saveText: 'أيوه، اديله أدمن', save: async () => { await U.api('approveRequest', { id, role }); await reloadLive(); await U.countRequests(); toast('اتقبل كأدمن', 'ok'); } }); };
ACTS['req-no'] = id => modal('رفض الطلب', '<div class="note bad">الحساب هيتمسح، ولو حب يطلب تاني يقدر.</div>', { saveText: 'رفض', save: async () => { await U.api('rejectRequest', { id }); await reloadLive(); await U.countRequests(); toast('اترفض الطلب', 'ok'); } });
ACTS['as-user'] = id => { E.setUser(id); toast('دخلت كـ ' + E.me().name); location.hash = '#' + (E.me().role === 'worker' ? 'worker' : 'home'); U.render(); };
// every assignable role; "pending" is a state, not a choice
function roleChoices(sel) { return Object.entries(E.ROLES).filter(([k]) => k !== 'pending').map(([k, r]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${k === 'owner' ? 'أدمن · كل الصلاحيات' : r.name}</option>`).join(''); }
const roleOpts = sel => roleChoices(sel);
ACTS['usr-new'] = () => modal('مستخدم جديد', `<div class="fgrid"><label class="fld"><span>الاسم</span><input class="f" id="un-n"></label><label class="fld"><span>اسم الدخول (إنجليزي صغير)</span><input class="f" id="un-u" dir="ltr" autocomplete="off" placeholder="mahmoud"></label>
  <label class="fld"><span>الدور</span><select class="f" id="un-r">${roleOpts('worker')}</select></label><label class="fld"><span>الباسورد (٨ حروف على الأقل)</span><input class="f" id="un-p" dir="ltr" autocomplete="new-password" value="${genPw()}"></label></div>
  <div class="note info">ادّي الموظف اسم الدخول والباسورد. وتقدر تغيّر الباسورد بعدين من هنا.</div>`, { saveText: 'إنشاء الحساب', save: async () => { await U.api('createUser', { username: val('un-u').trim().toLowerCase(), name: val('un-n'), role: val('un-r'), password: val('un-p') }); await reloadLive(); toast('اتعمل الحساب', 'ok'); } });
ACTS['usr-edit'] = id => { const u = S().users.find(x => x.id === id); modal('تعديل ' + esc(u.name), `<div class="fgrid"><label class="fld"><span>الاسم</span><input class="f" id="ue-n" value="${esc(u.name)}"></label><label class="fld"><span>الدور</span><select class="f" id="ue-r">${roleOpts(u.role)}</select></label>
  <label class="fld"><span>الحالة</span><select class="f" id="ue-a"><option value="1" ${u.active !== false ? 'selected' : ''}>شغال</option><option value="0" ${u.active === false ? 'selected' : ''}>موقوف (مش هيقدر يدخل)</option></select></label></div>`,
  { save: async () => { await U.api('updateUser', { id, name: val('ue-n'), role: val('ue-r'), active: val('ue-a') === '1' }); await reloadLive(); toast('اتحفظ', 'ok'); } }); };
ACTS['usr-pw'] = id => { const u = S().users.find(x => x.id === id); modal('باسورد جديد لـ ' + esc(u.name), `<label class="fld"><span>الباسورد الجديد</span><input class="f" id="up-p" dir="ltr" value="${genPw()}"></label><div class="note">انسخ الباسورد وادّيه للموظف قبل ما تحفظ.</div>`,
  { save: async () => { await U.api('resetPassword', { id, password: val('up-p') }); toast('اتغير الباسورد', 'ok'); } }); };
function genPw() { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; let p = ''; const a = new Uint32Array(10); crypto.getRandomValues(a); a.forEach(x => { p += c[x % c.length]; }); return p.slice(0, 4) + '-' + p.slice(4, 8) + p.slice(8); }
async function reloadLive() { await U.loadState(); }
/* ========== EDIT REQUESTS (owner decides; Telegram has the same buttons) ========== */
PAGES.requests = () => {
  const s = S(), tb = tabs('rq', [['pending', 'مستنية موافقة'], ['done', 'اتعامل معاها']], 'pending');
  const ch = (s.docs.changes || []).map(c => ({ kind: 'chg', id: c.id, no: c.no, what: E.CHANGE_OPS[c.op], text: c.text, reason: c.reason, by: c.by, at: c.at, status: c.status }));
  const co = s.docs.corrections.map(c => ({ kind: 'cor', id: c.id, no: c.no, what: 'تصحيح صرف', text: `${(s.docs.batches.find(b => b.id === c.batchId) || {}).no || ''} · ${E.item(c.itemId).name}: ${qtyf(c.oldQty, E.item(c.itemId).unit)} ← ${qtyf(c.newQty, E.item(c.itemId).unit)}`, reason: c.reason, by: c.by, at: c.at, status: c.status }));
  const rows = [...ch, ...co].filter(r => (tb.cur === 'pending') === (r.status === 'pending')).sort((a, b) => (a.at < b.at ? 1 : -1));
  page('طلبات التعديل', `<div class="note info">أي تعديل على حاجة اتسجلت (استلام، فاتورة، مرتجع، صرف) من غير المالك بيستنى هنا. نفس الطلب بيوصلك على تليجرام بزرار «موافقة» و«رفض».</div><div class="bar">${tb.html}</div>
    <div class="card"><div class="bd">${table('rq-' + tb.cur, [{ t: 'الرقم', f: r => `<span class="mono">${esc(r.no)}</span>` }, { t: 'النوع', f: r => `<span class="pill info">${esc(r.what)}</span>` }, { t: 'التفاصيل', w: 1, f: r => tx(r.text) }, { t: 'السبب', f: r => esc(r.reason || '') }, { t: 'من', f: r => esc(E.userName(r.by)) }, { t: 'الوقت', f: r => tf(r.at) },
      { t: '', f: r => r.status === 'pending' ? `<button class="btn sm ok" data-act="rq-ok" data-arg="${r.kind}|${r.id}">موافقة</button> <button class="btn sm dan" data-act="rq-no" data-arg="${r.kind}|${r.id}">رفض</button>` : r.status === 'approved' ? '<span class="pill ok">اتوافق</span>' : '<span class="pill bad">اترفض</span>' }], rows, { empty: tb.cur === 'pending' ? 'مفيش طلبات مستنية' : 'لسه مفيش' })}</div></div>`);
};
const rqDo = (arg, yes) => { const [k, id] = arg.split('|'); modal(yes ? 'موافقة على الطلب' : 'رفض الطلب', `<p>${yes ? 'التعديل هيتنفذ على طول ويتسجل باسمك في سجل الحركات. متأكد؟' : 'الطلب هيترفض ومش هيتغير حاجة.'}</p>`, { saveText: yes ? 'أيوه، وافق' : 'ارفض', save: async () => { if (k === 'chg') await E.decideChange(id, yes); else await E.decideCorrection(id, yes); toast(yes ? 'اتوافق واتنفذ' : 'اترفض', 'ok'); } }); };
ACTS['rq-ok'] = a => rqDo(a, true);
ACTS['rq-no'] = a => rqDo(a, false);

/* ========== SCREENS PER ROLE (owner) ========== */
const ACC_ROLES = ['accountant', 'storekeeper', 'supervisor', 'worker', 'packer', 'sales'];
const accRows = () => U.NAV.flatMap(([g, items]) => items.filter(([id]) => !U.LOCKED.has(id) && id !== 'home').map(([id, t, , roles]) => ({ g, id, t, roles })));
const roleDefault = (r, x) => ((S().settings.access || {})[x.id] || x.roles.filter(q => q !== 'owner')).includes(r);
PAGES.access = () => {
  const tb = tabs('acc', [['people', 'لكل شخص'], ['roles', 'لكل دور']], 'people');
  const ua = S().settings.userAccess || {}, rows = accRows();
  let body;
  if (tb.cur === 'people') {
    const people = S().users.filter(u => u.role !== 'owner' && u.id !== 'bot');
    body = `<div class="note info">كل شخص بيشوف شاشات دوره، إلا لو حددت له شاشات بنفسك. أي مستخدم جديد بيظهر هنا أول ما يتعمل، فتقدر تحدد هو مين وبيشوف إيه. الصلاحية في العمليات نفسها بتفضل حسب دوره.</div>
      <div class="card"><div class="bd">${table('accp', [{ t: 'الاسم', f: u => `<span style="display:inline-flex;gap:10px;align-items:center">${U.avatar(u, 'av-sm')}<b>${esc(u.name)}</b></span>` }, { t: 'الدور', f: u => esc(E.ROLES[u.role] ? E.ROLES[u.role].name : u.role) },
        { t: 'الشاشات', f: u => u.role === 'pending' ? '<span class="pill warn">مستني دور: حدده من «المستخدمين»</span>' : ua[u.id] ? `<span class="pill info">مخصص · ${ua[u.id].length} شاشة</span>` : '<span class="pill mut">زي دوره</span>' },
        { t: '', f: u => u.role === 'pending' ? `<button class="btn sm" data-go="users">حدد الدور</button>` : `<button class="btn sm" data-act="accp-edit" data-arg="${u.id}">حدد الشاشات</button>${ua[u.id] ? ` <button class="btn sm" data-act="accp-reset" data-arg="${u.id}">زي دوره</button>` : ''}` }], people, { empty: 'مفيش مستخدمين غيرك لسه' })}</div></div>`;
  } else {
    const a = S().settings.access || {};
    body = `<div class="note info">علّم الشاشات اللي كل دور يشوفها في القايمة. إنت (المالك) بتشوف كل حاجة دايمًا، وشاشات المستخدمين والصلاحيات والإعدادات ليك لوحدك.<br>خلّي بالك: فتح شاشة لدور مش بيديله صلاحية العمليات اللي فيها. مثلًا لو فتحت «الخزنة» لأمين المخزن هيشوفها، بس السيستم هيرفض لو حاول يصرف منها.</div>
    <div class="card"><div class="bd"><div class="tw"><table class="t acc-t"><thead><tr><th>الشاشة</th>${ACC_ROLES.map(r => `<th class="n">${esc(E.ROLES[r].name)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(x => `<tr><td><b>${esc(x.t)}</b>${x.g ? ` <small class="crumb">${esc(x.g)}</small>` : ''}</td>${ACC_ROLES.map(r => `<td class="n"><input type="checkbox" class="acc-c" data-p="${x.id}" data-r="${r}" ${(a[x.id] || x.roles.filter(q => q !== 'owner')).includes(r) ? 'checked' : ''} aria-label="${esc(x.t)} · ${esc(E.ROLES[r].name)}"></td>`).join('')}</tr>`).join('')}
    </tbody></table></div><div class="bar" style="margin-top:12px"><button class="btn" data-act="acc-reset">رجّع الافتراضي</button><span class="grow"></span><button class="btn p" data-act="acc-save">${ic('check')} حفظ</button></div></div></div>`;
  }
  page('الصلاحيات', `<div class="bar">${tb.html}</div>${body}`);
};
ACTS['accp-edit'] = id => {
  const u = S().users.find(x => x.id === id), cur = (S().settings.userAccess || {})[id], rows = accRows();
  modal('شاشات ' + esc(u.name), `<div class="note info">دوره: <b>${esc(E.ROLES[u.role].name)}</b>. علّم الشاشات اللي يشوفها. الرئيسية ظاهرة دايمًا.</div>
    <div class="acc-list">${rows.map(x => `<label><input type="checkbox" class="accp-c" value="${x.id}" ${(cur ? cur.includes(x.id) : roleDefault(u.role, x)) ? 'checked' : ''}> ${esc(x.t)}${x.g ? ` <small class="crumb">${esc(x.g)}</small>` : ''}</label>`).join('')}</div>`,
  { saveText: 'حفظ', save: async () => { await E.updateUserAccess({ userId: id, pages: [...document.querySelectorAll('.accp-c:checked')].map(c => c.value) }); toast('اتحفظت شاشات ' + u.name, 'ok'); } });
};
ACTS['accp-reset'] = id => run(() => E.updateUserAccess({ userId: id, pages: null }), 'رجع زي دوره');
ACTS['acc-save'] = () => { const map = {}; document.querySelectorAll('.acc-c').forEach(c => { (map[c.dataset.p] = map[c.dataset.p] || []); if (c.checked) map[c.dataset.p].push(c.dataset.r); }); run(() => E.updateAccess(map), 'اتحفظت الشاشات لكل دور'); };
ACTS['acc-reset'] = () => run(() => E.updateAccess({}), 'رجعت الشاشات للافتراضي');

PAGES.settings = () => {
  const st = S().settings, co = st.company;
  page('الإعدادات', `<div class="card"><div class="hd"><h3>بيانات الشركة (بتظهر على الفاتورة)</h3></div><div class="bd"><div class="fgrid">
      <label class="fld"><span>الاسم</span><input class="f" id="st-n" value="${esc(co.name)}"></label><label class="fld"><span>العنوان</span><input class="f" id="st-a" value="${esc(co.address)}"></label>
      <label class="fld"><span>التليفون</span><input class="f" id="st-p" value="${esc(co.phone)}" dir="ltr"></label><label class="fld"><span>رقم التسجيل الضريبي</span><input class="f" id="st-t" value="${esc(co.taxId)}" dir="ltr"></label></div></div></div>
    <div class="card"><div class="hd"><h3>التشغيل</h3></div><div class="bd"><div class="fgrid">
      <label class="fld"><span>حد التنبيه للصرف (كجم لكل صنف في التشغيلة)</span><input class="f" id="st-l" type="number" min="1" step="1" value="${st.issueLimitKg}"></label></div></div></div>
    <div class="bar"><button class="btn p lg" data-act="st-save">حفظ الإعدادات</button></div>
    <div class="card"><div class="hd"><h3>بدء التشغيل الفعلي</h3></div><div class="bd" style="display:flex;flex-direction:column;gap:10px">
      <div class="note bad">بعد ما تخلصوا تجربة: الزرار ده بيمسح <b>كل الحركات</b> ويرجّع الحسابات صفر.<br><b>بيتمسح:</b> القيود، المشتريات، الفواتير والمرتجعات، طلبات واتساب، التشغيلات والجزارة، المخزون، الخزنة والمصروفات، أرصدة البداية، الأصول الثابتة وإهلاكها، العاملين وسلفهم وعهدهم، التنبيهات، سجل الحركات، والعملاء والموردين التجريبيين. وأرقام الفواتير بتبدأ من ١.<br><b>بيفضل:</b> الأصناف والأسعار والوصفات، العملاء والموردين الحقيقيين، المستخدمين وصلاحياتهم، التلاجات والمخازن، دليل الحسابات والبنوك اللي ضفتها، والإعدادات.<br>والسيرفر بيحتفظ بنسخة من اللي قبل التصفير.</div>
      <div><button class="btn dan" data-act="st-golive">تصفير الحسابات وبدء التشغيل</button></div></div></div>
    <div class="card"><div class="hd"><h3>البيانات</h3></div><div class="bd bar"><button class="btn p" data-act="st-xlsx-all">${ic('download')} نزّل كل حاجة Excel</button><button class="btn" data-act="st-export">تنزيل نسخة احتياطية (JSON)</button>${U.LIVE ? '<span class="crumb">السيرفر كمان بيحفظ نسخة كاملة كل يوم تلقائي.</span>' : '<button class="btn dan" data-act="st-reset">إعادة البيانات التجريبية من الأول</button>'}</div></div>`);
};
const logo = n => `<img class="plogo" src="logos/${n}.svg" alt="" width="28" height="28">`; // the brand's own logo file, never a drawn icon and never recoloured
/* ========== CHANNELS: link the WhatsApp number and its bot from here (owner only; the token goes to the server and never comes back) ========== */
let WA_DEMO = { linked: false };
async function waApi(op, a) { // the training copy has no server: it plays the same steps on made-up data
  if (U.LIVE) return (await U.api(op, a || {})).result;
  if (op === 'waCheck' || op === 'waLink') {
    if (!/^\d{8,25}$/.test(a.phoneId)) throw new Error('رقم التعريف لازم يكون أرقام بس');
    if (!/^\d{8,25}$/.test(a.wabaId)) throw new Error('رقم حساب واتساب لازم يكون أرقام بس');
    if (op === 'waLink') WA_DEMO = { linked: true, state: 'ok', name: 'Boom Meat', number: '+20 10 0000 0000', quality: 'GREEN', botOn: true, lastIn: Date.now() - 300000, usage: { n: 1830, cost: 0, currency: 'USD' } };
    return { name: 'Boom Meat', number: '+20 10 0000 0000', quality: 'GREEN', needPin: false, elsewhere: false };
  }
  if (op === 'waBot') WA_DEMO.botOn = a.on;
  if (op === 'waUnlink') WA_DEMO = { linked: false };
  return { ...WA_DEMO };
}
const WA_STATE = { ok: ['ok', 'متوصل', ''], relink: ['bad', 'محتاج إعادة ربط', 'المفتاح وقف أو صلاحيته اتشالت، والبوت مش بيرد. دوس «اربطه تاني» وحط مفتاح جديد.'], hook: ['bad', 'الرسايل مش واصلة للبوت', 'الرقم متوجه لمكان تاني. دوس «اربطه تاني» عشان يرجع لهنا.'],
  number: ['warn', 'الرقم مش مفعّل', 'ميتا موقفة الرقم أو لسه مفعّلتوش. دوس «اربطه تاني»، ولو فضل كده راجعه من WhatsApp Manager.'], unknown: ['warn', 'مش قادرين نتأكد دلوقتي', 'ميتا مردتش علينا. الربط محفوظ زي ما هو، حدّث بعد شوية.'] };
const WA_Q = { GREEN: 'عالية', YELLOW: 'متوسطة', RED: 'ضعيفة' };
const waAgo = ms => {
  const m = Math.max(0, Math.floor((Date.now() - ms) / 60000)), [n, one, two, few, en] = m < 60 ? [m, 'دقيقة', 'دقيقتين', 'دقايق', 'min'] : m < 1440 ? [Math.floor(m / 60), 'ساعة', 'ساعتين', 'ساعات', 'h'] : [Math.floor(m / 1440), 'يوم', 'يومين', 'أيام', 'd'];
  if (document.documentElement.lang === 'en') return m ? `${n} ${en} ago` : 'just now';
  return !m ? 'دلوقتي' : n === 1 ? 'من ' + one : n === 2 ? 'من ' + two : `من ${n} ${n <= 10 ? few : one}`;
};
PAGES.channels = () => {
  page('الربط', `<div class="card ch"><div class="hd"><span class="ch-ic">${logo('meta')}</span><h3>ميتا بيزنس</h3></div><div class="bd">
      <p class="ch-lead">سجّل دخول مرة واحدة واختار البيزنس، وواتساب وماسنجر وإنستجرام يتربطوا مع بعض. كل الرسايل تظهر في «المحادثات».</p>
      <div class="bar"><button class="btn lg ch-fb" id="meta-main" data-act="meta-go">${logo('meta')} سجّل دخول بفيسبوك</button><button class="btn" data-act="ch-refresh">حدّث الحالة</button><button class="btn ch-quiet" data-act="meta-link">طرق تانية للربط</button></div>
      <section class="ch-sec"><div class="ch-sh"><span class="ch-ic">${logo('whatsapp')}</span><h4>واتساب</h4><span class="tools" id="wa-st"></span></div><div id="wa-box" aria-live="polite"><p class="crumb">جاري التحميل…</p></div></section>
      <section class="ch-sec"><div class="ch-sh"><span class="ch-ic">${logo('messenger')}</span><h4>ماسنجر</h4><span class="tools" id="ms-st"></span></div><div id="ms-box" aria-live="polite"><p class="crumb">جاري التحميل…</p></div></section>
      <section class="ch-sec"><div class="ch-sh"><span class="ch-ic">${logo('instagram')}</span><h4>إنستجرام</h4><span class="tools" id="ig-st"></span></div><div id="ig-box" aria-live="polite"><p class="crumb">جاري التحميل…</p></div></section>
    </div></div>
    <div class="card ch"><div class="hd"><span class="ch-ic">${logo('gemini')}</span><h3>الذكاء الاصطناعي</h3><span class="tools" id="ai-st"></span></div><div class="bd" id="ai-box" aria-live="polite"><p class="crumb">جاري التحميل…</p></div></div>
    <div class="card ch"><div class="hd"><span class="ch-ic">${logo('telegram')}</span><h3>تنبيهات تليجرام</h3></div><div class="bd" style="display:flex;flex-direction:column;gap:12px">
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="st-tg" ${S().settings.telegram ? 'checked' : ''}> ابعت التنبيهات على تليجرام</label>
      <div class="fgrid"><label class="fld"><span>توكن البوت (من BotFather)</span><input class="f" id="st-tk" value="${U.LIVE ? '' : esc(S().settings.tgToken)}" placeholder="${U.LIVE ? 'متخزن على السيرفر، اكتب توكن جديد لو عايز تغيّره' : ''}" dir="ltr" autocomplete="off"></label><label class="fld"><span>رقم الشات أو الجروب (chat id)</span><input class="f" id="st-ch" value="${esc(S().settings.tgChat)}" dir="ltr"></label></div>
      ${U.LIVE ? `<div class="note ${S().settings.tgChat ? 'ok' : 'info'}">${S().settings.tgChat ? '✓ تليجرام متوصل بحساب المالك.' : 'تليجرام لسه مش متوصل.'} دوس "اربط تليجرام" وافتح البوت من الموبايل اللي عليه تليجرام بتاعك، وبعدين دوس Start.</div><div class="bar"><button class="btn p" data-act="tg-link">${S().settings.tgChat ? 'اربط حساب تاني' : 'اربط تليجرام'}</button></div>` : ''}
      ${U.LIVE ? `<div class="tgv"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b>متابعين تليجرام</b><div class="crumb">بيوصلهم نفس التنبيهات ويسألوا البوت، بس مبيوافقوش على حاجة.</div></div><button class="btn" data-act="tgv-add">${ic('plus')} ضيف متابع</button></div><div id="tgv-box" class="crumb" style="margin-top:8px">جاري التحميل…</div></div>` : ''}
      <div class="bar"><button class="btn" data-act="tg-test">${ic('send')} إرسال رسالة تجربة</button><span class="crumb">بيتبعت: تجاوز حد الصرف، طلبات التصحيح، الأصناف اللي قربت تخلص، والصلاحيات.</span></div>
      <div class="note">${U.LIVE ? 'التوكن بيتحفظ على السيرفر بس، ومحدش يقدر يشوفه من الشاشات.' : 'في نسخة التدريب التوكن بيتحفظ على الجهاز ده بس.'}</div>
      <div class="bar"><button class="btn p" data-act="tg-save">احفظ إعدادات تليجرام</button></div></div></div>`);
  setTimeout(() => { loadWa(); loadAi(); loadSoc(); metaReturn(); if (U.LIVE) loadViewers(); });
};
async function loadWa() {
  if (!document.getElementById('wa-box')) return;
  let w, err = ''; try { w = await waApi('waStatus'); } catch (e) { err = U.safeMsg(e.message); }
  const box = document.getElementById('wa-box'), st = document.getElementById('wa-st'); if (!box) return;
  if (err) { box.innerHTML = `<div class="note bad">${esc(err)}</div><div class="bar" style="margin-top:12px"><button class="btn" data-act="wa-refresh">جرّب تاني</button></div>`; return; }
  if (!w.linked) {
    st.innerHTML = '<span class="chip">مش متوصل</span>';
    box.innerHTML = '<p class="crumb">الرقم لسه مش مربوط. بعد الربط البوت يرد على العملاء ويسجّل طلباتهم في «طلبات واتساب».</p>';
    return;
  }
  const [tone, label, tip] = WA_STATE[w.state] || WA_STATE.unknown;
  st.innerHTML = `<span class="chip ch-${tone}"><i aria-hidden="true"></i>${label}</span>`;
  box.innerHTML = `${tip ? `<div class="note ${tone}" style="margin-bottom:14px">${tip}</div>` : ''}
    <dl class="ch-dl"><div><dt>اسم الرقم</dt><dd>${esc(w.name || '—')}</dd></div><div><dt>الرقم</dt><dd dir="ltr">${esc(w.number || '—')}</dd></div>
      <div><dt>جودة الرقم</dt><dd>${WA_Q[w.quality] || 'لسه متحددتش'}</dd></div><div><dt>آخر رسالة من عميل</dt><dd>${w.lastIn ? waAgo(w.lastIn) : 'لسه مفيش'}</dd></div>
      ${w.usage ? `<div><dt>رسايل الشهر ده</dt><dd>${Number(w.usage.n).toLocaleString('en-US')}</dd></div><div><dt>تكلفة ميتا الشهر ده</dt><dd dir="ltr">${Number(w.usage.cost).toFixed(2)} ${esc(w.usage.currency || '')}</dd></div>` : ''}</dl>
    <p class="crumb ch-lead">الرد خلال ٢٤ ساعة من رسالة العميل مجاني عند ميتا.</p>
    <label class="ch-bot"><span><b>البوت بيرد على العملاء</b><small>${w.botOn ? 'شغال' : 'متوقف: الرسايل بتوصل ومحدش بيرد عليها'}</small></span><input type="checkbox" role="switch" class="ch-sw" id="wa-bot" ${w.botOn ? 'checked' : ''}></label>
    <div class="bar">${w.state === 'ok' ? `<a class="btn p" href="https://wa.me/${esc(String(w.number || '').replace(/\D/g, ''))}" target="_blank" rel="noopener">${ic('send')} جرّب البوت</a>` : '<button class="btn p" data-act="meta-go">اربطه تاني</button>'}
      ${outLink('https://business.facebook.com/billing_hub/', 'فواتير ميتا')}<button class="btn dan ch-end" data-act="wa-unlink">افصل الرقم</button></div>`;
  metaMain();
  document.getElementById('wa-bot').onchange = async e => {
    const el = e.target, on = el.checked; el.disabled = true;
    try { await waApi('waBot', { on }); toast(on ? 'البوت اشتغل ✓' : 'البوت وقف', 'ok'); } catch (x) { toast(U.safeMsg(x.message), 'bad'); }
    loadWa();
  };
}
ACTS['wa-refresh'] = () => loadWa();
ACTS['ch-refresh'] = () => { loadWa(); loadSoc(); };
const metaMain = () => { const b = document.getElementById('meta-main'); if (b) { b.className = 'btn ch-fb'; b.innerHTML = logo('meta') + ' غيّر الربط'; } };
ACTS['meta-go'] = async () => { try { await metaSignIn(); } catch (e) { toast(U.safeMsg(e.message), 'bad'); } }; // straight to Facebook, like any "continue with" button // once something is linked the big call to action steps back
/* ---------- one Meta key: the server finds the number, the Page and Instagram; the owner picks and links them together ---------- */
async function metaApi(op, a) { // the training copy plays the same steps on made-up data
  if (U.LIVE) return (await U.api(op, a || {})).result;
  if (op === 'metaLoginUrl') return { ready: true, url: '' };
  if (op === 'metaSetup') return { ready: true };
  if (!a.pending && op !== 'metaLogin' && !/^[A-Za-z0-9_-]{40,1000}$/.test(a.token)) throw new Error('المفتاح ناقص أو فيه مسافات، انسخه كامل من ميتا');
  if (op === 'metaFind' || op === 'metaLogin') return { can: { wa: true, ms: true, ig: true }, numbers: [{ phoneId: '111111111111', wabaId: '222222222222', number: '+20 10 0000 0000', name: 'Boom Meat', needPin: false }], pages: [{ pageId: '555555555555', name: 'Boom Meat', ig: 'boom.meat' }] };
  const out = {};
  if (a.phoneId) { const r = await waApi('waLink', a); out.wa = { ok: true, name: r.name, number: r.number }; }
  if (a.pageId) { await socApi('socLink', a.pending ? { ...a, token: 'x'.repeat(50) } : a); out.page = { ok: true, name: 'Boom Meat', ig: 'boom.meat' }; }
  return out;
}
const META_PERMS = ['whatsapp_business_management', 'whatsapp_business_messaging', 'pages_messaging', 'pages_manage_metadata', 'pages_read_engagement', 'instagram_basic', 'instagram_manage_messages'];
// one window after a sign-in or a pasted key: what was found, the owner picks, both are linked
function metaFound(f, base) {
  if (!f.numbers.length && !f.pages.length) { toast('مفيش رقم واتساب ولا صفحة ظاهرين. اتأكد إنهم متاحين للحساب اللي ربطت بيه', 'bad'); return; }
  const pick = (id, label, rows, text, none) => `<label class="fld"><span>${label}</span><select class="f" id="${id}">${rows.map((r, k) => `<option value="${k}">${esc(text(r))}</option>`).join('')}<option value="">${none}</option></select></label>`;
  modal('ده اللي لقيناه', `${f.numbers.length ? pick('mt-n', 'رقم الواتساب', f.numbers, n => [n.name, n.number].filter(Boolean).join(' '), 'من غير واتساب') : `<div class="note">${f.can.wa ? 'مفيش رقم واتساب ظاهر. اتأكد إن حساب الواتساب متاح للحساب اللي ربطت بيه.' : 'الربط ده مافيهوش صلاحيات واتساب.'}</div>`}
    ${f.numbers.some(n => n.needPin) ? '<label class="fld"><span>الرقم السري للتحقق بخطوتين (٦ أرقام)</span><input class="f" id="mt-pin" dir="ltr" inputmode="numeric" maxlength="6" autocomplete="off"></label><div class="crumb">الرقم لسه مش مفعّل. لو عليه رقم سري قبل كده اكتبه، ولو مفيش اختار رقم جديد واحتفظ بيه.</div>' : ''}
    ${f.pages.length ? pick('mt-p', 'صفحة الفيسبوك وإنستجرام', f.pages, p => p.ig ? `${p.name} + @${p.ig}` : p.name, 'من غير صفحة') : `<div class="note">${f.can.ms ? 'مفيش صفحة فيسبوك ظاهرة. اتأكد إن الصفحة متاحة للحساب اللي ربطت بيه.' : 'الربط ده مافيهوش صلاحية رسايل الصفحة.'}</div>`}
    ${f.pages.length && !f.can.ig ? '<div class="note">الربط ده مافيهوش صلاحية رسايل إنستجرام، فرسايل إنستجرام مش هتظهر.</div>' : ''}
    <div class="crumb">بعد الربط، البوت يرد على الواتساب. ماسنجر وإنستجرام رسايلهم تظهر في «المحادثات»، والبوت متوقف عليهم لحد ما تشغّله.</div>`, { saveText: 'اربطهم', save: async () => {
    const n = f.numbers[val('mt-n')], p = f.pages[val('mt-p')]; if (!n && !p) throw new Error('اختار رقم الواتساب أو الصفحة');
    const r = await metaApi('metaLink', { ...base, ...(n ? { phoneId: n.phoneId, wabaId: n.wabaId, pin: val('mt-pin').trim() } : {}), ...(p ? { pageId: p.pageId } : {}) });
    const bad = [r.wa && !r.wa.ok ? r.wa.error : '', r.page && !r.page.ok ? r.page.error : ''].filter(Boolean);
    if (r.wa && r.wa.ok) toast('الواتساب اتوصل ✓', 'ok');
    if (r.page && r.page.ok) toast(r.page.ig ? 'ماسنجر وإنستجرام اتوصلوا ✓' : 'ماسنجر اتوصل ✓', 'ok');
    if (bad.length) { loadWa(); loadSoc(); throw new Error(bad.join(' · ')); }
  } });
}
async function metaReturn() { // back from Facebook: the one-time code goes to the server, which answers with what the account can reach
  let r = null; try { r = JSON.parse(sessionStorage.getItem('meta_ret') || 'null'); sessionStorage.removeItem('meta_ret'); } catch (_e) { r = null; }
  if (!r) return;
  if (!r.code) { toast('تسجيل الدخول بفيسبوك اتلغى', 'bad'); return; }
  try { metaFound(await metaApi('metaLogin', { code: r.code, state: r.state }), { pending: true }); } catch (e) { toast(U.safeMsg(e.message), 'bad'); }
}
async function metaSignIn() {
  const r = await metaApi('metaLoginUrl', { redirect: location.origin + location.pathname.replace(/index\.html$/, '') });
  if (!r.ready) { metaSetup(); return false; }
  if (!r.url) { metaFound(await metaApi('metaLogin', {}), { pending: true }); return false; } // the training copy has no Facebook to go to
  location.href = r.url; return false;
}
const metaSetup = () => modal('إعداد تسجيل الدخول بفيسبوك', `<div class="note info">مرة واحدة بس. البيانات دي من صفحة تطبيقك في ميتا، وبعدها الربط يبقى بزرار تسجيل الدخول.</div>
    <label class="fld"><span>رقم التطبيق (App ID)</span><input class="f" id="ms-a" dir="ltr" inputmode="numeric" autocomplete="off"></label>
    <label class="fld"><span>سر التطبيق (App secret)</span><input class="f" id="ms-s" type="password" dir="ltr" autocomplete="new-password" spellcheck="false"></label>
    <label class="fld"><span>رقم إعداد تسجيل الدخول (Configuration ID)</span><input class="f" id="ms-c" dir="ltr" inputmode="numeric" autocomplete="off"></label>
    <div class="crumb">سر التطبيق بيتحفظ على السيرفر بس، ومش بيظهر تاني في أي شاشة.</div>`, { saveText: 'احفظ وكمّل', save: async () => {
  const d = { appId: val('ms-a').trim(), secret: val('ms-s').trim(), configId: val('ms-c').trim() };
  if (!d.appId || !d.secret || !d.configId) throw new Error('املا الخانات التلاتة');
  await metaApi('metaSetup', d); return metaSignIn();
} });
ACTS['meta-link'] = () => modal('اربط بيزنس ميتا', `<p class="ch-lead">سجّل دخول بحساب فيسبوك اللي عليه البيزنس، واختار رقم الواتساب والصفحة. السيستم يربطهم لوحده، من غير أكواد.</p>
    <details class="ch-more"><summary>أربط بمفتاح بدل تسجيل الدخول</summary><ol class="ch-steps">
    <li><b>اعمل مفتاح واحد من ميتا</b><p>في إعدادات البيزنس افتح «مستخدمو النظام»، وادّي المستخدم حساب الواتساب والصفحة وحساب إنستجرام. بعدها دوس <span dir="ltr">Generate token</span> واختار الصلاحيات دي:</p><p class="ch-perm" dir="ltr">${META_PERMS.join('<br>')}</p></li>
    <li><b>الصق المفتاح</b><p>السيستم هيدوّر بيه على الرقم والصفحة وحساب إنستجرام، وإنت تختار.</p>
      <label class="fld"><span>المفتاح (Access token)</span><input class="f" id="mt-t" type="password" dir="ltr" autocomplete="new-password" spellcheck="false"></label></li></ol><div class="bar"><button type="button" class="btn" data-act="meta-key">دوّر بالمفتاح</button></div><div class="crumb">المفتاح بيتحفظ على السيرفر بس، ومش بيظهر تاني في أي شاشة.</div></details>
    <details class="ch-more"><summary>أول مرة تربط ماسنجر وإنستجرام؟</summary><p>مرة واحدة بس. في صفحة تطبيقك في ميتا، افتح إعدادات <span dir="ltr">Webhooks</span> بتاعة ماسنجر وإنستجرام، والصق العنوان والكود، واشترك في <span dir="ltr">messages</span>.</p>
      <div class="bar"><button type="button" class="btn" data-act="soc-hook">جهّز العنوان والكود</button></div><div id="soc-hook" aria-live="polite"></div></details>
    <details class="ch-more"><summary>السيستم مش لاقي الرقم أو الصفحة؟</summary><p>اكتب البيانات بإيدك من صفحة تطبيقك في ميتا.</p><div class="bar"><button type="button" class="btn" data-act="wa-link">بيانات واتساب</button><button type="button" class="btn" data-act="soc-link">بيانات الصفحة</button></div></details>`, { saveText: 'سجّل دخول بفيسبوك', save: metaSignIn });
ACTS['meta-key'] = async () => {
  const token = val('mt-t').trim(); if (!token) { toast('الصق المفتاح الأول', 'bad'); return; }
  try { metaFound(await metaApi('metaFind', { token }), { token }); } catch (e) { toast(U.safeMsg(e.message), 'bad'); }
};
ACTS['wa-link'] = () => modal('اربط واتساب', `<div class="note info">البيانات دي من صفحة تطبيقك في ميتا: WhatsApp ثم API Setup. المفتاح يكون دايم (System User) عشان ميقفش بعد يوم.</div>
    <label class="fld"><span>رقم التعريف (Phone number ID)</span><input class="f" id="wa-p" dir="ltr" inputmode="numeric" autocomplete="off"></label>
    <label class="fld"><span>رقم حساب واتساب (WhatsApp Business Account ID)</span><input class="f" id="wa-w" dir="ltr" inputmode="numeric" autocomplete="off"></label>
    <label class="fld"><span>المفتاح (Access token)</span><input class="f" id="wa-t" type="password" dir="ltr" autocomplete="new-password" spellcheck="false"></label>
    <div class="crumb">المفتاح بيتحفظ على السيرفر بس، ومش بيظهر تاني في أي شاشة.</div>`, { saveText: 'اتأكد من الرقم', save: async () => {
  const d = { phoneId: val('wa-p').trim(), wabaId: val('wa-w').trim(), token: val('wa-t').trim() };
  if (!d.phoneId || !d.wabaId || !d.token) throw new Error('املا الخانات التلاتة');
  const n = await waApi('waCheck', d);
  modal('ده الرقم الصح؟', `<dl class="ch-dl"><div><dt>اسم الرقم</dt><dd>${esc(n.name || '—')}</dd></div><div><dt>الرقم</dt><dd dir="ltr">${esc(n.number || '—')}</dd></div></dl>
    ${n.elsewhere ? '<div class="note bad">الرقم ده متوصل بنظام تاني دلوقتي. لو كملت، رسايله هتيجي هنا بس.</div>' : ''}
    ${n.needPin ? '<label class="fld"><span>الرقم السري للتحقق بخطوتين (٦ أرقام)</span><input class="f" id="wa-pin" dir="ltr" inputmode="numeric" maxlength="6" autocomplete="off"></label><div class="crumb">الرقم لسه مش مفعّل. لو عليه رقم سري قبل كده اكتبه، ولو مفيش اختار رقم جديد واحتفظ بيه.</div>' : ''}
    <div class="crumb">بعد الربط، أي رسالة على الرقم ده هيرد عليها البوت.</div>`, { saveText: 'أيوه، اربطه', save: async () => { await waApi('waLink', { ...d, pin: val('wa-pin').trim() }); toast('الواتساب اتوصل ✓', 'ok'); } });
  return false; // the second window took this one's place
} });
ACTS['wa-unlink'] = () => modal('افصل الرقم', '<div class="note bad">البوت هيبطل يرد، ورسايل الطلبات مش هتتبعت للعملاء. الطلبات المسجلة بتفضل زي ما هي.</div>', { saveText: 'افصله', save: async () => { await waApi('waUnlink'); toast('الرقم اتفصل', 'ok'); } });
/* ---------- the client's own AI key: Google account, payment, key. The key goes to the server and never comes back ---------- */
let AI_DEMO = { linked: false };
async function aiApi(op, a) { // the training copy plays the same steps on made-up data
  if (U.LIVE) return (await U.api(op, a || {})).result;
  if (op === 'aiSave') { if (!/^[A-Za-z0-9_.-]{30,300}$/.test(a.key)) throw new Error('المفتاح ناقص أو فيه مسافات، انسخه كامل من جوجل'); AI_DEMO = { linked: true, state: 'ok', tail: a.key.slice(-4), n: 1240, usd: 1.21, est: 1.44, last: Date.now() - 180000 }; }
  if (op === 'aiRemove') AI_DEMO = { linked: false };
  return { ...AI_DEMO };
}
const AI_URL = { signin: 'https://aistudio.google.com/api-keys', pay: 'https://aistudio.google.com/projects', keys: 'https://aistudio.google.com/api-keys', bill: 'https://aistudio.google.com/billing' };
const AI_STATE = { ok: ['ok', 'شغال', ''], credit: ['bad', 'الرصيد خلص', 'البوت بيرد بالقوايم والأزرار بس. اشحن الرصيد في جوجل، وبعدها دوس «جرّب المفتاح».'], key: ['bad', 'المفتاح وقف', 'المفتاح اتلغى أو اتغير في جوجل. اعمل مفتاح جديد، ودوس «غيّر المفتاح».'],
  denied: ['bad', 'المفتاح مالوش صلاحية', 'المفتاح ده مش مسموحله يستخدم Gemini. اعمل مفتاح جديد من Google AI Studio، ودوس «غيّر المفتاح».'], free: ['warn', 'على الحد المجاني', 'الدفع لسه مش متفعّل في جوجل، فبعض الرسايل بتترفض. فعّل الدفع، وبعدها دوس «جرّب المفتاح».'],
  cap: ['warn', 'وصل لحد اليوم', 'البوت رد على ٣٠٠٠ رسالة النهارده، ووقفنا الاستهلاك عشان الرصيد. هيرجع لوحده بكرة.'] };
const outLink = (url, text, cls = '') => `<a class="btn ${cls}" href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;
async function loadAi() {
  if (!document.getElementById('ai-box')) return;
  let w, err = ''; try { w = await aiApi('aiStatus'); } catch (e) { err = U.safeMsg(e.message); }
  const box = document.getElementById('ai-box'), st = document.getElementById('ai-st'); if (!box) return;
  if (err) { st.innerHTML = ''; box.innerHTML = `<div class="note bad">${esc(err)}</div><div class="bar" style="margin-top:12px"><button class="btn" data-act="ai-refresh">جرّب تاني</button></div>`; return; }
  if (!w.linked) {
    st.innerHTML = '<span class="chip">مفتاح تجريبي</span>';
    box.innerHTML = `<p class="ch-lead">ده اللي بيخلّي البوت يفهم كلام العملاء. البوت شغال دلوقتي على مفتاح تجريبي محدود، فضيف مفتاح باسمك قبل ما تعلن الرقم.</p><div class="bar"><button class="btn p lg" data-act="ai-link">${ic('sparkle')} ابدأ الإعداد</button></div>`;
    return;
  }
  const [tone, label, tip] = AI_STATE[w.state] || AI_STATE.ok;
  st.innerHTML = `<span class="chip ch-${tone}"><i aria-hidden="true"></i>${label}</span>`;
  box.innerHTML = `${tip ? `<div class="note ${tone}" style="margin-bottom:14px">${tip}</div>` : ''}
    <dl class="ch-dl"><div><dt>ردود الشهر ده</dt><dd>${Number(w.n).toLocaleString('en-US')}</dd></div><div><dt>تكلفة الشهر لحد دلوقتي</dt><dd dir="ltr">$${Number(w.usd).toFixed(2)}</dd></div><div><dt>المتوقع لآخر الشهر</dt><dd dir="ltr">$${Number(w.est || 0).toFixed(2)}</dd></div>
      <div><dt>آخر رد</dt><dd>${w.last ? waAgo(w.last) : 'لسه مفيش'}</dd></div><div><dt>المفتاح</dt><dd dir="ltr">•••• ${esc(w.tail)}</dd></div></dl>
    <p class="crumb ch-lead">الأرقام دي تقدير من عدد الردود. الفاتورة الفعلية والرصيد الباقي عند جوجل. شغّل هناك الشحن التلقائي (Auto-reload) عشان البوت ما يقفش فجأة.</p>
    <div class="bar">${w.state === 'free' ? outLink(AI_URL.pay, 'فعّل الدفع', 'p') : outLink(AI_URL.bill, 'اشحن الرصيد', 'p')}<button class="btn" data-act="ai-test">جرّب المفتاح</button><button class="btn" data-act="ai-link">غيّر المفتاح</button><button class="btn dan" data-act="ai-remove">شيل المفتاح</button></div>`;
}
ACTS['ai-refresh'] = () => loadAi();
ACTS['ai-link'] = () => modal('إعداد الذكاء الاصطناعي', `<ol class="ch-steps">
    <li><b>سجّل دخول بجوجل</b><p>ادخل بحساب جوجل بتاع الشركة.</p><div class="bar">${outLink(AI_URL.signin, 'سجّل دخول بجوجل')}</div></li>
    <li><b>فعّل الدفع</b><p>ادخل بالحساب، ودوس <span dir="ltr">Set up billing</span>، واشحن رصيد. أقل شحنة غالبًا ٥ دولار. بيانات الكارت بتتكتب عند جوجل بس.</p><div class="bar">${outLink(AI_URL.pay, 'افتح صفحة الدفع')}</div></li>
    <li><b>اعمل المفتاح والصقه هنا</b><p>دوس <span dir="ltr">Create API key</span>، واختار نفس المشروع اللي فعّلت عليه الدفع، وانسخ المفتاح.</p><div class="bar">${outLink(AI_URL.keys, 'افتح صفحة المفاتيح')}</div>
      <label class="fld"><span>المفتاح (API key)</span><input class="f" id="ai-k" type="password" dir="ltr" autocomplete="new-password" spellcheck="false"></label></li></ol>
    <div class="crumb">المفتاح بيتحفظ على السيرفر بس، ومش بيظهر تاني في أي شاشة.</div>`, { saveText: 'جرّب المفتاح واحفظه', save: async () => {
  const key = val('ai-k').trim(); if (!key) throw new Error('الصق المفتاح الأول');
  await aiApi('aiSave', { key }); toast('المفتاح شغال واتحفظ ✓', 'ok');
} });
ACTS['ai-test'] = async () => { try { await aiApi('aiTest'); toast('المفتاح شغال ✓', 'ok'); } catch (e) { toast(U.safeMsg(e.message), 'bad'); } loadAi(); };
ACTS['ai-remove'] = () => modal('شيل المفتاح', '<div class="note bad">البوت هيرجع للمفتاح التجريبي المحدود. المفتاح نفسه بيفضل عندك في جوجل، ولو مش محتاجه امسحه من هناك.</div>', { saveText: 'شيله', save: async () => { await aiApi('aiRemove'); toast('المفتاح اتشال', 'ok'); } });
/* ---------- Messenger and Instagram: one Facebook Page links both. The Page key goes to the server and never comes back ---------- */
let SOC_DEMO = { linked: false };
async function socApi(op, a) { // the training copy plays the same steps on made-up data
  if (U.LIVE) return (await U.api(op, a || {})).result;
  if (op === 'socHook') return { url: 'https://bot.example/webhook/boom', code: '4f9a1c07d2e84b63a5f0c1d2e3b4a596', minutes: 15 };
  if (op === 'socLink') { if (!/^\d{5,25}$/.test(a.pageId)) throw new Error('رقم تعريف الصفحة لازم يكون أرقام بس'); if (!/^[A-Za-z0-9_-]{40,1000}$/.test(a.token)) throw new Error('المفتاح ناقص أو فيه مسافات، انسخه كامل من ميتا'); SOC_DEMO = { linked: true, state: 'ok', name: 'Boom Meat', ms: { botOn: false, lastIn: Date.now() - 420000 }, ig: { has: true, user: 'boom.meat', botOn: false, lastIn: 0 } }; }
  if (op === 'socBot') SOC_DEMO[a.channel].botOn = a.on;
  if (op === 'socUnlink') SOC_DEMO = { linked: false };
  return JSON.parse(JSON.stringify(SOC_DEMO));
}
const SOC_STATE = { ok: ['ok', 'متوصل', ''], relink: ['bad', 'محتاج ربط تاني', 'المفتاح انتهى أو اتلغى، أو الصلاحية اتشالت. دوس «اربط الصفحة تاني».'], hook: ['bad', 'الصفحة مش مشتركة', 'الصفحة اتفصلت عن التطبيق في ميتا. دوس «اربط الصفحة تاني».'], unknown: ['warn', 'مش قادر أتأكد', 'مفيش اتصال بميتا دلوقتي، جرّب تاني بعد شوية.'] };
async function loadSoc() {
  if (!document.getElementById('ms-box')) return;
  let w, err = ''; try { w = await socApi('socStatus'); } catch (e) { err = U.safeMsg(e.message); }
  const ms = document.getElementById('ms-box'), ig = document.getElementById('ig-box'), mst = document.getElementById('ms-st'), ist = document.getElementById('ig-st'); if (!ms) return;
  if (err) { mst.innerHTML = ist.innerHTML = ''; ms.innerHTML = `<div class="note bad">${esc(err)}</div><div class="bar" style="margin-top:12px"><button class="btn" data-act="soc-refresh">جرّب تاني</button></div>`; ig.innerHTML = '<p class="crumb">مستني حالة الصفحة.</p>'; return; }
  if (!w.linked) {
    mst.innerHTML = ist.innerHTML = '<span class="chip">مش متوصل</span>';
    ms.innerHTML = '<p class="crumb">صفحة الفيسبوك لسه مش مربوطة.</p>';
    ig.innerHTML = '<p class="crumb">بيتربط لوحده مع صفحة الفيسبوك المتصل بيها.</p>';
    return;
  }
  const [tone, label, tip] = SOC_STATE[w.state] || SOC_STATE.unknown, chip = `<span class="chip ch-${tone}"><i aria-hidden="true"></i>${label}</span>`;
  const sw = (id, on) => `<label class="ch-bot"><span><b>البوت بيرد على العملاء</b><small>${on ? 'شغال' : 'متوقف: الرسايل بتظهر في «المحادثات» والفريق يرد منها'}</small></span><input type="checkbox" role="switch" class="ch-sw" id="${id}" ${on ? 'checked' : ''}></label>`;
  mst.innerHTML = chip;
  ms.innerHTML = `${tip ? `<div class="note ${tone}" style="margin-bottom:14px">${tip}</div>` : ''}
    <dl class="ch-dl"><div><dt>الصفحة</dt><dd>${esc(w.name || '—')}</dd></div><div><dt>آخر رسالة من عميل</dt><dd>${w.ms.lastIn ? waAgo(w.ms.lastIn) : 'لسه مفيش'}</dd></div></dl>${sw('ms-bot', w.ms.botOn)}
    <div class="bar">${w.state === 'ok' ? '' : '<button class="btn p" data-act="meta-go">اربط الصفحة تاني</button>'}<button class="btn dan ch-end" data-act="soc-unlink">افصل الصفحة</button></div>`;
  metaMain();
  if (w.ig.has) {
    ist.innerHTML = chip;
    ig.innerHTML = `<dl class="ch-dl"><div><dt>الحساب</dt><dd dir="ltr">@${esc(w.ig.user || '—')}</dd></div><div><dt>آخر رسالة من عميل</dt><dd>${w.ig.lastIn ? waAgo(w.ig.lastIn) : 'لسه مفيش'}</dd></div></dl>${sw('ig-bot', w.ig.botOn)}${w.ig.lastIn ? '' : '<p class="crumb ch-lead">لازم «السماح بالوصول للرسايل» يكون شغال في إعدادات إنستجرام، من الرسايل ثم أدوات متصلة.</p>'}`;
  } else {
    ist.innerHTML = '<span class="chip">مش متوصل</span>';
    ig.innerHTML = `<div class="note">الصفحة مش متصل بيها حساب إنستجرام. وصّل الحساب من إعدادات الصفحة في فيسبوك، وبعدها دوس «حدّث الحالة».</div><div class="bar" style="margin-top:12px"><button class="btn" data-act="soc-refresh">حدّث الحالة</button></div>`;
  }
  for (const channel of ['ms', 'ig']) { const el = document.getElementById(channel + '-bot'); if (el) el.onchange = async e => {
    const on = e.target.checked; e.target.disabled = true;
    try { await socApi('socBot', { channel, on }); toast(on ? 'البوت اشتغل ✓' : 'البوت وقف', 'ok'); } catch (x) { toast(U.safeMsg(x.message), 'bad'); }
    loadSoc();
  }; }
}
ACTS['soc-refresh'] = () => loadSoc();
ACTS['soc-link'] = () => modal('اربط صفحة الفيسبوك', `<ol class="ch-steps">
    <li><b>جهّز الاستقبال في ميتا</b><p>مرة واحدة بس. في صفحة تطبيقك في ميتا، افتح إعدادات <span dir="ltr">Webhooks</span> بتاعة ماسنجر وإنستجرام، والصق العنوان والكود، واشترك في <span dir="ltr">messages</span>.</p>
      <div class="bar"><button type="button" class="btn" data-act="soc-hook">جهّز العنوان والكود</button></div><div id="soc-hook" aria-live="polite"></div></li>
    <li><b>ادّي مستخدم النظام الصفحة</b><p>في إعدادات البيزنس، ضيف الصفحة لمستخدم النظام، واعمل مفتاح فيه صلاحيات الرسايل للصفحة ولإنستجرام.</p></li>
    <li><b>اكتب بيانات الصفحة</b>
      <label class="fld"><span>رقم تعريف الصفحة (Page ID)</span><input class="f" id="soc-p" dir="ltr" inputmode="numeric" autocomplete="off"></label>
      <label class="fld"><span>المفتاح (Access token)</span><input class="f" id="soc-t" type="password" dir="ltr" autocomplete="new-password" spellcheck="false"></label></li></ol>
    <div class="crumb">المفتاح بيتحفظ على السيرفر بس، ومش بيظهر تاني في أي شاشة.</div>`, { saveText: 'اربط الصفحة', save: async () => {
  const d = { pageId: val('soc-p').trim(), token: val('soc-t').trim() }; if (!d.pageId || !d.token) throw new Error('اكتب رقم الصفحة والمفتاح');
  const r = await socApi('socLink', d); toast(r.ig ? 'ماسنجر وإنستجرام اتوصلوا ✓' : 'ماسنجر اتوصل ✓', 'ok');
} });
ACTS['soc-hook'] = async () => {
  const box = document.getElementById('soc-hook'); if (!box) return;
  try { const h = await socApi('socHook'); box.innerHTML = `<dl class="ch-dl ch-copy"><div><dt>العنوان (Callback URL)</dt><dd dir="ltr">${esc(h.url)}</dd></div><div><dt>الكود (Verify token)</dt><dd dir="ltr">${esc(h.code)}</dd></div></dl><p class="crumb">الكود شغال ربع ساعة ولمرة واحدة.</p>`; }
  catch (e) { box.innerHTML = `<div class="note bad" style="margin-top:10px">${esc(U.safeMsg(e.message))}</div>`; }
};
ACTS['soc-unlink'] = () => modal('افصل الصفحة', '<div class="note bad">البوت هيبطل يرد على ماسنجر وإنستجرام. المحادثات القديمة بتفضل موجودة.</div>', { saveText: 'افصلها', save: async () => { await socApi('socUnlink'); toast('الصفحة اتفصلت', 'ok'); } });

/* ---------- «المحادثات»: every customer message from the three channels, and the team's replies ---------- */
const CH_IC = { wa: 'whatsapp', ms: 'messenger', ig: 'instagram' }, CH_NAME = { wa: 'واتساب', ms: 'ماسنجر', ig: 'إنستجرام' };
const CV = { id: 0, chats: [], open: null, last: 0, timer: 0, busy: false, draft: {}, sig: '' };
const CV_DEMO = (() => { const t = Date.now(), m = (dir, body, min, by = '') => ({ id: t - min, dir, kind: 'text', body, by, at: t - min * 60000 });
  return { chats: [{ id: 1, channel: 'wa', name: 'أحمد سمير', phone: '+201001234567', lastAt: t - 120000, lastText: 'تمام، مستني الأوردر', unread: 2, canReply: true, botOff: false, botBack: 0 },
      { id: 2, channel: 'ms', name: 'سارة علي', phone: '', lastAt: t - 1500000, lastText: 'الكفتة بكام الكيلو؟', unread: 1, canReply: true, botOff: true, botBack: t + 2400000, bot: false },
      { id: 3, channel: 'ig', name: 'mona.kitchen', phone: '', lastAt: t - 5400000, lastText: 'أهلاً يا منى، معاك فريق بوم ميت', unread: 0, canReply: true, botOff: true, botBack: t + 2400000 },
      { id: 4, channel: 'wa', name: 'محمود حسن', phone: '+201112223334', lastAt: t - 97200000, lastText: 'شكراً لاختيارك بوم ميت 🐂', unread: 0, canReply: false, botOff: false, botBack: 0 }],
    msgs: { 1: [m('in', 'السلام عليكم، عايز 2 كيلو برجر و كيلو كفتة', 9), m('bot', 'وعليكم السلام 🐂\nضفت 2 كيلو برجر وكيلو كفتة.\nالإجمالي 1,390 ج شامل التوصيل.\n▫️ أكد الطلب\n▫️ عدّل', 8), m('in', 'أكد الطلب', 4), m('in', 'تمام، مستني الأوردر', 2)],
      2: [m('in', 'الكفتة بكام الكيلو؟', 25)], 3: [m('in', 'ينفع توصيل للشيخ زايد؟', 95), m('bot', 'أيوه بنوصّل الشيخ زايد، التوصيل 100 ج.', 94), m('team', 'أهلاً يا منى، معاك فريق بوم ميت', 90, 'منى')], 4: [m('in', 'الأوردر وصل، شكراً', 1625), m('bot', 'شكراً لاختيارك بوم ميت 🐂', 1620)] } }; })();
async function cvApi(op, a) { // background reads stay quiet; the training copy plays on made-up data
  if (U.LIVE) return (await U.api(op, a || {}, true)).result;
  const c = CV_DEMO.chats.find(x => x.id === (a && a.id));
  if (op === 'chatOpen') { c.unread = 0; return { chat: { ...c }, msgs: CV_DEMO.msgs[c.id].slice() }; }
  if (op === 'chatSend') { CV_DEMO.msgs[c.id].push({ id: Date.now(), dir: 'team', kind: 'text', body: a.text, by: E.me().name, at: Date.now() }); Object.assign(c, { lastAt: Date.now(), lastText: a.text, botOff: true, botBack: Date.now() + 3600000 }); }
  if (op === 'chatBot') Object.assign(c, { botOff: !a.on, botBack: 0 });
  return { chats: CV_DEMO.chats.slice().sort((x, y) => y.lastAt - x.lastAt).map(x => ({ ...x })), unread: 0 };
}
const cvClock = at => new Date(at).toLocaleTimeString(U.lang() === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
const cvWhen = at => (new Date(at).toDateString() === new Date().toDateString() ? '' : new Date(at).toLocaleDateString(U.lang() === 'en' ? 'en-US' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'short' }) + ' · ') + cvClock(at);
const cvName = c => c.name ? esc(c.name) : c.phone ? `<span dir="ltr">${esc(c.phone)}</span>` : 'عميل من غير اسم';
PAGES.chats = () => {
  page('المحادثات', `<div class="cv ${CV.id ? 'has-open' : ''}" id="cv"><div class="card cv-list" id="cv-list"><p class="crumb cv-pad">جاري التحميل…</p></div><div class="card cv-open" id="cv-open"></div></div>`);
  CV.sig = ''; cvDrawOpen(); setTimeout(cvLoad);
  clearInterval(CV.timer); if (U.LIVE) CV.timer = setInterval(() => { if (!document.getElementById('cv')) return clearInterval(CV.timer); if (document.visibilityState === 'visible') cvLoad(true); }, 8000);
};
async function cvLoad(quiet) {
  let r; try { r = await cvApi('chatList'); } catch (e) { const b = document.getElementById('cv-list'); if (b && quiet !== true) b.innerHTML = `<div class="cv-pad"><div class="note bad">${esc(U.safeMsg(e.message))}</div><div class="bar" style="margin-top:12px"><button class="btn" data-act="cv-refresh">جرّب تاني</button></div></div>`; return; }
  CV.chats = r.chats; cvDrawList(); if (CV.id) cvOpen(CV.id, true);
}
function cvDrawList() {
  const b = document.getElementById('cv-list'), sig = CV.id + JSON.stringify(CV.chats.map(c => [c.id, c.lastAt, c.unread, c.botOff, c.name])) + Math.floor(Date.now() / 60000); if (!b || sig === CV.sig) return; CV.sig = sig;
  b.innerHTML = CV.chats.length ? `<ul class="cv-ul">${CV.chats.map(c => `<li><button type="button" class="cv-it ${c.id === CV.id ? 'on' : ''}" data-act="cv-open" data-arg="${c.id}"><span class="cv-ch">${logo(CH_IC[c.channel])}</span>
      <span class="cv-m"><b>${cvName(c)}</b><small data-raw>${esc(c.lastText)}</small></span><span class="cv-e"><small>${waAgo(c.lastAt)}</small>${c.unread ? `<span class="cv-n">${c.unread}</span>` : c.botOff && c.bot !== false ? '<span class="pill mut">البوت واقف</span>' : ''}</span></button></li>`).join('')}</ul>`
    : '<div class="cv-pad"><p class="ch-lead">لسه مفيش محادثات. أول ما عميل يكتب على واتساب أو ماسنجر أو إنستجرام، رسالته هتظهر هنا.</p></div>';
}
async function cvOpen(id, quiet) {
  CV.id = id; const root = document.getElementById('cv'); if (root) root.classList.add('has-open');
  let r; try { r = await cvApi('chatOpen', { id }); } catch (e) { if (quiet !== true) { toast(U.safeMsg(e.message), 'bad'); ACTS['cv-back'](); } return; }
  if (CV.id !== id) return;
  const last = r.msgs.length ? r.msgs[r.msgs.length - 1].id : 0, o = CV.open, same = o && o.chat.id === id && CV.last === last && o.chat.botOff === r.chat.botOff && o.chat.botBack === r.chat.botBack && o.chat.canReply === r.chat.canReply;
  CV.open = r; CV.last = last; const c = CV.chats.find(x => x.id === id); if (c) c.unread = 0;
  if (!same) cvDrawOpen(); cvDrawList();
}
function cvDrawOpen() {
  const b = document.getElementById('cv-open'); if (!b) return;
  if (!CV.open) { b.innerHTML = `<div class="cv-none"><span class="ch-ic ch-ai">${ic('chats')}</span><p>اختار محادثة عشان تشوف الرسايل وترد.</p></div>`; return; }
  const { chat: c, msgs } = CV.open, who = { bot: 'البوت', team: 'الفريق' };
  b.innerHTML = `<div class="cv-hd"><button type="button" class="icon-btn cv-back" data-act="cv-back" aria-label="رجوع للمحادثات">${ic('back')}</button><span class="cv-ch">${logo(CH_IC[c.channel])}</span>
      <span class="cv-m"><b>${cvName(c)}</b><small>${CH_NAME[c.channel]}${c.name && c.phone ? ` · <span dir="ltr">${esc(c.phone)}</span>` : ''}</small></span>
      ${c.bot === false ? '' : `<button type="button" class="btn sm" data-act="cv-bot" data-arg="${c.botOff ? 1 : 0}">${c.botOff ? 'رجّع البوت' : 'وقّف البوت'}</button>`}</div>
    ${c.botOff && c.bot !== false ? `<p class="cv-note">${c.botBack ? `البوت واقف مع العميل ده لحد <span>${cvClock(c.botBack)}</span> وبعدها يرجع لوحده.` : 'البوت واقف مع العميل ده لحد ما ترجّعه.'}</p>` : ''}
    <div class="cv-msgs" id="cv-msgs" tabindex="0" role="log" aria-label="رسايل المحادثة">${msgs.map(m => `<div class="cv-b ${m.dir}">${m.body ? `<p data-raw>${esc(m.body)}</p>` : `<p>${m.kind === 'image' ? 'صورة' : 'رسالة من غير نص'}</p>`}<small>${m.dir === 'in' ? '' : `<span>${m.dir === 'team' && m.by ? esc(m.by) : who[m.dir]}</span> · `}<span>${cvWhen(m.at)}</span></small></div>`).join('')}</div>
    ${c.canReply ? `<div class="cv-send"><textarea class="f" id="cv-t" rows="2" maxlength="2000" placeholder="اكتب ردك" aria-label="اكتب ردك"></textarea><button type="button" class="btn p" data-act="cv-send">${ic('plane')}<span>ابعت</span></button></div>`
      : '<p class="cv-note">عدّى 24 ساعة على آخر رسالة من العميل، فميتا مش بتسمح بالرد لحد ما يكتب تاني.</p>'}`;
  const box = document.getElementById('cv-msgs'); box.scrollTop = box.scrollHeight;
  const t = document.getElementById('cv-t'); if (!t) return;
  t.value = CV.draft[c.id] || ''; t.addEventListener('input', () => { CV.draft[c.id] = t.value; });
  t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ACTS['cv-send'](); } });
}
ACTS['cv-refresh'] = () => cvLoad();
ACTS['cv-open'] = id => cvOpen(Number(id));
ACTS['cv-back'] = () => { CV.id = 0; CV.open = null; const root = document.getElementById('cv'); if (root) root.classList.remove('has-open'); cvDrawOpen(); cvDrawList(); };
ACTS['cv-send'] = async () => {
  const t = document.getElementById('cv-t'), id = CV.id, text = t ? t.value.trim() : ''; if (!text || CV.busy) return;
  CV.busy = true; const btn = document.querySelector('[data-act=cv-send]'); if (btn) btn.disabled = true;
  try { await cvApi('chatSend', { id, text }); CV.draft[id] = ''; if (CV.id === id) { t.value = ''; CV.last = -1; } await cvLoad(true); }
  catch (e) { toast(U.safeMsg(e.message), 'bad'); if (btn) btn.disabled = false; }
  CV.busy = false;
};
ACTS['cv-bot'] = async arg => { try { await cvApi('chatBot', { id: CV.id, on: arg === '1' }); toast(arg === '1' ? 'البوت رجع يرد على العميل ده ✓' : 'البوت وقف مع العميل ده', 'ok'); } catch (e) { toast(U.safeMsg(e.message), 'bad'); } cvLoad(true); };
ACTS['st-save'] = () => run(async () => { const st = S().settings; // Telegram is saved from «الربط»: its values pass through unchanged
  return E.updateSettings({ issueLimitKg: toI(val('st-l')), telegram: st.telegram, tgToken: st.tgToken, tgChat: st.tgChat, company: { name: val('st-n'), address: val('st-a'), phone: val('st-p'), taxId: val('st-t') } });
}, 'اتحفظت الإعدادات');
ACTS['tg-save'] = () => run(async () => {
  const tk = val('st-tk').trim();
  if (U.LIVE && tk) await U.api('setTelegramToken', { token: tk });
  return E.updateSettings({ issueLimitKg: S().settings.issueLimitKg, telegram: document.getElementById('st-tg').checked, tgToken: U.LIVE ? '' : tk, tgChat: val('st-ch'), company: {} });
}, 'اتحفظت إعدادات تليجرام');
ACTS['tg-test'] = async () => { try { if (U.LIVE) { const tk = val('st-tk').trim(); if (tk) await U.api('setTelegramToken', { token: tk }); await U.api('testTelegram', { chat: val('st-ch').trim() }); } else await U.testTelegram(val('st-tk').trim(), val('st-ch').trim()); toast('وصلت رسالة التجربة ✓', 'ok'); } catch (e) { toast('تليجرام: ' + U.safeMsg(e.message, 'مفيش اتصال'), 'bad'); } };
ACTS['tg-link'] = async () => {
  try {
    const r = await U.api('tgLinkCode', {}); const link = `https://t.me/${r.result.bot}?start=${r.result.code}`;
    modal('ربط تليجرام', `<div class="note info">افتح اللينك ده من الموبايل اللي عليه تليجرام بتاعك، ودوس <b>Start</b>. الكود صالح ١٥ دقيقة ولمرة واحدة.</div><a class="btn p lg" style="justify-content:center" href="${link}" target="_blank" rel="noopener">فتح البوت @${esc(r.result.bot)}</a><div class="crumb" style="text-align:center">ولو بتفتح من الكمبيوتر: ابعت للبوت <span class="mono">/start ${esc(r.result.code)}</span></div>`, { foot: '<button class="btn" data-act="tg-check">خلصت</button>' });
  } catch (e) { toast(e.message, 'bad'); }
};
async function loadViewers() {
  const box = document.getElementById('tgv-box'); if (!box) return;
  try {
    const r = await U.api('tgViewers', {}); const list = r.result || [];
    if (!document.getElementById('tgv-box')) return;
    box.innerHTML = list.length ? `<div class="list">${list.map(v => `<div class="li"><div class="x"><b>${esc(v.name)}</b><small>متابع من ${esc(String(v.at || '').slice(0, 10))}</small></div><button class="btn sm dan" data-act="tgv-rm" data-arg="${esc(v.chat)}">شيله</button></div>`).join('')}</div>` : 'مفيش متابعين لسه.';
  } catch (e) { box.textContent = e.message; }
}
ACTS['tgv-add'] = async () => {
  try {
    const r = await U.api('tgViewerLink', {}); const link = r.result.link;
    const msg = `ده لينك متابعة تنبيهات بوم ميت على تليجرام. افتحه ودوس Start:\n${link}`;
    modal('ضيف متابع', `<div class="note info">ابعت اللينك ده للشخص، يفتحه من تليجرام ويدوس <b>Start</b>. اللينك لمرة واحدة وصالح ٢٤ ساعة.</div>
      <input class="f mono" id="tgv-link" value="${esc(link)}" readonly dir="ltr" style="text-align:left">
      <div class="bar" style="justify-content:center"><a class="btn p" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${ic('send')} ابعته على واتساب</a><button class="btn" data-act="tgv-copy">انسخ اللينك</button></div>
      <div class="crumb" style="text-align:center">أول ما يدوس Start، هيوصلك على تليجرام إنه بقى متابع ومعاها زرار «شيله».</div>`, { foot: '<button class="btn" data-act="tgv-done">خلصت</button>' });
  } catch (e) { toast(e.message, 'bad'); }
};
ACTS['tgv-copy'] = async () => { const i = document.getElementById('tgv-link'); try { await navigator.clipboard.writeText(i.value); } catch (e) { i.select(); document.execCommand('copy'); } toast('اتنسخ اللينك', 'ok'); };
ACTS['tgv-done'] = () => { U.closeModal(); loadViewers(); };
ACTS['tgv-rm'] = chat => modal('شيل المتابع', '<div class="note bad">مش هيوصله تنبيهات تاني، والبوت هيبطل يرد عليه.</div>', { saveText: 'شيله', save: async () => { await U.api('tgViewerRemove', { chat }); toast('اتشال', 'ok'); setTimeout(loadViewers); } });
ACTS['tg-check'] = async () => { await reloadLive(); U.closeModal(); U.render(); toast(S().settings.tgChat ? 'تليجرام اتوصل ✓' : 'لسه مااتوصلش، دوس Start في البوت', S().settings.tgChat ? 'ok' : 'bad'); };
ACTS['st-golive'] = () => modal('تصفير الحسابات', `<div class="note bad"><b>${S().journal.length}</b> قيد، <b>${S().docs.invoices.length}</b> فاتورة، <b>${S().docs.batches.length}</b> تشغيلة وكل أرصدة المخزون هيتمسحوا. اكتب كلمة <b>تصفير</b> عشان تأكد.</div><input class="f" id="gl-c" autocomplete="off">`,
  { saveText: 'صفّر الحسابات', save: async () => { if (val('gl-c').trim() !== 'تصفير') throw new Error('اكتب كلمة تصفير بالظبط'); await E.resetBooks(); toast('الحسابات اتصفرت، ابدأ بأرصدة البداية', 'ok'); setTimeout(() => U.go('opening')); } });
// every book in one Excel file: the same sheets as the daily backup sent to Telegram.
// app.js carries a copy of supabase/functions/_shared/backup.mjs (window.BOOM_BACKUP), so no extra file is needed.
ACTS['st-xlsx-all'] = () => run(async () => {
  const [X, mod] = await Promise.all([U.loadXLSX(), window.BOOM_BACKUP]); // app.js carries a copy of the backup sheets (see BEGIN backup-sheets)
  const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  for (const sh of mod.backupSheets(E)) {
    const ws = X.utils.aoa_to_sheet(sh.rows);
    ws['!cols'] = sh.rows[0].map((_, i) => ({ wch: Math.min(50, Math.max(10, ...sh.rows.map(r => String(r[i] ?? '').length + 2))) }));
    X.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31));
  }
  X.writeFile(wb, `boom-meat-all-${E.today()}.xlsx`);
}, 'اتنزل الملف');
ACTS['st-export'] = () => { const b = new Blob([E.exportJSON()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `boom-erp-${E.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
ACTS['st-reset'] = () => modal('إعادة البيانات التجريبية', '<div class="note bad">كل العمليات اللي اتسجلت هتتمسح، والسيستم هيرجع للبيانات التجريبية من الأول.</div>', { saveText: 'أيوه، رجّعها', save: async () => { await E.reset(); toast('البيانات رجعت من الأول', 'ok'); } });
})();
