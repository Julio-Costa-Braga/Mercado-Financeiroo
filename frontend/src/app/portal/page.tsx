'use client'
import React, { useEffect, useMemo, useState } from 'react'
import { Main } from '@/components/layout'
import { TerminalChart } from '@/components/TerminalChart'
import { api } from '@/lib/api'

interface Quote {
  price: number
  bid?: number | null
  ask?: number | null
  changePct1D?: number | null
}

interface Asset {
  id: string
  ticker: string
  name: string
  type: string
  quote: Quote | null
}

const TYPES = ['FOREX', 'CRYPTO', 'INDEX', 'STOCK', 'ETF']
const GROUPS = [
  { key: 'FOREX', label: 'Forex' },
  { key: 'METALS', label: 'Metals' },
  { key: 'CRYPTO', label: 'Crypto' },
  { key: 'COMMODITIES', label: 'Commodities' },
  { key: 'INDEX', label: 'Indices' },
  { key: 'STOCK', label: 'CFD' },
  { key: 'ETF', label: 'ETFs' },
]
const FRAMES = [
  { id: 'M5', label: 'M5' },
  { id: 'M15', label: 'M15' },
  { id: 'H1', label: '1H' },
  { id: 'D1', label: '1D' },
]
const FLAGS: Record<string, string> = {
  EUR: 'eu', USD: 'us', GBP: 'gb', JPY: 'jp', AUD: 'au', CAD: 'ca', CHF: 'ch', NZD: 'nz',
  TRY: 'tr', SEK: 'se', NOK: 'no', DKK: 'dk', PLN: 'pl', HUF: 'hu', MXN: 'mx', ZAR: 'za',
  SGD: 'sg', HKD: 'hk', CNH: 'cn', CNY: 'cn',
}

export default function PortalPage() {
  return (
    <Main>
      <TradingScreen />
    </Main>
  )
}

