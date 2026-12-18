const BASE = (process.env.TENOROX_API_BASE || 'https://webtrader.tenorox.com/as/api').replace(/\/$/, '')

const GROUPS = ['Forex', 'CFD', 'Metals', 'Crypto', 'Commodities', 'Indices']

let token = ''
let tokenAt = 0
let catalogCache: { at: number; body: Catalog } | null = null

export interface TxSymbol {
  symbol: string
  description: string
  group: string
  digits: number
  bid: number
  ask: number
  changePct: number
  spread: number
  contractSize: number
  leverage: number
}

export interface Catalog {
  groups: Array<{ name: string; symbols: TxSymbol[] }>
}

export interface TxBar {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

async function login(): Promise<string> {
  if (token && Date.now() - tokenAt < 6 * 60 * 60 * 1000) return token
  const loginName = (process.env.TENOROX_LOGIN || '').trim()
  const password = (process.env.TENOROX_PASSWORD || '').trim()
  if (!loginName || !password) throw new Error('TenoroX sem credencial no servidor')
  const res = await fetch(`${BASE}/Authentication/v2/token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      login: loginName,
      password,
      useLongTimeRefreshToken: true,
      clientType: 0,
      source: 3,
      phoneModel: '',
      os: 'Server',
      browser: 'MarketNow',
    }),
  })
  if (!res.ok) throw new Error(`TenoroX login ${res.status}`)
  const body = await res.json() as { result?: { token?: string } }
  const next = body.result?.token || ''
  if (!next) throw new Error('TenoroX login sem token')
  token = next
  tokenAt = Date.now()
  return token
}

async function getJson(path: string): Promise<any> {
  const access = await login()
  const res = await fetch(`${BASE}${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${access}` },
  })
  if (res.status === 401) {
    token = ''
    const retry = await login()
    const again = await fetch(`${BASE}${path}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${retry}` },
    })
    if (!again.ok) throw new Error(`TenoroX ${again.status}`)
    return again.json()
  }
  if (!res.ok) throw new Error(`TenoroX ${res.status}`)
  return res.json()
}

function mid(bid: number, ask: number) {
  if (bid > 0 && ask > 0) return (bid + ask) / 2
  return bid || ask || 0
}

export async function tenoroxCatalog(): Promise<Catalog> {
  if (catalogCache && Date.now() - catalogCache.at < 10_000) return catalogCache.body
  const [groupsBody, symbolsBody, latestBody, previousBody] = await Promise.all([
    getJson('/Trading/symbol/group'),
    getJson('/Trading/symbol'),
    getJson('/Trading/quotes/latest'),
    getJson('/Trading/quotes/previousdaylatest'),
  ])
  const groupName = new Map<number, string>()
  for (const group of groupsBody.result || []) groupName.set(group.id, group.name)
  const latest = new Map<string, { bid: number; ask: number }>()
  for (const row of latestBody.result || []) {
    latest.set(row.symbol, { bid: Number(row.bid) || 0, ask: Number(row.ask) || 0 })
  }
  const previous = new Map<string, number>()
  for (const row of previousBody.result || []) {
    previous.set(row.symbol, mid(Number(row.bid) || 0, Number(row.ask) || 0))
  }
  const grouped = new Map<string, TxSymbol[]>()
  for (const name of GROUPS) grouped.set(name, [])
  for (const row of symbolsBody.result || []) {
    const name = groupName.get(row.symbolGroup) || 'CFD'
    const quote = latest.get(row.name)
    if (!quote || (quote.bid <= 0 && quote.ask <= 0)) continue
    const digits = Number(row.digits) || 2
    const point = 10 ** -digits
    const price = mid(quote.bid, quote.ask)
    const prev = previous.get(row.name) || 0
    const changePct = prev > 0 ? ((price - prev) / prev) * 100 : 0
    const list = grouped.get(name) || []
    list.push({
      symbol: row.name,
      description: row.description || row.displayName || row.name,
      group: name,
      digits,
      bid: quote.bid,
      ask: quote.ask,
      changePct,
      spread: point > 0 ? Math.max(0, Math.round((quote.ask - quote.bid) / point)) : 0,
      contractSize: Number(row.contractSize) || (name === 'Forex' ? 100000 : 1),
      leverage: Number(row.leverage) || (name === 'Forex' ? 200 : 20),
    })
    grouped.set(name, list)
  }
  const body: Catalog = {
    groups: GROUPS.map((name) => ({
      name,
      symbols: (grouped.get(name) || []).sort((a, b) => a.symbol.localeCompare(b.symbol)),
    })),
  }
  catalogCache = { at: Date.now(), body }
  return body
}

export async function tenoroxBars(symbol: string, period: number, count: number): Promise<TxBar[]> {
  const safeCount = Math.min(200, Math.max(20, count || 80))
  const endDate = encodeURIComponent(new Date().toISOString())
  const body = await getJson(
    `/Trading/charts/bycount?symbol=${encodeURIComponent(symbol)}&period=${period}&count=${safeCount}&endDate=${endDate}`,
  )
  const rows = (body.result || []) as Array<Record<string, number | string>>
  return rows.map((row) => ({
    time: String(row.date),
    open: Number(row.openBid) || Number(row.openAsk) || 0,
    high: Number(row.highBid) || Number(row.highAsk) || 0,
    low: Number(row.lowBid) || Number(row.lowAsk) || 0,
    close: Number(row.closeBid) || Number(row.closeAsk) || 0,
    volume: Number(row.volume) || 0,
  })).filter((bar) => bar.close > 0).sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
}
