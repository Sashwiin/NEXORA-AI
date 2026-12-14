// Free-tier extractors: turn fetched markdown into {title, selling_price, mrp, stock, bank_offers}.
// Rule from plan.md: escalate on evidence. If no price is found, return a reason, never a guess.

const toInt = (s) => (s == null ? null : parseInt(String(s).replace(/[^\d]/g, ''), 10) || null);

// Listings that are not the plain phone: priced differently, so never compared.
const BUNDLE = /apple\s?care|protection plan|\bcombo\b|\bbundle\b|renewed|refurbished|pre.?owned/i;

function makeVariantMatcher(variant) {
  const storage = new RegExp(variant.storage_pattern, 'i');
  const exclude = new RegExp(variant.exclude_pattern, 'i');
  return (title) => {
    if (!title) return { ok: false, why: 'no title' };
    const t = title.toLowerCase().replace(/-/g, ' ');
    for (const m of variant.must_include) if (!t.includes(m)) return { ok: false, why: `title lacks "${m}"` };
    if (BUNDLE.test(t)) return { ok: false, why: 'bundle, refurbished or combo listing' };
    if (exclude.test(t)) return { ok: false, why: 'different model (Ultra/Plus/Edge/FE)' };
    if (!storage.test(t)) return { ok: false, why: 'different storage' };
    return { ok: true };
  };
}

// Normalise a search hit into a canonical product URL, or null if it is not a product page.
function canonicalProductUrl(siteId, rawUrl) {
  let u;
  try { u = new URL(rawUrl); } catch { return null; }
  if (siteId === 'flipkart') {
    const m = u.pathname.match(/^\/([^/]+)\/(?:p|product-reviews)\/(itm[a-z0-9]+)/i);
    return m ? `https://www.flipkart.com/${m[1]}/p/${m[2]}` : null;
  }
  if (siteId === 'amazon') {
    const m = u.pathname.match(/\/dp\/([A-Z0-9]{10})/i);
    return m ? `https://www.amazon.in/dp/${m[1].toUpperCase()}` : null;
  }
  if (siteId === 'reliance') {
    const m = u.pathname.match(/^\/product\/([a-z0-9-]+)$/i);
    return m ? `https://www.reliancedigital.in/product/${m[1].toLowerCase()}` : null;
  }
  return null;
}

