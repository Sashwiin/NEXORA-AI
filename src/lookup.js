// One-product lookup across four stores. Flipkart + Amazon via the free tier (search -> fetch);
// Croma + Reliance via the stealth browser agent (live) or a saved run (replay).
// Writes raw TinyFish output to <outDir>/raw/ and the contract file to <outDir>/prices.json.
const fs = require('node:fs');
const path = require('node:path');
const tf = require('./tinyfish');
const { makeVariantMatcher, canonicalProductUrl, extractors, extractAgentResult } = require('./extract');

const COST_PER_STEP_USD = 0.016;

function loadConfig(file = path.join(__dirname, '..', 'sites.json')) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function saveRaw(outDir, name, data) {
  const dir = path.join(outDir, 'raw');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), JSON.stringify(data, null, 2));
}

// Only instant discounts reduce the price you pay; cashback is shown but not subtracted.
// "Up to" amounts are taken at face value and flagged in the arithmetic string.
function landed(offer, card) {
  if (offer.selling_price == null) return { landed_price: null, landed_with_my_card: null, arithmetic: null, arithmetic_my_card: null };
  const instant = offer.bank_offers.filter((b) => b.type === 'instant');
  const pick = (list) => list.reduce((a, b) => (b.amount > (a ? a.amount : 0) ? b : a), null);
  const fmt = (b) => (b ? `${offer.selling_price} - ${b.amount} (${b.bank || 'bank not named'}${b.up_to ? ', up to' : ''}${b.basis ? `; ${b.basis}` : ''})` : `${offer.selling_price} (no instant bank offer)`);
  const best = pick(instant);
  const mine = pick(instant.filter((b) => b.bank && card && b.bank.toUpperCase() === card.toUpperCase()));
  return {
    landed_price: offer.selling_price - (best ? best.amount : 0),
    arithmetic: fmt(best),
    landed_with_my_card: offer.selling_price - (mine ? mine.amount : 0),
    arithmetic_my_card: fmt(mine),
  };
}

