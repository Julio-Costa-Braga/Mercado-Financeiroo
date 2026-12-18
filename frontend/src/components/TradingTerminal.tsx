'use client'
import React, { useEffect, useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { TerminalChart, TxBar } from '@/components/TerminalChart'

interface TxSymbol {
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

const FRAMES = [
  { id: 5, label: 'M5' },
  { id: 15, label: 'M15' },
  { id: 60, label: '1H' },
  { id: 1440, label: '1D' },
]

const FLAGS: Record<string, string> = {
  EUR: 'eu', USD: 'us', GBP: 'gb', JPY: 'jp', AUD: 'au', CAD: 'ca', CHF: 'ch', NZD: 'nz',
  TRY: 'tr', SEK: 'se', NOK: 'no', DKK: 'dk', PLN: 'pl', HUF: 'hu', MXN: 'mx', ZAR: 'za',
  SGD: 'sg', HKD: 'hk', CZK: 'cz',
}

export function TradingTerminal() {
  const [groups, setGroups] = useState<Array<{ name: string; symbols: TxSymbol[] }>>([])
  const [selected, setSelected] = useState('EURUSD')
  const [tab, setTab] = useState<'all' | 'favorites' | 'movers'>('all')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [open, setOpen] = useState<Record<string, boolean>>({ Forex: true })
  const [favorites, setFavorites] = useState<string[]>([])
  const [period, setPeriod] = useState(60)
  const [volume, setVolume] = useState(0.01)
  const [notice, setNotice] = useState('')
  const [bars, setBars] = useState<TxBar[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    const saved = window.localStorage.getItem('mnt-favorites')
    if (saved) setFavorites(saved.split(',').filter(Boolean))
  }, [])

  useEffect(() => {
    let stop = false
    async function load() {
      try {
        const res = await fetch('/api/tenorox/catalog', { headers: { Authorization: `Bearer ${api.getToken() || ''}` } })
        const body = await res.json()
        if (!res.ok) throw new Error(body.error || 'Catálogo indisponível')
        if (stop) return
        setGroups(body.groups || [])
        setError('')
      } catch (err: any) {
        if (!stop) setError(err.message || 'Catálogo indisponível')
      }
    }
    load()
    const timer = setInterval(load, 15_000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [])

  const symbols = useMemo(() => groups.flatMap((group) => group.symbols), [groups])
  const current = symbols.find((item) => item.symbol === selected) || symbols.find((item) => item.symbol === 'EURUSD') || symbols[0] || null

  useEffect(() => {
    if (!current) return
    let stop = false
    fetch(`/api/tenorox/bars?symbol=${encodeURIComponent(current.symbol)}&period=${period}&count=100`, {
      headers: { Authorization: `Bearer ${api.getToken() || ''}` },
    })
      .then((res) => res.json())
      .then((body) => { if (!stop) setBars(body.bars || []) })
      .catch(() => { if (!stop) setBars([]) })
    return () => { stop = true }
  }, [current?.symbol, period])

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase()
    return groups.map((group) => ({
      ...group,
      symbols: group.symbols.filter((item) => {
        if (q && !`${item.symbol} ${item.description}`.toLowerCase().includes(q)) return false
        if (tab === 'favorites') return favorites.includes(item.symbol)
        return true
      }),
    })).filter((group) => tab !== 'all' || group.symbols.length > 0 || !q)
  }, [groups, query, tab, favorites])

  const movers = useMemo(
    () => [...symbols].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 25),
    [symbols],
  )

  function toggleFavorite(symbol: string) {
    setFavorites((currentFavs) => {
      const next = currentFavs.includes(symbol) ? currentFavs.filter((item) => item !== symbol) : [...currentFavs, symbol]
      window.localStorage.setItem('mnt-favorites', next.join(','))
      return next
    })
  }

  const digits = current?.digits || 2
  const bid = current?.bid || 0
  const ask = current?.ask || 0

  return (
    <div className="flex h-full min-h-0 bg-white">
      <aside className="w-[340px] shrink-0 border-r border-[#e6e9ef] flex flex-col min-h-0">
        <div className="h-11 px-3 flex items-center gap-3 border-b border-[#eef1f5] text-[13px]">
          <Tab active={tab === 'all'} onClick={() => setTab('all')}>All</Tab>
          <Tab active={tab === 'favorites'} onClick={() => setTab('favorites')}>Favorites</Tab>
          <Tab active={tab === 'movers'} onClick={() => setTab('movers')}>Top Movers</Tab>
          <button type="button" onClick={() => setSearchOpen((v) => !v)} className="ml-auto text-[#98a2b3]" aria-label="Search">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="6" /><path d="M16 16l4 4" /></svg>
          </button>
        </div>
        {searchOpen && (
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="mx-3 my-2 h-8 rounded-md border border-[#e6e9ef] px-2 text-sm outline-none" />
        )}
        {error && <p className="px-3 py-2 text-[12px] text-amber-700">{error}</p>}
        {current && (
          <div className="px-3 pt-3 pb-2 border-b border-[#eef1f5]">
            <div className="flex items-center gap-2">
              <Mark symbol={current.symbol} group={current.group} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-none">{current.symbol}</p>
                <p className="text-[11px] text-[#98a2b3] truncate">{current.description}</p>
              </div>
              <span className={`ml-auto text-[12px] font-semibold ${current.changePct < 0 ? 'text-[#ef4d4d]' : 'text-[#1fad6a]'}`}>
                {current.changePct.toFixed(2)}%
              </span>
              <button type="button" onClick={() => toggleFavorite(current.symbol)} className={favorites.includes(current.symbol) ? 'text-amber-400' : 'text-[#c5ceda]'} aria-label="Favorite">★</button>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_86px_1fr] gap-1">
              <button type="button" onClick={() => setNotice('Venda ainda não está ativa.')} className="rounded-md bg-[#ef4d4d] text-white py-1.5">
                <span className="block text-[10px] font-semibold">SELL</span>
                <span className="block text-[15px] font-semibold tabular-nums">{bid.toFixed(digits)}</span>
              </button>
              <div className="flex flex-col items-center justify-center">
                <div className="flex items-center gap-1">
                  <Round onClick={() => setVolume((v) => Math.max(0.01, Math.round((v - 0.01) * 100) / 100))}>−</Round>
                  <span className="text-[12px] tabular-nums w-10 text-center">{volume.toFixed(2)}</span>
                  <Round onClick={() => setVolume((v) => Math.round((v + 0.01) * 100) / 100)}>+</Round>
                </div>
                <p className="text-[10px] text-[#98a2b3] mt-1">spread {current.spread}</p>
              </div>
              <button type="button" onClick={() => setNotice('Compra ainda não está ativa.')} className="rounded-md bg-[#1fad6a] text-white py-1.5">
                <span className="block text-[10px] font-semibold">BUY</span>
                <span className="block text-[15px] font-semibold tabular-nums">{ask.toFixed(digits)}</span>
              </button>
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-[#667085]">
              <span>Point Value <b className="text-[#1d2433]">{money(pointValue(current, volume))}</b></span>
              <span>Required Margin <b className="text-[#1d2433]">{money(margin(current, volume))}</b></span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[12px] text-[#667085]">
              <span>Advanced options</span>
              <span>Market Depth</span>
            </div>
            {notice && <p className="mt-1 text-[11px] text-amber-700">{notice}</p>}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto terminal-scroll">
          {tab === 'movers' ? (
            <Rows items={movers} selected={selected} favorites={favorites} onPick={setSelected} onFav={toggleFavorite} />
          ) : tab === 'favorites' ? (
            <Rows items={filteredGroups.flatMap((group) => group.symbols)} selected={selected} favorites={favorites} onPick={setSelected} onFav={toggleFavorite} />
          ) : (
            (query ? filteredGroups : groups).map((group) => (
              <div key={group.name} className="border-b border-[#f0f2f6]">
                <button
                  type="button"
                  onClick={() => setOpen((state) => ({ ...state, [group.name]: !state[group.name] }))}
                  className="w-full h-10 px-3 flex items-center justify-between text-[14px]"
                >
                  <span>{group.name}</span>
                  <span className="text-[#98a2b3]">{open[group.name] ? '⌃' : '⌄'}</span>
                </button>
                {open[group.name] && (
                  <Rows
                    items={(query ? filteredGroups.find((item) => item.name === group.name)?.symbols : group.symbols) || []}
                    selected={selected}
                    favorites={favorites}
                    onPick={(symbol) => { setSelected(symbol); setNotice('') }}
                    onFav={toggleFavorite}
                  />
                )}
              </div>
            ))
          )}
        </div>
      </aside>
      <section className="flex-1 min-w-0 flex flex-col min-h-0">
        <div className="h-11 px-3 border-b border-[#eef1f5] flex items-center gap-2">
          {current && <Mark symbol={current.symbol} group={current.group} />}
          <p className="text-[15px] font-semibold">{current?.symbol || '—'}</p>
          <button type="button" onClick={() => current && toggleFavorite(current.symbol)} className="text-[#c5ceda]">★</button>
          {FRAMES.map((frame) => (
            <button
              key={frame.id}
              type="button"
              onClick={() => setPeriod(frame.id)}
              className={`h-7 px-2 rounded text-[12px] ${period === frame.id ? 'bg-[#e8f0ff] text-[#2f6bff] font-semibold' : 'text-[#667085]'}`}
            >
              {frame.label}
            </button>
          ))}
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          <TerminalChart bars={bars} digits={digits} />
        </div>
        <p className="h-14 shrink-0 grid place-items-center text-[14px] text-[#98a2b3] border-t border-[#f3f5f8]">No open orders yet.</p>
      </section>
    </div>
  )
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={active ? 'font-semibold text-[#1d2433]' : 'text-[#98a2b3]'}>{children}</button>
}

function Round({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="w-4 h-4 rounded-full border border-[#d0d5dd] text-[12px] leading-none text-[#667085]">{children}</button>
}

function Rows({
  items, selected, favorites, onPick, onFav,
}: {
  items: TxSymbol[]
  selected: string
  favorites: string[]
  onPick: (symbol: string) => void
  onFav: (symbol: string) => void
}) {
  return (
    <div>
      {items.map((item) => (
        <button
          key={item.symbol}
          type="button"
          onClick={() => onPick(item.symbol)}
          className={`w-full min-h-[52px] px-3 py-1 flex items-center gap-2 text-left ${selected === item.symbol ? 'bg-[#eaf2ff]' : 'hover:bg-[#f8fafc]'}`}
        >
          <Mark symbol={item.symbol} group={item.group} />
          <span className="w-[108px] min-w-0">
            <span className="block text-[13px] font-semibold leading-tight truncate">{item.symbol}</span>
            <span className="block text-[10px] text-[#98a2b3] truncate">{item.description}</span>
          </span>
          <span className="w-12 text-right">
            <span className={`block text-[11px] ${item.changePct < 0 ? 'text-[#ef4d4d]' : 'text-[#1fad6a]'}`}>{item.changePct.toFixed(2)}%</span>
            <span className="block text-[10px] text-[#98a2b3]">{item.spread}</span>
          </span>
          <span className="ml-auto text-[13px] tabular-nums text-[#3b4556]">{item.bid.toFixed(item.digits)}</span>
          <span className={`w-[78px] text-right text-[13px] tabular-nums ${item.changePct < 0 ? 'text-[#ef4d4d]' : 'text-[#1fad6a]'}`}>{item.ask.toFixed(item.digits)}</span>
          <span role="button" onClick={(event) => { event.stopPropagation(); onFav(item.symbol) }} className={favorites.includes(item.symbol) ? 'text-amber-400' : 'text-[#d0d5dd]'}>★</span>
        </button>
      ))}
    </div>
  )
}

function Mark({ symbol, group }: { symbol: string; group: string }) {
  if (group === 'Forex' && symbol.length >= 6) {
    return (
      <span className="relative w-7 h-5 shrink-0">
        <Flag code={symbol.slice(0, 3)} className="absolute left-0 top-0" />
        <Flag code={symbol.slice(3, 6)} className="absolute left-2.5 top-0.5 ring-1 ring-white" />
      </span>
    )
  }
  const suffix = symbol.split('.')[1]?.toLowerCase()
  const country = suffix === 'pa' ? 'fr' : suffix === 'ls' ? 'pt' : suffix === 'de' ? 'de' : suffix === 'l' ? 'gb' : ''
  if (country) return <img src={`https://flagcdn.com/24x18/${country}.png`} alt="" className="w-5 h-4 rounded-[2px] object-cover shrink-0" />
  return <span className="w-5 h-4 shrink-0 rounded-[2px] bg-[#16324f] text-white text-[8px] grid place-items-center">{symbol.slice(0, 2)}</span>
}

function Flag({ code, className }: { code: string; className?: string }) {
  const country = FLAGS[code]
  if (!country) return <span className={`w-4 h-4 rounded-full bg-slate-200 text-[8px] grid place-items-center ${className || ''}`}>{code[0]}</span>
  return <img src={`https://flagcdn.com/24x18/${country}.png`} alt="" className={`w-4 h-[14px] rounded-[2px] object-cover ${className || ''}`} />
}

function pointValue(symbol: TxSymbol, volume: number) {
  return (10 ** -symbol.digits) * (symbol.contractSize || 1) * volume
}

function margin(symbol: TxSymbol, volume: number) {
  const price = (symbol.bid + symbol.ask) / 2
  return (price * (symbol.contractSize || 1) * volume) / (symbol.leverage || 1)
}

function money(value: number) {
  if (!Number.isFinite(value)) return '$0.00'
  if (value > 0 && value < 0.01) return `$${value.toFixed(4)}`
  return `$${value.toFixed(2)}`
}
