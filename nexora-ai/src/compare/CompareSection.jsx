import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Search, Loader2, ChevronDown } from 'lucide-react'
import StoreCard from './StoreCard'
import { latest, loadSample, runLookup, onLog, inExe, options } from './bridge'
import { inr, fmtTime } from './format'

function SourceBadge({ origin, savedAt, note, paidMode }) {
  const replayTag = paidMode === 'replay' ? ' · CROMA + RELIANCE REPLAYED' : paidMode === 'off' ? ' · CROMA + RELIANCE SKIPPED' : ''
  const styles = {
    live: 'text-[#D7FF38] border-[#D7FF38]/60',
    cached: 'text-amber-300 border-amber-300/50',
    sample: 'text-gray-400 border-white/20 border-dashed',
  }
  const text = {
    live: `LIVE RUN · ${fmtTime(savedAt)}`,
    cached: `CACHED RUN · SAVED ${fmtTime(savedAt)}`,
    sample: 'SAMPLE DATA · REAL READINGS, MIXED RUNS',
  }
  return (
    <span title={note || ''} className={`border rounded-full px-4 py-2 text-[10px] tracking-[0.2em] ${styles[origin] || styles.sample}`}>
      {text[origin] || text.sample}{origin !== 'sample' ? replayTag : ''}
    </span>
  )
}

function Summary({ data }) {
  const ok = data.offers.filter((o) => o.status === 'ok' && o.landed_price != null).sort((a, b) => a.landed_price - b.landed_price)
  if (!ok.length) return <p className="text-3xl text-gray-400">No store priced yet. Run a lookup.</p>
  const best = ok[0]
  const worst = ok[ok.length - 1]
  return (
    <div>
      <p className="text-[10px] tracking-[0.3em] text-gray-500">CHEAPEST LANDED PRICE</p>
      <p className="mt-3 text-6xl md:text-7xl font-medium tracking-tight tabular-nums">
        {inr(best.landed_price)}
        <span className="font-serif italic text-[#D7FF38] text-4xl md:text-5xl ml-4">on {best.label}</span>
      </p>
      {ok.length > 1 && (
        <p className="mt-4 text-gray-400 text-sm">
          The same model and storage costs <span className="text-white font-semibold">{inr(worst.landed_price)}</span> on {worst.label}:{' '}
          <span className="text-white font-semibold">{inr(worst.landed_price - best.landed_price)}</span> more.
        </p>
      )}
    </div>
  )
}

const selectCls = 'appearance-none bg-[#030509] border border-white/15 rounded-full pl-4 pr-9 py-3 text-[11px] tracking-normal text-white outline-none focus:border-[#D7FF38] disabled:opacity-60'

function Pick({ label, value, onChange, disabled, children, grow }) {
  return (
    <label className={`flex items-center gap-2 text-[10px] tracking-[0.2em] text-gray-400 ${grow ? 'flex-1 min-w-[220px]' : 'shrink-0'}`}>
      {label}
      <span className={`relative ${grow ? 'flex-1' : ''}`}>
        <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={`${selectCls} ${grow ? 'w-full text-sm' : ''}`}>
          {children}
        </select>
        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400" />
      </span>
    </label>
  )
}