function extractFlipkart(text) {
  const lines = text.split('\n').map((l) => l.trim());
  let i = lines.findIndex((l) => /^visit brand store$/i.test(l));
  let title = null;
  if (i >= 0) {
    for (i = i + 1; i < lines.length; i++) if (lines[i]) { title = lines[i]; break; }
  } else {
    // Second layout (seen on iPhone/OnePlus pages): the title is the page's "# " heading.
    i = lines.findIndex((l) => /^# \S/.test(l));
    if (i >= 0) title = lines[i].slice(2).trim();
  }
  if (!title) return { ok: false, reason: 'product block not found (page layout changed, or a wall)' };
  let selling = null; let mrp = null; let priceLine = -1;
  for (let j = i + 1; j < Math.min(lines.length, i + 40); j++) {
    const m = lines[j].match(/^₹([\d,]+)$/);
    if (m) {
      selling = toInt(m[1]); priceLine = j;
      const prev = lines[j - 1] && lines[j - 1].match(/^([\d,]+)$/);
      if (prev && toInt(prev[1]) > selling) mrp = toInt(prev[1]);
      break;
    }
  }
  if (!selling) {
    // The selected variant's selector says "Out of stock" right above the title when it cannot be bought.
    const above = lines.slice(Math.max(0, i - 12), i).join('\n');
    if (/out of stock|notify me|sold out/i.test(above)) return { ok: false, title, reason: 'out of stock (no price shown)' };
    return { ok: false, title, reason: 'no selling price in the product block' };
  }
  // Stock + bank offer only inside the main product block (stop before the similar-products strip).
  const end = lines.findIndex((l, k) => k > priceLine && /^(similar products|you might be interested|hang on, loading content|product highlights)/i.test(l));
  const block = lines.slice(priceLine, end > 0 ? end : priceLine + 80).join('\n');
  let stock = 'available';
  const left = block.match(/\b(\d+) left\b/i);
  if (/notify me|sold out|currently unavailable/i.test(block)) stock = 'out_of_stock';
  else if (left) stock = `${left[1]} left`;
  const bank_offers = [];
  const bank = block.match(/Bank offers\s*\n(?:Bank offers\s*\n)?₹([\d,]+) off/i);
  if (bank && toInt(bank[1]) < selling) {
    const buyAt = block.match(/Buy at ₹([\d,]+)/i);
    bank_offers.push({ bank: null, amount: toInt(bank[1]), type: 'instant', up_to: false,
      text: `Bank offers: ₹${bank[1]} off${buyAt ? ` (page: "Buy at ₹${buyAt[1]}")` : ''}. Card not named on the page; T&C not opened.` });
  }
  return { ok: true, title, selling_price: selling, mrp, stock, bank_offers };
}

function extractAmazon(text, meta) {
  let title = (meta && (meta.description || meta.title)) || null;
  if (title) title = title.replace(/\s*:\s*Amazon\.in.*$/i, '').trim();
  // Only the main product block counts: everything above "About this item". Below it are carousels of
  // other phones with their own "₹X ... M.R.P." pairs (a Redmi's ₹43,999 was once read as a OnePlus price).
  const aboutAt = text.search(/^#+\s*About this item/im);
  const main = aboutAt > 0 ? text.slice(0, aboutAt) : text;
  if (/currently unavailable/i.test(main)) return { ok: false, title, reason: 'out of stock (currently unavailable)' };
  let selling = null; let at = -1; let mrpInline = null;
  const sell = main.match(/₹([\d,]+)(?:\.\d+)?\s+with\s+\d+\s+percent savings/i);
  if (sell) { selling = toInt(sell[1]); at = sell.index; }
  if (!selling) {
    // Buy-box line without a ₹ sign: "##### Without Exchange    76,990.00    89,900.00" (price, then M.R.P.)
    const wx = main.match(/Without Exchange\s+([\d,]+)(?:\.\d+)?(?:\s+([\d,]+)(?:\.\d+)?)?/i);
    if (wx && toInt(wx[1]) >= 1000) { selling = toInt(wx[1]); at = wx.index; if (wx[2] && toInt(wx[2]) > selling) mrpInline = toInt(wx[2]); }
  }
  if (!selling) {
    // Fallback: a "priceToPay"-like rupee figure directly followed by M.R.P., inside the main block only.
    const alt = main.match(/₹([\d,]+)(?:\.\d+)?\s*\n+\s*M\.R\.P\.?:?\s*₹([\d,]+)/i);
    if (alt) { selling = toInt(alt[1]); at = alt.index; }
  }
  if (!selling) {
    const reason = /captcha|enter the characters you see/i.test(text) ? 'captcha wall' : 'no selling price found';
    return { ok: false, title, reason };
  }
  const after = text.slice(at, at + 4000);
  const mrpM = after.match(/M\.R\.P\.?:?\s*₹([\d,]+)/i);
  const mrp = mrpInline || (mrpM && main.length > at + mrpM.index ? toInt(mrpM[1]) : null);
  let stock = 'unknown';
  if (/currently unavailable/i.test(after)) stock = 'out_of_stock';
  else {
    const o = after.match(/only (\d+) left in stock/i);
    if (o) stock = `${o[1]} left`;
    else if (/\bin stock\b/i.test(after)) stock = 'available';
    else if (/Without Exchange\s+[\d,]+/i.test(text.slice(Math.max(0, at - 3000), at + 200))) stock = 'buy box shown';
  }
  // "##### Offers" carousel: "###### Bank Offer\n Upto ₹1,570.00 discount on Axis Bank Credit Cards".
  const bank_offers = [];
  const offersAt = after.search(/#{3,6}\s*Offers/i);
  if (offersAt >= 0) {
    const ob = after.slice(offersAt, offersAt + 2500);
    const re = /#{4,6}\s*(Bank Offer|Cashback)\s*\n+\s*([^\n]+)/gi;
    let m;
    while ((m = re.exec(ob))) {
      const line = m[2].trim();
      const amt = line.match(/₹([\d,]+)/);
      if (!amt) continue;
      const bankM = line.match(/(?:on|with)\s+(?:Amazon Pay\s+)?([A-Z][A-Za-z]*)\s+Bank/);
      bank_offers.push({ bank: bankM ? bankM[1].toUpperCase() : null, amount: toInt(amt[1]),
        type: /cashback/i.test(m[1]) ? 'cashback' : 'instant', up_to: /\bup\s?to\b/i.test(line), text: line });
    }
  }
  return { ok: true, title, selling_price: selling, mrp: mrp && mrp > selling ? mrp : null, stock, bank_offers };
}

const extractors = { flipkart: extractFlipkart, amazon: extractAmazon };

// Agent-tier: one verbatim offer line -> {bank, amount, type, up_to, basis, text}, or null if no rupee
// discount can be worked out. `price` (the selling price) lets us resolve "10% up to Rs X" and
// "Effective Price: ₹E" lines exactly instead of taking a cap or an effective price as the discount.
const RUPEE = String.raw`(?:Rs\.?|₹|INR)\s?([\d,]+(?:\.\d+)?)`;
function effectivePriceOf(text) {
  const m = String(text || '').match(new RegExp(String.raw`effective price:?\s*` + RUPEE, 'i'));
  return m ? Math.round(parseFloat(m[1].replace(/,/g, ''))) : null;
}
function parseOfferLine(line, price) {
  const text = String(line || '').trim();
  let type = null;
  if (/instant discount|discount of|flat\s+(?:rs\.?|₹)?\s?[\d,]+\s+off|(?:rs\.?|₹)\s?[\d,]+\s+off/i.test(text)) type = 'instant';
  else if (/cashback|neucoins|reward/i.test(text)) type = 'cashback';
  if (!type) return null;
  const eff = effectivePriceOf(text);
  const body = text.replace(/[—–-]?\s*effective price.*$/i, ''); // the discount figure never comes from the effective price
  const pctCap = body.match(new RegExp(String.raw`(\d+(?:\.\d+)?)\s?%\s*(?:instant discount\s*)?up\s?to\s*` + RUPEE, 'i'));
  const amt = body.match(new RegExp(RUPEE, 'i'));
  let amount = null; let up_to = /\bup\s?to\b/i.test(body); let basis = null;
  if (price && eff && eff < price) { amount = price - eff; up_to = false; basis = `store's effective price ₹${eff}`; }
  else if (price && pctCap) { const cap = toInt(pctCap[2].split('.')[0]); amount = Math.min(Math.round(price * parseFloat(pctCap[1]) / 100), cap); up_to = false; basis = `${pctCap[1]}% of ${price}, cap ${cap}`; }
  else if (amt) amount = toInt(amt[1].split('.')[0]);
  if (!amount) return null; // e.g. "5% NeuCoins" or a bare percentage: not a rupee figure, not subtracted
  if (price && amount >= price * 0.5) return null; // a "discount" this big is a misread price, not an offer
  const bankM = body.match(/\b(?:on|with)\s+(?:the\s+)?((?:[A-Z][A-Za-z]+\s+){0,2}[A-Z][A-Za-z]+)\s+Bank\b/)
    || body.match(/\b(HDFC|ICICI|SBI|AXIS|Axis|KOTAK|Kotak|IDFC|BOB|RBL|AU|Yes|IndusInd|OneCard|HSBC)\b/)
    || body.match(/\b(UPI)\b/);
  return { bank: bankM ? bankM[1].toUpperCase() : null, amount, type, up_to, basis, text };
}

// Validate an agent run payload. Rule from progress.md row 9: COMPLETED does not mean success.
function extractAgentResult(run, variantOk) {
  if (!run) return { ok: false, reason: 'no response from agent run' };
  const r = run.result || run.output || null;
  const note = r && r.page_note ? String(r.page_note) : null;
  if (run.status && run.status !== 'COMPLETED') return { ok: false, reason: `agent status ${run.status}${run.error ? `: ${JSON.stringify(run.error).slice(0, 200)}` : ''}`, note };
  if (!r || typeof r !== 'object') return { ok: false, reason: 'agent completed with an empty result', note };
  const title = r.product_title ? String(r.product_title).trim() : null;
  let selling = toInt((String(r.selling_price || '').match(/[\d,]+(?:\.\d+)?/) || [''])[0].split('.')[0]);
  if (!title) return { ok: false, reason: `no product title${note ? ` — agent note: ${note.slice(0, 200)}` : ''}`, note };
  const v = variantOk(title);
  if (!v.ok) return { ok: false, title, reason: `variant mismatch: ${v.why} (${title})`, note };
  if (!selling || selling < 1000) return { ok: false, title, reason: `no usable selling price ("${r.selling_price}")${note ? ` — agent note: ${note.slice(0, 200)}` : ''}`, note };
  const mrpN = toInt((String(r.mrp || '').match(/[\d,]+/) || [''])[0]);
  const lines = Array.isArray(r.bank_offers) ? r.bank_offers.map(String) : [];
  // If the "selling price" is exactly some offer's effective price, the agent read the after-offer
  // figure. The page then charges the MRP before offers; use it and say so.
  let price_note = null;
  if (mrpN > selling && lines.some((l) => { const e = effectivePriceOf(l); return e && Math.abs(e - selling) <= 1; })) {
    price_note = `agent reported ₹${selling}, which is the price after an offer; the page charges MRP ₹${mrpN} before offers`;
    selling = mrpN;
  }
  const seen = new Set();
  const bank_offers = lines.map((l) => parseOfferLine(l, selling)).filter((o) => {
    if (!o) return false;
    const key = `${o.bank}|${o.amount}|${o.type}`;
    if (seen.has(key)) return false; seen.add(key); return true;
  });
  let stock = r.in_stock ? String(r.in_stock).trim() : 'unknown';
  if (/out of stock|sold out|notify me|unavailable/i.test(stock)) stock = 'out_of_stock';
  else if (/^[<>]?\s?\d+$/.test(stock)) stock = `in stock (${stock})`;
  return { ok: true, title, selling_price: selling, mrp: mrpN && mrpN > selling ? mrpN : null, stock, bank_offers, note, price_note, raw_offer_lines: lines.length };
}

module.exports = { makeVariantMatcher, canonicalProductUrl, extractors, toInt, parseOfferLine, extractAgentResult };
