import { prisma } from '../../config/prisma'
import { logger } from '../../config/logger'

// Cotação e market cap da TenoroX.
// A URL não é fixa no código: cada conta white-label expõe um endpoint diferente.
// Formatos aceitos:
//   [{ "symbol": "AAPL", "price": 190.2, "marketCap": 2900000000000 }]
//   { "quotes": [ ... ] }  ou  { "data": [ ... ] }
//   { "data": { "AAPL": { "price": 190.2, "marketCap": 123 } } }

interface TenoroxQuote {
  symbol: string
  price?: number
  marketCap?: number
  changePct?: number
}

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
  return {
    symbol,
    price: asNumber(raw.price ?? raw.last ?? raw.mid ?? raw.bid),
    marketCap: asNumber(raw.marketCap ?? raw.market_cap ?? raw.mktCap ?? raw.capitalization),
    changePct: asNumber(raw.changePct ?? raw.changePercent ?? raw.change_pct ?? raw.change),
  }
}

function collectQuotes(payload: any): TenoroxQuote[] {
  if (!payload) return []
  if (Array.isArray(payload)) return payload.map(readQuote).filter(Boolean) as TenoroxQuote[]
  if (Array.isArray(payload.quotes)) return collectQuotes(payload.quotes)
  if (Array.isArray(payload.data)) return collectQuotes(payload.data)
  if (Array.isArray(payload.symbols)) return collectQuotes(payload.symbols)
  if (payload.data && typeof payload.data === 'object') {
    return Object.entries(payload.data)
      .map(([symbol, row]) => readQuote({ symbol, ...(row as object) }))
      .filter(Boolean) as TenoroxQuote[]
  }
  return []
}

export async function syncTenoroxQuotes(assets: Array<{ id: string; ticker: string }>): Promise<number> {
  const url = (process.env.TENOROX_QUOTES_URL || '').trim()
  if (!url || assets.length === 0) return 0

  const headers: Record<string, string> = { Accept: 'application/json' }
  const key = (process.env.TENOROX_API_KEY || '').trim()
  if (key) headers.Authorization = `Bearer ${key}`

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 12000)
  let payload: any
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal })
    if (!res.ok) {
      logger.warn(`[tenorox] HTTP ${res.status} em TENOROX_QUOTES_URL`)
      return 0
    }
    payload = await res.json()
  } finally {
    clearTimeout(timer)
  }

  const quotes = collectQuotes(payload)
  if (quotes.length === 0) {
    logger.warn('[tenorox] resposta sem cotações reconhecíveis')
    return 0
  }

  const bySymbol = new Map<string, TenoroxQuote>()
  for (const quote of quotes) bySymbol.set(normSymbol(quote.symbol), quote)

  let updated = 0
  for (const asset of assets) {
    const quote = bySymbol.get(normSymbol(asset.ticker))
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
        marketCap: quote.marketCap != null ? BigInt(Math.round(quote.marketCap)) : current.marketCap,
        changePct1D: quote.changePct ?? current.changePct1D,
        updatedAt: new Date(),
      },
    })
    updated += 1
  }

  return updated
}