async function lookupFetchSite(site, cfg, outDir, log) {
  const matches = makeVariantMatcher(cfg.variant);
  const base = { site: site.id, label: site.label, url: null, variant_title: null, selling_price: null, mrp: null, stock: null, bank_offers: [] };
  const extraction = { method: 'search+fetch', tier: 'free', steps: 0, cost_usd: 0, run_url: null, at: null, attempts: [] };

  // Receipts must match this run: drop last run's fetch files for this site.
  const rawDir = path.join(outDir, 'raw');
  if (fs.existsSync(rawDir)) for (const f of fs.readdirSync(rawDir)) if (f.startsWith(`${site.id}.fetch.`)) fs.rmSync(path.join(rawDir, f));
  log(`[${site.id}] search (free): "${cfg.query.search_text}" on ${site.domain}`);
  const s = await tf.search(cfg.query.search_text, [site.domain]);
  saveRaw(outDir, `${site.id}.search.json`, s.json || { error: s.error, stderr: s.stderr });
  if (!s.ok) return { ...base, status: 'failed', reason: `search failed: ${s.error || s.stderr}`.slice(0, 300), extraction };

  const seen = new Set();
  const candidates = [];
  for (const r of s.json.results || []) {
    const url = canonicalProductUrl(site.id, r.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const v = matches(`${r.title} ${r.url}`); // raw URL: Amazon's slug carries the storage the title may omit
    if (v.ok) candidates.push(url);
  }
  log(`[${site.id}] ${candidates.length} product URL(s) match the variant`);
  if (!candidates.length) return { ...base, status: 'failed', reason: 'search returned no product page for this exact variant', extraction };

  for (const url of candidates.slice(0, site.max_candidates || 3)) {
    log(`[${site.id}] fetch (free): ${url}`);
    let f = await tf.fetchContent(url);
    let res = f.json && f.json.results && f.json.results[0];
    // Measured flake: Flipkart sometimes returns a ~300-char page cut off after the title. Retry once.
    if (res && res.text && res.text.length < 2000 && !extractors[site.id](res.text, res).ok) {
      log(`[${site.id}]   -> truncated page (${res.text.length} chars), retrying once`);
      f = await tf.fetchContent(url);
      res = f.json && f.json.results && f.json.results[0];
    }
    saveRaw(outDir, `${site.id}.fetch.${extraction.attempts.length + 1}.json`, f.json || { error: f.error, stderr: f.stderr });
    if (!f.ok || !res || !res.text) {
      extraction.attempts.push({ url, outcome: `fetch failed: ${(f.error || (res && res.error) || 'empty').slice(0, 160)}` });
      continue;
    }
    const x = extractors[site.id](res.text, res);
    if (!x.ok) { extraction.attempts.push({ url, outcome: x.reason }); log(`[${site.id}]   -> ${x.reason}`); continue; }
    const v = matches(x.title);
    if (!v.ok) { extraction.attempts.push({ url, outcome: `variant mismatch: ${v.why} (${x.title})` }); log(`[${site.id}]   -> variant mismatch: ${x.title}`); continue; }
    if (x.stock === 'out_of_stock') { extraction.attempts.push({ url, outcome: 'out of stock' }); log(`[${site.id}]   -> out of stock, trying next`); continue; }
    extraction.attempts.push({ url, outcome: 'ok' });
    extraction.at = new Date().toISOString();
    const offer = { ...base, url, variant_title: x.title, selling_price: x.selling_price, mrp: x.mrp, stock: x.stock, bank_offers: x.bank_offers, price_note: x.price_note || null };
    log(`[${site.id}]   -> ₹${x.selling_price} (${x.stock}) ${x.title}`);
    return { ...offer, ...landed(offer, cfg.query.card), status: 'ok', reason: null, extraction };
  }
  // Fetch tier had no price on any candidate: this is the evidence that triggers escalation (0:45 step).
  return { ...base, status: 'needs_escalation', reason: 'free fetch found no in-stock price for this variant', extraction };
}

// Fill {placeholders} in a goal or URL template from the chosen product and inputs.
function fillTemplate(tpl, cfg) {
  const vals = { ...cfg.product, pincode: cfg.query.pincode, search_q: encodeURIComponent(cfg.product.search_text.toLowerCase()) };
  return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vals[k] != null ? String(vals[k]) : m));
}

// Reliance: find the real product page with the free search (never a guessed URL).
async function resolveStartUrl(site, cfg, outDir, log, matches) {
  if (!site.start_url_by_search) return fillTemplate(site.start_url, cfg);
  log(`[${site.id}] search (free) for the product page: "${cfg.product.search_text}" on ${site.domain}`);
  const s = await tf.search(cfg.product.search_text, [site.domain]);
  saveRaw(outDir, `${site.id}.search.json`, s.json || { error: s.error, stderr: s.stderr });
  if (!s.ok) return null;
  for (const r of s.json.results || []) {
    const url = canonicalProductUrl(site.id, r.url);
    if (url && matches(`${r.title} ${r.url}`).ok) return url;
  }
  return null;
}

