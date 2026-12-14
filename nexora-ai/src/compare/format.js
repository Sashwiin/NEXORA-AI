export const inr = (n) => (n == null ? '—' : '₹' + Number(n).toLocaleString('en-IN'))

export function fmtTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

// Amazon titles carry a marketing tail after "|".
export const shortTitle = (t) => (t ? t.split('|')[0].trim() : null)

export const STATUS_TEXT = {
  needs_escalation: 'Needs browser agent',
  not_run: 'Not run yet',
  failed: 'Failed',
}

export function bestInstant(offer) {
  return (offer.bank_offers || []).filter((b) => b.type === 'instant').sort((a, b) => b.amount - a.amount)[0] || null
}