function TradingScreen() {
  const [assets, setAssets] = useState<Asset[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [tab, setTab] = useState<'all' | 'favorites' | 'movers'>('all')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ FOREX: true })
  const [favorites, setFavorites] = useState<string[]>([])
  const [frame, setFrame] = useState('H1')
  const [volume, setVolume] = useState(0.01)
  const [notice, setNotice] = useState('')
  const [lastBar, setLastBar] = useState<{ open: number; high: number; low: number; close: number; volume?: string | null; timestamp: string } | null>(null)

  useEffect(() => {
    const saved = window.localStorage.getItem('mnt-favorites')
    if (saved) setFavorites(saved.split(',').filter(Boolean))
    Promise.all(TYPES.map((type) => api.get<{ assets: Asset[] }>(`/market?type=${type}&limit=100`).catch(() => ({ assets: [] }))))
      .then((pages) => {
        const rows = pages.flatMap((page) => page.assets || []).filter((asset) => asset.quote)
        setAssets(rows)
        const eur = rows.find((asset) => asset.ticker === 'EURUSD') || rows[0]
        if (eur) setSelectedId(eur.id)
      })
      .catch(() => setAssets([]))
  }, [])

  const selected = assets.find((asset) => asset.id === selectedId) || null
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return assets.filter((asset) => {
      if (q && !`${asset.ticker} ${asset.name}`.toLowerCase().includes(q)) return false
      if (tab === 'favorites') return favorites.includes(asset.ticker)
      return true
    })
  }, [assets, query, tab, favorites])

  const movers = useMemo(
    () => [...filtered].sort((a, b) => Math.abs(b.quote?.changePct1D || 0) - Math.abs(a.quote?.changePct1D || 0)).slice(0, 20),
    [filtered],
  )

  function choose(asset: Asset) {
    setSelectedId(asset.id)
    setNotice('')
  }

  function toggleFavorite(ticker: string) {
    setFavorites((current) => {
      const next = current.includes(ticker) ? current.filter((item) => item !== ticker) : [...current, ticker]
      window.localStorage.setItem('mnt-favorites', next.join(','))
      return next
    })
  }

  const bid = selected ? sidePrice(selected, 'bid') : 0
  const ask = selected ? sidePrice(selected, 'ask') : 0
  const digits = selected ? priceDigits(selected) : 2
  const point = selected ? pointSize(selected) : 0.01
  const spread = bid && ask ? Math.max(0, Math.round((ask - bid) / point)) : 0

  return (
    <div className="flex h-full min-h-0 bg-white">
      <aside className="w-[332px] shrink-0 border-r border-[#e6e9ef] flex flex-col min-h-0 bg-white">
        <div className="h-11 px-3 flex items-center gap-3 border-b border-[#eef1f5] text-[13px]">
          <TabButton active={tab === 'all'} onClick={() => setTab('all')}>All</TabButton>
          <TabButton active={tab === 'favorites'} onClick={() => setTab('favorites')}>Favorites</TabButton>
          <TabButton active={tab === 'movers'} onClick={() => setTab('movers')}>Top Movers</TabButton>
          <button type="button" onClick={() => setSearchOpen((v) => !v)} className="ml-auto text-[#98a2b3]" aria-label="Search">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="6" /><path d="M16 16l4 4" /></svg>
          </button>
        </div>
        {searchOpen && (
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search"
            className="mx-3 my-2 h-8 rounded-md border border-[#e6e9ef] px-2 text-sm outline-none"
          />
        )}

        {selected && (
          <div className="px-3 pt-3 pb-2 border-b border-[#eef1f5]">
            <div className="flex items-center gap-2">
              <Flags ticker={selected.ticker} type={selected.type} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-none">{selected.ticker}</p>
                <p className="text-[11px] text-[#98a2b3] truncate">{selected.name}</p>
              </div>
              <button type="button" onClick={() => toggleFavorite(selected.ticker)} className={`ml-auto text-lg ${favorites.includes(selected.ticker) ? 'text-amber-400' : 'text-[#c5ceda]'}`} aria-label="Favorite">★</button>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_72px_1fr] gap-1 items-stretch">
              <button type="button" onClick={() => setNotice('Venda ainda não está ativa.')} className="rounded-md bg-[#ef4d4d] text-white py-1.5">
                <span className="block text-[10px] font-semibold tracking-wide">SELL</span>
                <span className="block text-[16px] font-semibold tabular-nums leading-tight">{bid.toFixed(digits)}</span>
              </button>
              <div className="flex flex-col items-center justify-center">
                <div className="flex items-center gap-1">
                  <Step onClick={() => setVolume((v) => Math.max(0.01, roundLot(v - 0.01)))}>−</Step>
                  <span className="text-[12px] tabular-nums w-10 text-center">{volume.toFixed(2)}</span>
                  <Step onClick={() => setVolume((v) => roundLot(v + 0.01))}>+</Step>
                </div>
                <p className="text-[10px] text-[#98a2b3] mt-1">spread {spread}</p>
              </div>
              <button type="button" onClick={() => setNotice('Compra ainda não está ativa.')} className="rounded-md bg-[#1fad6a] text-white py-1.5">
                <span className="block text-[10px] font-semibold tracking-wide">BUY</span>
                <span className="block text-[16px] font-semibold tabular-nums leading-tight">{ask.toFixed(digits)}</span>
              </button>
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-[#667085]">
              <span>Point Value <b className="text-[#1d2433]">${money(pointValue(selected, volume))}</b></span>
              <span>Required Margin <b className="text-[#1d2433]">${money(margin(selected, ask, volume))}</b></span>
            </div>
            {notice && <p className="mt-2 text-[11px] text-amber-700">{notice}</p>}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto terminal-scroll">
          {tab === 'movers' ? (
            <SymbolList assets={movers} selectedId={selectedId} favorites={favorites} onChoose={choose} onFavorite={toggleFavorite} />
          ) : tab === 'favorites' ? (
            <SymbolList assets={filtered} selectedId={selectedId} favorites={favorites} onChoose={choose} onFavorite={toggleFavorite} />
          ) : (
            GROUPS.map((group) => {
              const rows = filtered.filter((asset) => asset.type === group.key)
              const open = openGroups[group.key]
              return (
                <div key={group.key} className="border-b border-[#f0f2f6]">
                  <button
                    type="button"
                    onClick={() => setOpenGroups((current) => ({ ...current, [group.key]: !current[group.key] }))}
                    className="w-full h-10 px-3 flex items-center justify-between text-[14px]"
                  >
                    <span>{group.label}</span>
                    <span className="text-[#98a2b3]">{open ? '⌃' : '⌄'}</span>
                  </button>
                  {open && (
                    rows.length > 0
                      ? <SymbolList assets={rows} selectedId={selectedId} favorites={favorites} onChoose={choose} onFavorite={toggleFavorite} />
                      : <p className="px-3 pb-3 text-[12px] text-[#98a2b3]">Esta categoria ainda não está ativa.</p>
                  )}
                </div>
              )
            })
          )}
        </div>
      </aside>

      <section className="flex-1 min-w-0 flex flex-col min-h-0 bg-white">
        <div className="h-11 px-3 border-b border-[#eef1f5] flex items-center gap-2">
          <p className="text-[15px] font-semibold mr-2">{selected?.ticker || '—'}</p>
          <button type="button" onClick={() => selected && toggleFavorite(selected.ticker)} className="text-[#c5ceda] text-lg" aria-label="Favorite">★</button>
          {FRAMES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFrame(item.id)}
              className={`h-7 px-2 rounded text-[12px] ${frame === item.id ? 'bg-[#e8f0ff] text-[#2f6bff] font-semibold' : 'text-[#667085]'}`}
            >
              {item.label}
            </button>
          ))}
          {lastBar && (
            <div className="ml-auto hidden xl:flex items-center gap-3 text-[11px] text-[#667085] tabular-nums">
              <span>O: {lastBar.open.toFixed(digits)}</span>
              <span>H: {lastBar.high.toFixed(digits)}</span>
              <span>L: {lastBar.low.toFixed(digits)}</span>
              <span>C: {lastBar.close.toFixed(digits)}</span>
              <span>{new Date(lastBar.timestamp).toLocaleString()}</span>
            </div>
          )}
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          {selected ? <TerminalChart ticker={selected.ticker} interval={frame} digits={digits} onLast={setLastBar} /> : <div className="h-full" />}
        </div>
        <p className="h-16 shrink-0 grid place-items-center text-[14px] text-[#98a2b3] border-t border-[#f3f5f8]">No open orders yet.</p>
      </section>
    </div>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={active ? 'text-[#1d2433] font-semibold' : 'text-[#98a2b3]'}>
      {children}
    </button>
  )
}

