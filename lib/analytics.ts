/** Events for Google Tag Manager. Names and shape follow GA4's ecommerce events. */

type Item = { item_id: string; item_name: string; quantity: number }

const STARTED = "tr_checkout_started"
const SENT = "tr_purchase_sent"
const DAY = 86_400_000

function push(data: Record<string, unknown>) {
  const w = window as unknown as { dataLayer?: unknown[] }
  w.dataLayer = w.dataLayer || []
  w.dataLayer.push(data)
}

/** Call just before sending the customer to the payment page. `value` is what they pay now. */
export function trackBeginCheckout(value: number, items: Item[]) {
  try {
    localStorage.setItem(STARTED, String(Date.now()))
  } catch {}
  push({ ecommerce: null })
  push({ event: "begin_checkout", ecommerce: { currency: "INR", value, items } })
}

/**
 * Sent once per payment, and only in the browser that started the checkout: receipts are also
 * opened later from messages, and those visits are not new sales.
 */
export function trackPurchase(transactionId: string, value: number, items: Item[]) {
  try {
    const started = Number(localStorage.getItem(STARTED))
    if (!started || Date.now() - started > DAY || localStorage.getItem(SENT) === transactionId) return
    localStorage.setItem(SENT, transactionId)
    localStorage.removeItem(STARTED)
  } catch {
    return
  }
  push({ ecommerce: null })
  push({ event: "purchase", ecommerce: { transaction_id: transactionId, currency: "INR", value, items } })
}

export type { Item as TrackedItem }
