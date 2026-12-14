# NEXORA AI — Gadget Price Checker

**What does a phone *really* cost?** NEXORA reads the price **and every bank offer** for the same phone
across **Amazon, Flipkart, Croma and Reliance Digital** and works out the *landed price*: what you actually
pay after the best instant discount, and what you pay with **your** card.

Built in one day for the **TinyFish × GDG on Campus VIT Vellore Build Day**, bounty track **2: Gadget Price
Checker**. It ships as a Windows desktop app (portable `.exe`).

## How it works: a cost-aware TinyFish cascade

Every store starts with the cheapest tool and only moves up when there's evidence the cheap one failed:

| Step | TinyFish tool | Cost | Used for |
|---|---|---|---|
| 1 | `tinyfish search` | free | find the real product page (URLs are never guessed) |
| 2 | `tinyfish fetch content get` | free | read price, MRP, stock, offers on Amazon and Flipkart |
| 3 | `tinyfish agent run --browser-profile stealth` | ~$0.016/step | Croma and Reliance, which hide prices and offers behind JS, pincode prompts and modals |

Then it does the arithmetic and shows its working on every card (`84999 − 8500 (UPI) = 76499`).

**Rules we hold to**

- **Variant pinning.** Titles are checked against the exact model and storage, and S25 Ultra/+/Edge/FE,
  iPhone 16 Pro/Plus/16e, OnePlus 13R/13s, AppleCare bundles, combos and refurbished listings are rejected.
- **"COMPLETED" isn't success.** Agent output is validated: a missing title, wrong variant, no price or an
  out-of-stock item fails the row instead of showing a wrong number.
- **Numbers come only from verbatim offer lines** the agent copied from the page, never from its own
  summary. If the agent reports an after-offer price as the selling price, we detect it and correct it to
  the MRP, with a visible note.
- **Only instant discounts are subtracted.** Cashback is listed but not deducted; "up to" offers are flagged.
- **Receipts.** Every row links to the store page and, for agent rows, the TinyFish run
  (`agent.tinyfish.ai/runs/<id>`). Raw TinyFish output is saved to `out/raw/`.
- **Replay mode.** Paid agent runs are saved and can be re-read for free, clearly labelled as replays.

## Inputs

Chosen in the app (or as CLI flags):

- **Phone:** Samsung Galaxy S25 12/256 · Apple iPhone 16 128GB · OnePlus 13 12/256 (presets in `sites.json`)
- **My card:** HDFC · ICICI · SBI · AXIS · KOTAK
- **Pincode:** any 6-digit pincode, which the browser agent enters on Croma and Reliance
- **Agent mode** for Croma + Reliance: replay saved run (free) · live agents (~$0.50) · skip

## Results from live runs (14 Dec 2026)

Samsung Galaxy S25 12GB/256GB, pincode 400001:

| Store | Price | Best offer | You pay |
|---|---|---|---|
| Amazon | ₹62,800 | Axis, up to ₹1,570 | **₹61,230** |
| Croma | ₹80,999 | Axis ₹14,000 | ₹66,999 *(agent, 14 steps)* |
| Reliance Digital | ₹84,999 | UPI 10% → ₹8,500 | ₹76,499 *(agent, 16 steps)* |
| Flipkart | ₹91,499 | bank offer ₹4,000 | ₹87,499 |

Apple iPhone 16 128GB (free tier): Flipkart ₹69,900 − ₹3,495 = ₹66,405; Amazon ₹76,990 − Axis ₹1,924 = ₹75,066.
OnePlus 13 12/256: Flipkart ₹58,230 − ₹2,912 = ₹55,318; Amazon listing currently unavailable, so it's correctly skipped.

Prices move; these are what the stores showed at the time of the run.

## Run it

Needs Node 20+ and the TinyFish CLI, installed and logged in (`npm i -g @tiny-fish/cli`). Your API key stays in the
CLI's own config or environment and is **never** stored in this repo.

```powershell
npm install
npm --prefix nexora-ai install
npm start                 # builds the UI and opens the desktop app
npm run dist              # builds dist/GadgetPriceChecker-<version>.exe (portable)
```

Pipeline only (writes `out/prices.json` + `out/raw/*`):

```powershell
node src/lookup.js out --product=iphone-16-128 --card=AXIS --pincode=632014 --paid=replay
```

`--paid` is `off` by default, so nothing spends money by accident.

## Project layout

| Path | What |
|---|---|
| `sites.json` | products, cards, defaults, per-store tier, agent goal templates, output schema |
| `src/tinyfish.js` | TinyFish CLI wrapper: `search`, `fetchContent`, `agentRun` |
| `src/extract.js` | Flipkart / Amazon extractors, variant matcher, offer-line parser, agent result validation |
| `src/lookup.js` | the cascade, landed-price maths, replay; writes `prices.json` |
| `CONTRACT.md` | the JSON contract between the pipeline and the UI |
| `app/` | Electron main process + preload bridge (sandboxed, context-isolated, strict CSP) |
| `nexora-ai/` | the NEXORA React front end (Vite + Tailwind + framer-motion) |
| `fixtures/` | saved agent runs (for free replay) and a sample `prices.json` |

## Known limits

- Bank offer T&Cs (minimum spend, card type) aren't opened; the landed price assumes you're eligible.
- Flipkart often doesn't name the bank for its headline offer ("card not named").
- Flipkart and Amazon are read without a pincode; the pincode applies to the agent stores.
- The portable exe unpacks itself on launch (~12 s before the window appears).

## Team

- **Sashwiin**: TinyFish pipeline, extraction and validation, Electron packaging
- **Sanjitha**: NEXORA front end and design