function Step({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-4 h-4 rounded-full border border-[#d0d5dd] text-[12px] leading-none text-[#667085]">{children}</button>
  )
}

function SymbolList({
  assets, selectedId, favorites, onChoose, onFavorite,
}: {
  assets: Asset[]
  selectedId: string
  favorites: string[]
  onChoose: (asset: Asset) => void
  onFavorite: (ticker: string) => void
}) {
  return (
    <div>
      {assets.map((asset) => {
        const digits = priceDigits(asset)
        const change = asset.quote?.changePct1D
        const active = asset.id === selectedId
        return (
          <button
            key={asset.id}
            type="button"
            onClick={() => onChoose(asset)}
            className={`w-full h-[52px] px-3 flex items-center gap-2 text-left ${active ? 'bg-[#eaf2ff]' : 'hover:bg-[#f8fafc]'}`}
          >
            <Flags ticker={asset.ticker} type={asset.type} />
            <span className="w-[92px] min-w-0">
              <span className="block text-[13px] font-semibold leading-tight">{asset.ticker}</span>
              <span className={`block text-[11px] ${change != null && change < 0 ? 'text-[#ef4d4d]' : 'text-[#1fad6a]'}`}>
                {change == null ? '—' : `${change >= 0 ? '' : ''}${change.toFixed(2)}%`}
              </span>
            </span>
            <span className="ml-auto text-[13px] tabular-nums text-[#3b4556]">{sidePrice(asset, 'bid').toFixed(digits)}</span>
            <span className="w-[72px] text-right text-[13px] tabular-nums text-[#1fad6a]">{sidePrice(asset, 'ask').toFixed(digits)}</span>
            <span
              role="button"
              onClick={(event) => { event.stopPropagation(); onFavorite(asset.ticker) }}
              className={`w-4 text-center ${favorites.includes(asset.ticker) ? 'text-amber-400' : 'text-[#d0d5dd]'}`}
            >★</span>
          </button>
        )
      })}
    </div>
  )
}

function Flags({ ticker, type }: { ticker: string; type: string }) {
  if (type === 'FOREX' && ticker.length >= 6) {
    return (
      <span className="relative w-7 h-5 shrink-0">
        <Flag code={ticker.slice(0, 3)} className="absolute left-0 top-0" />
        <Flag code={ticker.slice(3, 6)} className="absolute left-2.5 top-0.5 ring-1 ring-white" />
      </span>
    )
  }
  return <span className="w-7 h-5 shrink-0 rounded-sm bg-[#16324f] text-white text-[9px] grid place-items-center">{ticker.slice(0, 3)}</span>
}

function Flag({ code, className }: { code: string; className?: string }) {
  const country = FLAGS[code]
  if (!country) return <span className={`w-4 h-4 rounded-full bg-slate-200 text-[8px] grid place-items-center ${className || ''}`}>{code[0]}</span>
  return <img src={`https://flagcdn.com/24x18/${country}.png`} alt="" className={`w-4 h-[14px] rounded-[2px] object-cover ${className || ''}`} />
}

function sidePrice(asset: Asset, side: 'bid' | 'ask') {
  const quote = asset.quote
  if (!quote) return 0
  const direct = side === 'bid' ? quote.bid : quote.ask
  if (direct != null && direct > 0) return direct
  return quote.price
}

function priceDigits(asset: Asset) {
  if (asset.type === 'FOREX') return /JPY/.test(asset.ticker) ? 3 : 5
  const price = asset.quote?.price || 0
  if (asset.type === 'CRYPTO' && price > 0 && price < 1) return 4
  return 2
}

function pointSize(asset: Asset) {
  return 10 ** -priceDigits(asset)
}

function roundLot(value: number) {
  return Math.round(value * 100) / 100
}

function contractSize(asset: Asset) {
  return asset.type === 'FOREX' ? 100000 : 1
}

function pointValue(asset: Asset, volume: number) {
  return pointSize(asset) * contractSize(asset) * volume
}

function margin(asset: Asset, price: number, volume: number) {
  const contract = contractSize(asset)
  const leverage = asset.type === 'FOREX' ? 200 : 10
  return (price * contract * volume) / leverage
}

function money(value: number) {
  return value.toFixed(value >= 1 ? 2 : 2)
}
