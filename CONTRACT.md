# prices.json — the file contract between pipeline and page

Agreed at 0:00. The pipeline (`src/lookup.js`, Sashwiin) writes it; the page (`app/renderer.js`, Sanjitha)
only reads it. Change a field here first, then on both sides.

Location: `out/prices.json` in dev, `%APPDATA%\Gadget Price Checker\out\prices.json` in the packaged exe.
A real example: `fixtures/prices.sample.json`.

```jsonc
{
  "schema_version": 2,          // 2 added product_id, label, pincode (inputs chosen in the app)
  "query": {
    "product_id": "galaxy-s25-256",              // one of sites.json "products"
    "label": "Samsung Galaxy S25 · 12GB · 256GB",
    "model": "Samsung Galaxy S25", "storage": "256GB", "ram": "12GB" | null,
    "card": "HDFC",                              // the user's card: drives landed_with_my_card
    "pincode": "400001"                          // sent to the browser agent (Croma, Reliance); a replay keeps the old run's pincode
  },
  "run": {
    "source": "live" | "sample",
    "paid_mode": "live" | "replay" | "off",   // what the Croma + Reliance dropdown was set to
    "started_at": "ISO", "finished_at": "ISO",
    "paid_steps": 0,            // sum of agent steps across sites
    "cost_usd": 0.0,            // paid_steps * 0.016
    "note": "optional, sample only"
  },
  "offers": [                   // always one entry per site in sites.json, in config order
    {
      "site": "flipkart",       // id from sites.json
      "label": "Flipkart",
      "status": "ok" | "needs_escalation" | "not_run" | "failed",
      "reason": null | "why it is not ok, human readable",
      "url": "canonical product page" | null,
      "variant_title": "exact title from the page" | null,
      "selling_price": 91499 | null,       // integer rupees
      "mrp": 114999 | null,
      "stock": "available" | "N left" | "buy box shown" | "unknown" | ">10 available" | null,
      "bank_offers": [
        {
          "bank": "AXIS" | null,           // null = page did not name the card
          "amount": 1570,                  // integer rupees
          "type": "instant" | "cashback",  // only instant reduces the landed price
          "up_to": true,                   // amount is a stated maximum
          "basis": "10% of 84999, cap 10000" | null, // how the amount was worked out when the line gave a % or an effective price
          "text": "verbatim line from the page"
        }
      ],
      "landed_price": 87499 | null,        // selling - best instant offer (any card)
      "arithmetic": "91499 - 4000 (bank not named)",
      "landed_with_my_card": 91499 | null, // selling - best instant offer for query.card
      "arithmetic_my_card": "91499 (no instant bank offer)",
      "price_note": null | "agent reported ₹76499, which is the price after an offer; ...", // set when the agent's price was corrected to the pre-offer MRP
      "extraction": {
        "method": "search+fetch" | "agent_stealth",
        "tier": "free" | "paid",
        "steps": 0, "cost_usd": 0,
        "run_url": "https://agent.tinyfish.ai/runs/..." | null,
        "at": "ISO" | null,
        "attempts": [ { "url": "...", "outcome": "ok" | "out of stock (no price shown)" | "..." } ],
        // agent rows only:
        "replayed_from": "croma.agent.json" | null,  // set = this is a saved run re-read for free; label it "replayed"
        "original_steps": 14,                         // steps the original run took (cost shown is 0 on replay)
        "agent_note": "agent's own summary",          // display only; never use it for numbers
        "pincode": "632014" | null                    // pincode the agent run used
      }
    }
  ],
  "cheapest": "amazon" | null    // site id with the lowest landed_price among status "ok"
}
```

Rules the page relies on:

- Numbers are integers in rupees, never strings. Missing = `null`, never `0`.
- `status != "ok"` rows still render (with `reason`) so the table always shows four stores.
- Cashback is listed but never subtracted. "Up to" amounts are subtracted at face value and flagged.
- `raw/` next to `prices.json` holds the untouched TinyFish output for every search, fetch and run — the receipts.