// Paid tier. mode: "live" spends steps; "replay" re-reads the last saved run for THIS product
// (raw/<site>.<product>.agent.json, else the product's fixture) and labels it as a replay.
async function lookupAgentSite(site, cfg, outDir, log, mode) {
  const matches = makeVariantMatcher(cfg.variant);
  const pid = cfg.product.id;
  const base = { site: site.id, label: site.label, url: null, variant_title: null, selling_price: null, mrp: null, stock: null, bank_offers: [] };
  const extraction = { method: 'agent_stealth', tier: 'paid', steps: 0, cost_usd: 0, run_url: null, at: null, attempts: [], replayed_from: null, agent_note: null, pincode: null };
  const rawFile = path.join(outDir, 'raw', `${site.id}.${pid}.agent.json`);
  let run;
  if (mode === 'replay') {
    const fx = (cfg.product.replay_fixtures || {})[site.id];
    const fixture = fx ? path.join(__dirname, '..', fx) : null;
    const file = fs.existsSync(rawFile) ? rawFile : (fixture && fs.existsSync(fixture) ? fixture : null);
    if (!file) return { ...base, status: 'not_run', reason: `no saved agent run for ${cfg.product.model} yet; choose "Live agents" to read it`, extraction };
    run = JSON.parse(fs.readFileSync(file, 'utf8'));
    extraction.replayed_from = path.basename(file);
    base.url = (run._gpc && run._gpc.url) || null;
    extraction.pincode = (run._gpc && run._gpc.pincode) || cfg.defaults_pincode;
    log(`[${site.id}] replay (no cost): saved run ${run.run_id || '?'} from ${run.finished_at || 'unknown time'}`);
  } else {
    const url = await resolveStartUrl(site, cfg, outDir, log, matches);
    if (!url) return { ...base, status: 'failed', reason: 'search found no product page for this exact variant', extraction };
    base.url = url;
    extraction.pincode = cfg.query.pincode;
    log(`[${site.id}] agent run (paid, stealth): ${url}`);
    const res = await tf.agentRun({ url, goal: fillTemplate(site.goal, cfg), schema: cfg.agent_output_schema });
    run = res.json;
    if (!run) {
      saveRaw(outDir, `${site.id}.agent.error.json`, { error: res.error, stderr: res.stderr, stdout: res.stdout.slice(0, 4000) });
      return { ...base, status: 'failed', reason: `agent run failed: ${(res.error || res.stderr || 'no output').slice(0, 240)}`, extraction };
    }
    // What we asked for, kept beside the run so a replay can say which page and pincode it read.
    run._gpc = { product: pid, url, pincode: cfg.query.pincode };
    saveRaw(outDir, `${site.id}.${pid}.agent.${(run.run_id || Date.now()).toString().slice(0, 8)}.json`, run);
  }
  if (!base.url && site.start_url) base.url = fillTemplate(site.start_url, cfg);
  const runId = run.run_id || run.id || null;
  extraction.steps = mode === 'replay' ? 0 : (run.num_of_steps || 0);
  extraction.cost_usd = +(extraction.steps * COST_PER_STEP_USD).toFixed(3);
  extraction.original_steps = run.num_of_steps || null;
  extraction.run_url = runId ? `https://agent.tinyfish.ai/runs/${runId}` : null;
  extraction.at = run.finished_at || new Date().toISOString();
  const x = extractAgentResult(run, matches);
  extraction.agent_note = x.note || null;
  extraction.attempts.push({ url: base.url, outcome: x.ok ? 'ok' : x.reason });
  if (!x.ok) { log(`[${site.id}]   -> FAILED validation: ${x.reason}`); return { ...base, variant_title: x.title || null, status: 'failed', reason: x.reason, extraction }; }
  if (mode !== 'replay') saveRaw(outDir, `${site.id}.${pid}.agent.json`, run);
  if (x.stock === 'out_of_stock') return { ...base, variant_title: x.title, stock: x.stock, status: 'failed', reason: 'out of stock', extraction };
  const offer = { ...base, variant_title: x.title, selling_price: x.selling_price, mrp: x.mrp, stock: x.stock, bank_offers: x.bank_offers, price_note: x.price_note || null };
  log(`[${site.id}]   -> ₹${x.selling_price} (${x.stock}), ${x.bank_offers.length} priced offer lines, ${extraction.original_steps} steps`);
  return { ...offer, ...landed(offer, cfg.query.card), status: 'ok', reason: null, extraction };
}