export default function CompareSection() {
  const [result, setResult] = useState(null)
  const [paid, setPaid] = useState('replay')
  const [product, setProduct] = useState(options.defaults.product)
  const [card, setCard] = useState(options.defaults.card)
  const [pincode, setPincode] = useState(options.defaults.pincode)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)
  const [log, setLog] = useState([])
  const [showLog, setShowLog] = useState(false)
  const logRef = useRef(null)

  useEffect(() => {
    latest().then((r) => {
      setResult(r)
      // Start the inputs from whatever the shown result was run with.
      const q = r && r.data && r.data.query
      if (q && q.product_id) { setProduct(q.product_id); setCard(q.card); if (q.pincode) setPincode(q.pincode) }
    })
    return onLog((line) => setLog((l) => [...l, line]))
  }, [])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [log])

  async function investigate() {
    setRunning(true); setError(null); setLog([]); setShowLog(true)
    const res = await runLookup({ paid, product, card, pincode })
    setRunning(false)
    if (res.error) { setError(res.error); return }
    setResult(res)
  }

  const data = result && result.data
  const shownCard = (data && data.query.card) || 'my card'
  const pinOk = /^[1-9]\d{5}$/.test(pincode)
  const order = data ? [...data.offers].sort((a, b) => (a.landed_price ?? Infinity) - (b.landed_price ?? Infinity)) : []
  const fetches = data ? data.offers.reduce((n, o) => n + ((o.extraction && o.extraction.attempts) ? o.extraction.attempts.length : 0), 0) : 0

  return (
    <section id="search" className="relative px-6 md:px-16 py-32 overflow-hidden">
      <div className="absolute right-0 top-20 w-[400px] h-[400px] bg-[#155EEF]/20 blur-[140px] rounded-full" />

      <div className="relative z-10">
        <p className="text-[#D7FF38] text-xs tracking-[0.35em] mb-7">YOUR NEXT PURCHASE STARTS HERE</p>

        <h2 className="text-5xl md:text-7xl leading-tight">
          What does it
          <br />
          <span className="font-serif italic text-[#D7FF38]">really cost?</span>
        </h2>

        <p className="text-gray-400 mt-7 max-w-xl leading-7 text-sm">
          Pick a phone, your card and your pincode. NEXORA reads each of four stores' price and every bank offer
          (a browser agent for stores that hide them) and works out what you actually pay.
        </p>

        {/* QUERY BAR — product, card, pincode, agent mode */}
        <div className="mt-12 max-w-5xl rounded-[28px] bg-[#0A0F1C] border border-[#155EEF]/40 shadow-[0_0_35px_rgba(21,94,239,0.12)] p-3">
          <div className="flex flex-wrap md:flex-nowrap items-center gap-3">
            <Search className="ml-4 text-[#D7FF38] shrink-0" size={21} />
            <Pick label="PHONE" value={product} onChange={setProduct} disabled={running} grow>
              {options.products.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Pick>
            <button
              type="button"
              onClick={investigate}
              disabled={running || !pinOk}
              className="bg-[#D7FF38] text-[#030509] rounded-full px-7 py-4 text-xs font-extrabold hover:scale-105 transition disabled:opacity-60 disabled:hover:scale-100 flex items-center gap-2 shrink-0"
            >
              {running ? <><Loader2 size={15} className="animate-spin" /> INVESTIGATING…</> : <>INVESTIGATE <ArrowUpRight size={15} /></>}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-3 pl-4">
            <Pick label="MY CARD" value={card} onChange={setCard} disabled={running}>
              {options.cards.map((c) => <option key={c} value={c}>{c}</option>)}
            </Pick>
            <label className="flex items-center gap-2 text-[10px] tracking-[0.2em] text-gray-400 shrink-0">
              PINCODE
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={running}
                inputMode="numeric"
                aria-invalid={!pinOk}
                className={`w-28 bg-[#030509] border rounded-full px-4 py-3 text-[11px] tracking-normal text-white outline-none focus:border-[#D7FF38] ${pinOk ? 'border-white/15' : 'border-red-400/70'}`}
              />
            </label>
            <Pick label="CROMA + RELIANCE" value={paid} onChange={setPaid} disabled={running}>
              <option value="replay">Replay saved runs (free)</option>
              <option value="live">Live agents (~$0.50)</option>
              <option value="off">Skip</option>
            </Pick>
          </div>
          <p className="pl-4 mt-3 text-[11px] text-gray-500">
            {!pinOk ? 'Pincode must be 6 digits.' : paid === 'replay'
              ? 'Replay re-reads the last saved agent run for this phone (pincode as it was then). Card changes apply for free.'
              : paid === 'live' ? 'Live sends a browser agent to Croma and Reliance with this pincode. Takes a few minutes.'
              : 'Only Amazon and Flipkart are read (free).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 mt-7">
          {result && <SourceBadge origin={result.origin} savedAt={result.saved_at} note={data && data.run && data.run.note} paidMode={data && data.run && data.run.paid_mode} />}
          {data && (
            <span className="font-mono text-[11px] text-gray-400">
              This data cost {data.run.paid_steps} paid agent steps ≈ ${Number(data.run.cost_usd).toFixed(3)} · {fetches} free page fetches
            </span>
          )}
          {result && result.origin !== 'sample' && (
            <button type="button" onClick={() => loadSample().then(setResult)} className="text-[10px] tracking-[0.2em] text-gray-500 hover:text-white">
              SHOW SAMPLE
            </button>
          )}
        </div>

        {error && (
          <p className="mt-6 max-w-3xl rounded-2xl border border-red-400/40 bg-red-500/10 px-5 py-4 text-sm text-red-200">
            Lookup failed: {error}
          </p>
        )}

        {/* RESULTS */}
        {data ? (
          <div className={`mt-16 transition ${running ? 'opacity-40' : ''}`}>
            <p className="mb-6 text-[10px] tracking-[0.3em] text-gray-500">
              RESULTS FOR {(data.query.label || data.query.model || '').toUpperCase()} · CARD {shownCard}{data.query.pincode ? ` · PINCODE ${data.query.pincode}` : ''}
            </p>
            <Summary data={data} />
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5 mt-10">
              {order.map((o) => (
                <StoreCard key={o.site} offer={o} cheapest={o.site === data.cheapest} card={shownCard} />
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-16 text-gray-500">Loading…</p>
        )}

        {/* RUN LOG */}
        {(log.length > 0 || running) && (
          <div className="mt-10 max-w-4xl">
            <button type="button" onClick={() => setShowLog((s) => !s)} className="text-[10px] tracking-[0.25em] text-gray-500 hover:text-white">
              {showLog ? 'HIDE' : 'SHOW'} RUN LOG ({log.length})
            </button>
            {showLog && (
              <pre ref={logRef} className="mt-3 max-h-56 overflow-auto rounded-2xl border border-white/10 bg-[#05070D] p-4 font-mono text-[11px] leading-5 text-gray-400 whitespace-pre-wrap">
                {log.join('\n')}
              </pre>
            )}
          </div>
        )}

        <p className="mt-10 max-w-3xl text-[11px] leading-6 text-gray-600">
          Prices and offers are read from each store at the time shown. Bank offers carry T&amp;Cs (minimum spend, card type)
          that were not opened; "up to" amounts are the stated maximum. Cashback is listed but not subtracted.
          {!inExe && ' Browser preview: showing sample data; live lookups run inside the desktop app.'}
        </p>
      </div>
    </section>
  )
}
