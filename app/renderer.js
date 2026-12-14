// Renders prices.json (contract: see CONTRACT.md). Web text is untrusted: always textContent, never innerHTML.
const $ = (id) => document.getElementById(id);
const inr = (n) => (n == null ? '—' : '₹' + Number(n).toLocaleString('en-IN'));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const STATUS_TEXT = { needs_escalation: 'Needs browser agent', not_run: 'Not run yet', failed: 'Failed' };

function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function shortTitle(t) { return t ? t.split('|')[0].trim() : null; }

function srcLink(url, label) {
  const a = el('a', 'src', label);
  a.href = '#';
  a.addEventListener('click', (e) => { e.preventDefault(); window.gpc.openExternal(url); });
  return a;
}

function renderSource(origin, savedAt, data) {
  const b = $('source');
  b.className = `badge ${origin}`;
  if (origin === 'live') b.textContent = `Live run · ${fmtTime(savedAt)}`;
  else if (origin === 'cached') b.textContent = `Cached run · saved ${fmtTime(savedAt)}`;
  else b.textContent = 'Sample data (real readings, mixed runs)';
  b.title = (data && data.run && data.run.note) || '';
}

function renderHero(data) {
  const ok = data.offers.filter((o) => o.status === 'ok' && o.landed_price != null).sort((a, b) => a.landed_price - b.landed_price);
  const price = $('hero-price'); const detail = $('hero-detail');
  price.replaceChildren(); detail.replaceChildren();
  if (!ok.length) { price.textContent = 'No priced store yet'; return; }
  const best = ok[0];
  price.append(inr(best.landed_price), el('span', 'store', `on ${best.label}`));
  if (ok.length > 1) {
    const worst = ok[ok.length - 1];
    detail.append('vs ', el('strong', null, inr(worst.landed_price)), ` on ${worst.label} — `,
      el('strong', null, inr(worst.landed_price - best.landed_price)), ' more for the same model and storage.');
  }
}

function offerCell(o) {
  const td = el('td', 'offer'); td.dataset.label = 'Best bank offer';
  const instant = o.bank_offers.filter((b) => b.type === 'instant').sort((a, b) => b.amount - a.amount);
  const cash = o.bank_offers.filter((b) => b.type === 'cashback');
  if (!instant.length && !cash.length) { td.classList.add('empty'); td.textContent = o.status === 'ok' ? 'None found on page' : '—'; return td; }
  if (instant.length) {
    const b = instant[0];
    td.append(el('span', 'amt', `${b.up_to ? 'Up to ' : ''}${inr(b.amount)} off`), ` · ${b.bank || 'card not named'}`);
    td.title = instant.map((x) => x.text).join('\n');
  }
  for (const c of cash) td.append(el('span', 'cash', `+ ${c.up_to ? 'up to ' : ''}${inr(c.amount)} cashback (${c.bank || 'card'}), not deducted`));
  return td;
}

function row(o, cheapest, card) {
  const tr = el('tr', o.site === cheapest ? 'cheapest' : '');
  const store = el('td'); store.dataset.label = 'Store';
  store.append(el('span', 'store-name', o.label));
  if (o.status !== 'ok') store.append(el('div', `status ${o.status}`, STATUS_TEXT[o.status] || o.status));
  tr.append(store);

  const v = el('td', 'variant'); v.dataset.label = 'Variant';
  if (o.variant_title) { v.append(shortTitle(o.variant_title)); if (o.stock) v.append(el('span', 'stock', o.stock)); }
  else { v.classList.add('empty'); v.textContent = o.reason || '—'; }
  tr.append(v);

  const s = el('td', 'num'); s.dataset.label = 'Selling';
  s.append(inr(o.selling_price));
  if (o.mrp) s.append(el('span', 'mrp', `MRP ${inr(o.mrp)}`));
  tr.append(s);

  tr.append(offerCell(o));

  const l = el('td', 'num'); l.dataset.label = 'Landed';
  l.append(el('span', 'landed', inr(o.landed_price)));
  if (o.arithmetic && o.status === 'ok') l.append(el('span', 'math', o.arithmetic));
  tr.append(l);

  const m = el('td', 'num'); m.dataset.label = `With my ${card} card`;
  m.append(inr(o.landed_with_my_card));
  if (o.arithmetic_my_card && o.status === 'ok') m.append(el('span', 'math', o.arithmetic_my_card));
  tr.append(m);

  const how = el('td', 'how'); how.dataset.label = 'How we got it';
  const x = o.extraction || {};
  const paid = x.tier === 'paid';
  let tierText = 'free fetch'; let tierCls = 'free';
  if (paid && x.replayed_from) { tierText = `replayed agent run${x.original_steps ? ` · ${x.original_steps} steps then` : ''}`; tierCls = 'replay'; }
  else if (paid) { tierText = `browser agent${x.steps ? ` · ${x.steps} steps` : ''}`; tierCls = 'paid'; }
  how.append(el('span', `tier ${tierCls}`, tierText));
  how.append(el('br'));
  if (o.url) how.append(srcLink(o.url, 'store page'));
  if (x.run_url) how.append(' · ', srcLink(x.run_url, 'agent run'));
  if (x.at) how.append(el('div', null, `${x.replayed_from ? 'read ' : ''}${fmtTime(x.at)}`));
  if (x.agent_note) how.title = `Agent note (not used for numbers): ${x.agent_note}`;
  tr.append(how);
  return tr;
}

function render({ data, origin, saved_at }) {
  if (!data) { $('hero-price').textContent = 'No data yet — run a lookup.'; return; }
  const card = data.query.card || 'my';
  $('q-model').textContent = data.query.model;
  $('q-variant').textContent = `${data.query.ram} · ${data.query.storage}`;
  $('q-card').textContent = `Card: ${card}`;
  $('th-card').textContent = `With ${card}`;
  renderSource(origin, saved_at, data);
  renderHero(data);
  const order = [...data.offers].sort((a, b) => (a.landed_price ?? Infinity) - (b.landed_price ?? Infinity));
  $('rows').replaceChildren(...order.map((o) => row(o, data.cheapest, card)));
  const free = data.offers.reduce((n, o) => n + ((o.extraction && o.extraction.attempts) ? o.extraction.attempts.length : 0), 0);
  $('cost').textContent = `This data cost ${data.run.paid_steps} paid agent steps ≈ $${Number(data.run.cost_usd).toFixed(3)} · ${free} free page fetches.`;
}

function log(line) {
  const pre = $('log');
  pre.textContent += line + '\n';
  pre.scrollTop = pre.scrollHeight;
}

async function runLive() {
  const btn = $('run');
  btn.disabled = true; btn.textContent = 'Looking up…';
  $('log').textContent = ''; $('logbox').open = true;
  const res = await window.gpc.runLookup($('paid').value);
  btn.disabled = false; btn.textContent = 'Run live lookup';
  if (res.error) { log(`Lookup failed: ${res.error}`); return; }
  render(res);
}

window.gpc.onLog(log);
$('run').addEventListener('click', runLive);
$('sample').addEventListener('click', async () => render(await window.gpc.sample()));
$('outdir').addEventListener('click', () => window.gpc.openOutDir());
window.gpc.latest().then(render);