// Turn user input {product, card, pincode} into a validated run config. Bad input falls back to defaults.
function resolveInput(cfg, input = {}) {
  const d = cfg.defaults;
  const product = cfg.products.find((p) => p.id === input.product) || cfg.products.find((p) => p.id === d.product);
  const cardRaw = String(input.card || d.card).trim().toUpperCase();
  const card = /^[A-Z][A-Z ]{1,19}$/.test(cardRaw) ? cardRaw : d.card;
  const pincode = /^[1-9]\d{5}$/.test(String(input.pincode || '')) ? String(input.pincode) : d.pincode;
  return {
    ...cfg, product, variant: product.variant, defaults_pincode: d.pincode,
    query: { product_id: product.id, label: product.label, model: product.model, storage: product.storage, ram: product.ram, search_text: product.search_text, card, pincode },
  };
}

// paid: "live" | "replay" | "off"; input: {product, card, pincode}
async function runLookup({ outDir, log = console.log, configFile, paid = 'off', input = {} } = {}) {
  const cfg = resolveInput(loadConfig(configFile), input);
  fs.mkdirSync(outDir, { recursive: true });
  const started = new Date().toISOString();
  log(`product: ${cfg.query.label} · card ${cfg.query.card} · pincode ${cfg.query.pincode} · paid sites: ${paid}`);
  const offers = await Promise.all(cfg.sites.map((site) => {
    const fail = (e) => ({ site: site.id, label: site.label, status: 'failed', reason: String(e.message || e), bank_offers: [], extraction: null });
    if (site.tier === 'fetch') return lookupFetchSite(site, cfg, outDir, log).catch(fail);
    if (site.goal && (paid === 'live' || paid === 'replay')) return lookupAgentSite(site, cfg, outDir, log, paid).catch(fail);
    return Promise.resolve({
      site: site.id, label: site.label, url: null, variant_title: null, selling_price: null, mrp: null, stock: null,
      bank_offers: [], landed_price: null, arithmetic: null, landed_with_my_card: null, arithmetic_my_card: null, status: 'not_run', reason: site.note || 'not wired yet',
      extraction: { method: site.tier, tier: 'paid', steps: 0, cost_usd: 0, run_url: null, at: null, attempts: [] },
    });
  }));
  const priced = offers.filter((o) => o.status === 'ok' && o.landed_price != null);
  const cheapest = priced.length ? priced.reduce((a, b) => (b.landed_price < a.landed_price ? b : a)).site : null;
  const steps = offers.reduce((n, o) => n + ((o.extraction && o.extraction.steps) || 0), 0);
  const { search_text, ...query } = cfg.query; // eslint-disable-line no-unused-vars
  const result = {
    schema_version: 2,
    query,
    run: { source: 'live', paid_mode: paid, started_at: started, finished_at: new Date().toISOString(), paid_steps: steps, cost_usd: +(steps * COST_PER_STEP_USD).toFixed(3) },
    offers,
    cheapest,
  };
  fs.writeFileSync(path.join(outDir, 'prices.json'), JSON.stringify(result, null, 2));
  log(`wrote ${path.join(outDir, 'prices.json')} — cheapest: ${cheapest || 'none'}`);
  return result;
}

module.exports = { runLookup, loadConfig, lookupAgentSite, resolveInput };

if (require.main === module) {
  // node src/lookup.js [outDir] [--paid=live|replay|off] [--product=id] [--card=HDFC] [--pincode=400001]
  // (paid default off: never spends by accident)
  const args = process.argv.slice(2);
  const flag = (k, dflt) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : dflt; };
  const paidArg = flag('paid', 'off');
  const outDir = args.find((a) => !a.startsWith('--')) || path.join(__dirname, '..', 'out');
  runLookup({ outDir, paid: paidArg, input: { product: flag('product'), card: flag('card'), pincode: flag('pincode') } }).then((r) => {
    for (const o of r.offers) console.log(`${o.site.padEnd(9)} ${String(o.status).padEnd(17)} ${o.selling_price ?? '-'}  landed ${o.landed_price ?? '-'}  ${o.reason || o.variant_title || ''}`);
  }).catch((e) => { console.error(e); process.exit(1); });
}
