import { prisma } from '../../config/prisma'
import { logger } from '../../config/logger'

// Cotação da TenoroX (webtrader): login em /Authentication/v2/token e
// leitura de /Trading/quotes/latest. O payload traz symbol, bid, ask e date.
// Não traz market cap; esse campo continua vindo das outras fontes.

interface TenoroxQuote {
  symbol: string
  price?: number
  bid?: number
  ask?: number
  marketCap?: number
  changePct?: number
}

const ALIAS: Record<string, string> = {
  AAPL: 'APPLE',
  GOOGL: 'GOOGLE',
  GOOG: 'GOOGLE',
  BTC: 'BTCUSD',
  ETH: 'ETHUSD',
  SOL: 'SOLUSD',
  XRP: 'XRPUSD',
  BNB: 'BNBUSD',
  ADA: 'ADAUSD',
}

let cachedToken = ''
let cachedTokenAt = 0

function normSymbol(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value.replace(/[$,\s]/g, ''))
    if (Number.isFinite(n)) return n
  }
  return undefined
}

function readQuote(raw: any): TenoroxQuote | null {
  if (!raw || typeof raw !== 'object') return null
  const symbol = String(raw.symbol || raw.ticker || raw.instrument || raw.name || raw.pair || '').trim()
  if (!symbol) return null
  const bid = asNumber(raw.bid)
  const ask = asNumber(raw.ask)
  const mid = bid != null && ask != null ? (bid + ask) / 2 : asNumber(raw.price ?? raw.last ?? raw.mid)
  return {
    symbol,
    price: mid,
    bid,
    ask,
    marketCap: asNumber(raw.marketCap ?? raw.market_cap ?? raw.mktCap ?? raw.capitalization),
    changePct: asNumber(raw.changePct ?? raw.changePercent ?? raw.change_pct ?? raw.change),
  }
}

function collectQuotes(payload: any): TenoroxQuote[] {
  if (!payload) return []
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.result)
      ? payload.result
      : Array.isArray(payload.quotes)
        ? payload.quotes
        : Array.isArray(payload.data)
          ? payload.data
          : Array.isArray(payload.symbols)
            ? payload.symbols
            : null
  if (rows) return rows.map(readQuote).filter(Boolean) as TenoroxQuote[]
  if (payload.data && typeof payload.data === 'object') {
    return Object.entries(payload.data)
      .map(([symbol, row]) => readQuote({ symbol, ...(row as object) }))
      .filter(Boolean) as TenoroxQuote[]
  }
  return []
}

function apiBase(): string {
  return (process.env.TENOROX_API_BASE || 'https://webtrader.tenorox.com/as/api').replace(/\/$/, '')
}

async function readJson(url: string, headers: Record<string, string>): Promise<any | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal })
    if (!res.ok) {
      logger.warn(`[tenorox] HTTP ${res.status} em ${url}`)
      return null
    }
    return await res.json()
  } catch (err: any) {
    logger.warn(`[tenorox] falha ao ler ${url}: ${err?.message || err}`)
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function loginTenorox(): Promise<string> {
  const login = (process.env.TENOROX_LOGIN || '').trim()
  const password = (process.env.TENOROX_PASSWORD || '').trim()
  if (!login || !password) return ''
  if (cachedToken && Date.now() - cachedTokenAt < 6 * 60 * 60 * 1000) return cachedToken
  return postLogin(login, password)
}

async function postLogin(login: string, password: string): Promise<string> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 15000)
  try {
    const res = await fetch(`${apiBase()}/Authentication/v2/token`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        login,
        password,
        useLongTimeRefreshToken: true,
        clientType: 0,
        source: 3,
        phoneModel: '',
        os: 'Server',
        browser: 'MarketNow',
      }),
      signal: ctrl.signal,
    })
    if (!res.ok) {
      logger.warn(`[tenorox] login HTTP ${res.status}`)
      return ''
    }
    const body = await res.json() as { result?: { token?: string } }
    const token = String(body?.result?.token || '')
    if (!token) {
      logger.warn('[tenorox] login sem token')
      return ''
    }
    cachedToken = token
    cachedTokenAt = Date.now()
    return token
  } catch (err: any) {
    logger.warn(`[tenorox] login falhou: ${err?.message || err}`)
    return ''
  } finally {
    clearTimeout(timer)
  }
}

async function fetchOfficialQuotes(): Promise<TenoroxQuote[]> {
  const token = await loginTenorox()
  if (!token) return []
  const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` }
  const latest = await readJson(`${apiBase()}/Trading/quotes/latest`, headers)
  if (!latest) {
    cachedToken = ''
    return []
  }
  const quotes = collectQuotes(latest)
  const previous = await readJson(`${apiBase()}/Trading/quotes/previousdaylatest`, headers)
  const prevBySymbol = new Map<string, number>()
  for (const row of collectQuotes(previous)) {
    if (row.price != null) prevBySymbol.set(normSymbol(row.symbol), row.price)
  }
  for (const quote of quotes) {
    if (quote.changePct != null || quote.price == null) continue
    const prev = prevBySymbol.get(normSymbol(quote.symbol))
    if (prev) quote.changePct = ((quote.price - prev) / prev) * 100
  }
  return quotes
}

async function fetchCustomQuotes(): Promise<TenoroxQuote[]> {
  const url = (process.env.TENOROX_QUOTES_URL || '').trim()
  if (!url) return []
  const headers: Record<string, string> = { Accept: 'application/json' }
  const key = (process.env.TENOROX_API_KEY || '').trim()
  if (key) headers.Authorization = `Bearer ${key}`
  const payload = await readJson(url, headers)
  return collectQuotes(payload)
}

function lookup(bySymbol: Map<string, TenoroxQuote>, ticker: string): TenoroxQuote | undefined {
  const key = normSymbol(ticker)
  const names = [ALIAS[key], key, `${key}USD`, `${key}USDT`].filter(Boolean) as string[]
  for (const name of names) {
    const found = bySymbol.get(normSymbol(name))
    if (found) return found
  }
  return undefined
}

export async function syncTenoroxQuotes(assets: Array<{ id: string; ticker: string }>): Promise<number> {
  if (assets.length === 0) return 0
  const hasLogin = Boolean((process.env.TENOROX_LOGIN || '').trim() && (process.env.TENOROX_PASSWORD || '').trim())
  const quotes = hasLogin ? await fetchOfficialQuotes() : await fetchCustomQuotes()
  if (quotes.length === 0) return 0

  const bySymbol = new Map<string, TenoroxQuote>()
  for (const quote of quotes) bySymbol.set(normSymbol(quote.symbol), quote)

  let updated = 0
  for (const asset of assets) {
    const quote = lookup(bySymbol, asset.ticker)
    if (!quote || (quote.price == null && quote.marketCap == null)) continue

    const current = await prisma.quote.findFirst({
      where: { assetId: asset.id },
      orderBy: { updatedAt: 'desc' },
    })
    if (!current) continue

    await prisma.quote.update({
      where: { id: current.id },
      data: {
        price: quote.price ?? current.price,
        bid: quote.bid ?? current.bid,
        ask: quote.ask ?? current.ask,
        marketCap: quote.marketCap != null ? BigInt(Math.round(quote.marketCap)) : current.marketCap,
        changePct1D: quote.changePct ?? current.changePct1D,
        updatedAt: new Date(),
      },
    })
    updated += 1
  }

  if (updated > 0) logger.info(`[tenorox] ${updated} cotações atualizadas`)
  return updated
}
