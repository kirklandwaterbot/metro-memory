// Strict monthly cap on SerpApi searches.
//
// The SerpApi plan allows 250 searches per month. Every SerpApi search made by
// Metro Memory goes through `allowSearch()` first, which:
//
//   1. Asks SerpApi's Account API how many searches the key has already used in
//      the current billing month. That call is free (it does not count toward the
//      quota), and it counts every search on the key, so local runs and the GitHub
//      Action share one limit.
//   2. Refuses the search if it would take usage past the cap. The cap is 250 and
//      can only be lowered (SERPAPI_MONTHLY_CAP), never raised.
//   3. Keeps a small safety reserve (default 5) so usage counters that lag a
//      little, or two runs at the same moment, still can't push past 250.
//   4. Paces the rest of the month: one run may only use its share of what is
//      left until the plan renews, so the cap isn't spent in the first few days.
//   5. Fails closed: if usage can't be checked, no search is made.
//
// Env (all optional):
//   SERPAPI_MONTHLY_CAP      lower the cap below 250 (values above 250 are ignored)
//   SERPAPI_SAFETY_RESERVE   searches held back under the cap (default 5, 0–50)
//   SERPAPI_NO_PACING=1      let one run use everything left under the cap

const { fetchWithTimeout } = require('./http')

const HARD_CAP = 250
const DEFAULT_RESERVE = 5

function intEnv(name) {
  const raw = process.env[name]
  if (raw === undefined || String(raw).trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? Math.floor(n) : null
}

function monthlyCap() {
  const requested = intEnv('SERPAPI_MONTHLY_CAP')
  if (requested === null || requested < 0) return HARD_CAP
  return Math.min(requested, HARD_CAP)
}

function safetyReserve() {
  const requested = intEnv('SERPAPI_SAFETY_RESERVE')
  if (requested === null || requested < 0) return DEFAULT_RESERVE
  return Math.min(requested, 50)
}

function num(v) {
  const n = Number(v)
  return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? n : null
}

// Whole days from `today` (YYYY-MM-DD) until `renewal` (YYYY-MM-DD), at least 1.
// Without a renewal date, counts to the end of the calendar month.
function daysLeft(renewal, today) {
  const start = Date.parse(`${today}T00:00:00Z`)
  let end = typeof renewal === 'string' ? Date.parse(`${renewal.slice(0, 10)}T00:00:00Z`) : NaN
  if (!Number.isFinite(end)) {
    const d = new Date(start)
    end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
  }
  return Math.max(1, Math.round((end - start) / 86400000))
}

async function fetchAccount(apiKey) {
  const params = new URLSearchParams({ api_key: apiKey })
  const res = await fetchWithTimeout(`https://serpapi.com/account.json?${params}`, {}, 15000)
  if (!res.ok) throw new Error(`account check failed (HTTP ${res.status})`)
  const data = await res.json().catch(() => null)
  if (!data || num(data.this_month_usage) === null) throw new Error('account check returned no usage count')
  return data
}

class SerpBudget {
  constructor(apiKey, { today, fetchAccountImpl } = {}) {
    this.apiKey = apiKey
    this.today = today || new Date().toISOString().slice(0, 10)
    this.fetchAccount = fetchAccountImpl || fetchAccount
    this.cap = monthlyCap()
    this.reserve = safetyReserve()
    this.pacing = process.env.SERPAPI_NO_PACING !== '1'
    this.spent = 0 // searches this run has sent
    this.startUsage = null // account usage at the first check
    this.lastUsage = null
    this.runAllowance = null
    this.blockedReason = null
  }

  /** Returns true if one more SerpApi search may be sent, and counts it. */
  async allowSearch() {
    if (this.blockedReason) return false
    if (!this.apiKey) return this.block('no SERPAPI_API_KEY')

    let account
    try {
      account = await this.fetchAccount(this.apiKey)
    } catch (error) {
      return this.block(`could not verify SerpApi usage (${error.message}); searching is off for this run`)
    }

    const remoteUsage = num(account.this_month_usage)
    if (this.startUsage === null) this.startUsage = remoteUsage
    // Never trust a count lower than what this run alone has already sent.
    const used = Math.max(remoteUsage, this.startUsage + this.spent)
    this.lastUsage = used

    let cap = this.cap
    const planLimit = num(account.searches_per_month)
    if (planLimit !== null && planLimit > 0) cap = Math.min(cap, planLimit)
    const limit = Math.max(0, cap - this.reserve)

    let remaining = limit - used
    const planLeft = num(account.plan_searches_left)
    if (planLeft !== null) remaining = Math.min(remaining, planLeft - this.reserve)

    if (remaining <= 0) {
      return this.block(`monthly SerpApi cap reached (${used} used, stopping at ${limit} of ${cap})`)
    }

    if (this.runAllowance === null) {
      const days = daysLeft(account.plan_renewal_date, this.today)
      this.renewal = account.plan_renewal_date || null
      this.runAllowance = this.pacing ? Math.ceil(remaining / days) : remaining
    }
    if (this.spent >= this.runAllowance) {
      return this.block(`this run's share of the monthly SerpApi budget is used (${this.spent} searches)`)
    }

    this.spent += 1
    return true
  }

  block(reason) {
    if (!this.blockedReason) {
      this.blockedReason = reason
      console.error(`[upcoming] SerpApi: ${reason}`)
    }
    return false
  }

  get exhausted() {
    return Boolean(this.blockedReason)
  }

  summary() {
    const parts = [`SerpApi searches this run: ${this.spent}`]
    if (this.startUsage !== null) {
      parts.push(`month usage ~${this.startUsage + this.spent} of ${this.cap} (hard cap, ${this.reserve} held in reserve)`)
    }
    if (this.blockedReason) parts.push(`stopped: ${this.blockedReason}`)
    return parts.join('; ')
  }
}

let shared = null
function getSerpBudget(apiKey) {
  if (!shared || shared.apiKey !== apiKey) shared = new SerpBudget(apiKey)
  return shared
}

module.exports = { SerpBudget, getSerpBudget, HARD_CAP, monthlyCap, daysLeft }
