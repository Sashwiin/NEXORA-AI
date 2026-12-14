import { ExternalLink, Crown } from 'lucide-react'
import { inr, fmtTime, shortTitle, STATUS_TEXT, bestInstant } from './format'
import { openExternal } from './bridge'

function Link({ url, children }) {
  return (
    <button
      type="button"
      onClick={() => openExternal(url)}
      className="inline-flex items-center gap-1 text-[#7FA8FF] hover:text-[#D7FF38] transition"
    >
      {children} <ExternalLink size={11} />
    </button>
  )
}

function HowWeGotIt({ x }) {
  if (!x) return null
  let label = 'FREE FETCH'
  let cls = 'text-[#D7FF38] border-[#D7FF38]/40'
  if (x.tier === 'paid' && x.replayed_from) {
    label = `REPLAYED AGENT RUN${x.original_steps ? ` · ${x.original_steps} STEPS THEN` : ''}`
    cls = 'text-gray-400 border-white/20 border-dashed'
  } else if (x.tier === 'paid') {
    label = `BROWSER AGENT${x.steps ? ` · ${x.steps} STEPS` : ''}`
    cls = 'text-[#7FA8FF] border-[#155EEF]/60'
  }
  return (
    <span className={`inline-block border rounded-full px-3 py-1 text-[9px] tracking-[0.18em] ${cls}`}>{label}{x.pincode ? ` · PIN ${x.pincode}` : ''}</span>
  )
}

export default function StoreCard({ offer: o, cheapest, card }) {
  const ok = o.status === 'ok'
  const best = bestInstant(o)
  const cash = (o.bank_offers || []).filter((b) => b.type === 'cashback')
  const x = o.extraction || {}

  return (
    <article
      className={`relative flex flex-col rounded-2xl border p-6 transition ${
        cheapest
          ? 'border-[#D7FF38]/70 bg-[#D7FF38]/[0.04] shadow-[0_0_45px_rgba(215,255,56,0.10)]'
          : 'border-white/10 bg-[#0A0F1C] hover:border-[#155EEF]/60'
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">{o.label}</h3>
          {!ok && <p className="text-[10px] tracking-[0.2em] text-amber-300 mt-1 uppercase">{STATUS_TEXT[o.status] || o.status}</p>}
        </div>
        {cheapest && (
          <span className="flex items-center gap-1 rounded-full bg-[#D7FF38] text-[#030509] px-3 py-1 text-[9px] font-extrabold tracking-[0.18em]">
            <Crown size={11} /> CHEAPEST
          </span>
        )}
      </header>

      <p className={`mt-3 text-sm leading-6 ${ok ? 'text-gray-300' : 'text-gray-500'}`}>
        {o.variant_title ? shortTitle(o.variant_title) : o.reason || '—'}
      </p>
      {o.stock && <p className="text-[11px] text-gray-500 mt-1">{o.stock}</p>}

      <div className="mt-6">
        <p className="text-[10px] tracking-[0.25em] text-gray-500">YOU PAY</p>
        <p className={`text-4xl font-semibold tracking-tight mt-1 tabular-nums ${cheapest ? 'text-[#D7FF38]' : 'text-white'}`}>
          {inr(o.landed_price)}
        </p>
        {ok && o.arithmetic && <p className="font-mono text-[11px] text-gray-500 mt-1">{o.arithmetic}</p>}
        {ok && o.price_note && <p className="text-[11px] text-amber-300/80 mt-1">Price check: {o.price_note}</p>}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="text-[10px] tracking-[0.2em] text-gray-500">SELLING</dt>
          <dd className="tabular-nums">
            {inr(o.selling_price)}
            {o.mrp && <span className="block text-[11px] text-gray-500 line-through">MRP {inr(o.mrp)}</span>}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] tracking-[0.2em] text-gray-500">WITH {String(card).toUpperCase()}</dt>
          <dd className="tabular-nums">
            {inr(o.landed_with_my_card)}
            {ok && o.arithmetic_my_card && <span className="block font-mono text-[10px] text-gray-500">{o.arithmetic_my_card}</span>}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[10px] tracking-[0.2em] text-gray-500">BEST BANK OFFER</dt>
          <dd title={(o.bank_offers || []).map((b) => b.text).join('\n')}>
            {best ? (
              <>
                <span className="font-semibold">{best.up_to ? 'Up to ' : ''}{inr(best.amount)} off</span>
                <span className="text-gray-400"> · {best.bank || 'card not named'}</span>
              </>
            ) : (
              <span className="text-gray-500">{ok ? 'None found on page' : '—'}</span>
            )}
            {cash.map((c, i) => (
              <span key={i} className="block text-[11px] text-gray-500 mt-1">
                + {c.up_to ? 'up to ' : ''}{inr(c.amount)} cashback ({c.bank || 'card'}), not deducted
              </span>
            ))}
          </dd>
        </div>
      </dl>

      <footer className="mt-auto pt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-gray-500" title={x.agent_note ? `Agent note (not used for numbers): ${x.agent_note}` : undefined}>
        <HowWeGotIt x={x} />
        {o.url && <Link url={o.url}>store page</Link>}
        {x.run_url && <Link url={x.run_url}>agent run</Link>}
        {x.at && <span>{x.replayed_from ? 'read ' : ''}{fmtTime(x.at)}</span>}
      </footer>
    </article>
  )
}
