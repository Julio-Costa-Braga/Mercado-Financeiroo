'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { Main } from '@/components/layout'
import { CandleChart } from '@/components/CandleChart'
import { api } from '@/lib/api'

interface Asset {
  id: string
  ticker: string
  name: string
  type: string
  quote: { price: number; changePct1D: number | null; marketCap: string | null; updatedAt?: string } | null
}

const GROUPS = [
  { key: 'FOREX', label: 'Forex' },
  { key: 'STOCK', label: 'CFD' },
  { key: 'CRYPTO', label: 'Crypto' },
  { key: 'INDEX', label: 'Indices' },
  { key: 'ETF', label: 'ETFs' },
  { key: 'METALS', label: 'Metals' },
  { key: 'COMMODITIES', label: 'Commodities' },
]

export default function PortalPage() {
  return (
    <Main>
      <TradingScreen />
    </Main>
  )
}

function TradingScreen() {
  const [group, setGroup] = useState('FOREX')
  const [assets, setAssets] = useState<Asset[]>([])
  const [selected, setSelected] = useState<Asset | null>(null)
  const [clock, setClock] = useState('')
  const [notice, setNotice] = useState('')
  const [collectedAt, setCollectedAt] = useState<string>('')

  const load = useCallback(async (type: string) => {
    if (type === 'METALS' || type === 'COMMODITIES') {
      setAssets([])
      setSelected(null)
      return
    }
    const data = await api.get<{ assets: Asset[] }>(`/market?type=${type}&limit=40`)
    const rows = (data.assets || []).filter((a) => a.quote)
    setAssets(rows)
    setSelected((current) => rows.find((a) => a.ticker === current?.ticker) || rows[0] || null)
    const stamp = rows.find((a) => a.quote?.updatedAt)?.quote?.updatedAt
    if (stamp) setCollectedAt(new Date(stamp).toLocaleString())
  }, [])

  useEffect(() => {
    load(group).catch(() => setAssets([]))
  }, [group, load])

  useEffect(() => {
    const id = setInterval(() => load(group).catch(() => {}), 60 * 60 * 1000)
    return () => clearInterval(id)
  }, [group, load])

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString())
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  const quote = selected?.quote

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] min-h-full">
      <aside className="bg-white border-r border-slate-200">
        <div className="px-3 py-3 text-xs text-slate-400 flex justify-between">
          <span>Mercado</span>
          <span className="tabular-nums text-emerald-600">{clock}</span>
        </div>
        {GROUPS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setGroup(item.key)}
            className={`w-full text-left px-4 py-2 text-sm border-b border-slate-100 ${group === item.key ? 'bg-slate-50 font-semibold' : 'hover:bg-slate-50'}`}
          >
            {item.label}
          </button>
        ))}
        <div className="max-h-[50vh] overflow-y-auto">
          {assets.map((asset) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => setSelected(asset)}
              className={`w-full px-4 py-2 text-left border-b border-slate-100 ${selected?.id === asset.id ? 'bg-emerald-50' : ''}`}
            >
              <div className="flex justify-between gap-2">
                <span className="text-sm font-medium">{asset.ticker}</span>
                <span className="text-sm tabular-nums">{asset.quote?.price?.toFixed(asset.type === 'FOREX' ? 5 : 2)}</span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">{asset.name}</p>
            </button>
          ))}
          {assets.length === 0 && <p className="px-4 py-6 text-xs text-slate-400">Esta categoria ainda não está ativa.</p>}
        </div>
      </aside>

      <section className="p-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h1 className="text-lg font-semibold">{selected?.ticker || 'Selecione um ativo'}</h1>
              <p className="text-xs text-slate-400">{selected?.name}</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-semibold tabular-nums">{quote ? quote.price.toFixed(selected?.type === 'FOREX' ? 5 : 2) : '—'}</p>
              <p className="text-[11px] text-slate-400">Market cap {formatCap(quote?.marketCap)}</p>
              <p className="text-[11px] text-slate-400">Última coleta {collectedAt || '—'} · relógio local {clock}</p>
            </div>
          </div>
          {selected ? <CandleChart ticker={selected.ticker} light /> : <div className="h-64" />}
          <div className="flex gap-2 mt-4">
            <button type="button" onClick={() => setNotice('Compra ainda não está ativa.')} className="bg-red-600 text-white rounded-md px-6 py-2 text-sm font-semibold">SELL</button>
            <button type="button" onClick={() => setNotice('Compra ainda não está ativa.')} className="bg-emerald-600 text-white rounded-md px-6 py-2 text-sm font-semibold">BUY</button>
            {notice && <p className="text-xs text-slate-500 self-center">{notice}</p>}
          </div>
        </div>
        <p className="text-center text-sm text-slate-400 py-10">No open orders yet.</p>
      </section>
    </div>
  )
}

function formatCap(value?: string | null): string {
  if (!value) return '—'
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return '—'
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  return `$${n.toLocaleString('en-US')}`
}
