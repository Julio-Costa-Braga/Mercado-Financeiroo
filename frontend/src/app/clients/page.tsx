'use client'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Main } from '@/components/layout'
import { Card, Spinner, StatusBadge, formatDate } from '@/components/ui'
import { ClickToCall } from '@/components/ClickToCall'
import { api } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { displayCountry } from '@/lib/phoneCountry'

interface Client {
  id: string
  name: string
  email: string | null
  phone: string | null
  country: string | null
  status: string
  churnRisk: number
  priorityScore: number
  lastContactAt: string | null
  createdAt: string
  owner: { name: string } | null
  interests: Array<{ interest: string }>
}

export default function ClientsPage() {
  const { t } = useI18n()
  const [clients, setClients] = useState<Client[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('')
  const [churnMin, setChurnMin] = useState('')
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [newClient, setNewClient] = useState({ name: '', email: '', country: '', interests: '' })
  const [base, setBase] = useState<'all' | 'old' | 'new'>('all')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '200' })
      if (status) params.set('status', status)
      if (churnMin) params.set('churnRisk', churnMin)
      if (search) params.set('search', search)
      const data = await api.get<{ clients: Client[]; total: number }>(`/clients?${params.toString()}`)
      setClients(data.clients)
      setTotal(data.total)
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [status, churnMin, search])

  useEffect(() => {
    const t = setTimeout(load, 300)
    return () => clearTimeout(t)
  }, [load])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    try {
      await api.post('/clients', {
        name: newClient.name,
        email: newClient.email,
        country: newClient.country,
        interests: newClient.interests.split(',').map((i) => i.trim()).filter(Boolean),
      })
      setShowCreate(false)
      setNewClient({ name: '', email: '', country: '', interests: '' })
      load()
    } catch (err: any) {
      console.error(err)
    }
  }

  async function repairImported() {
    setImporting(true)
    setImportMsg('')
    try {
      const d = await api.post<{ fixed: number; scanned: number }>('/clients/repair-import')
      setImportMsg(`${d.fixed} clientes reorganizados de ${d.scanned} com nome colado.`)
      load()
    } catch (err: any) {
      setImportMsg(err.message || 'Não foi possível reorganizar')
    } finally {
      setImporting(false)
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setImportMsg('')
    const form = new FormData()
    form.append('file', file)
    try {
      const d = await api.postForm<{ imported: number; skipped: string[]; totalRows: number }>('/clients/import', form)
      setImportMsg(t('clients.import.done').replace('{{imported}}', String(d.imported)).replace('{{skipped}}', String(d.skipped?.length || 0)))
      load()
    } catch (err: any) {
      setImportMsg(err.message || t('clients.import.error'))
    } finally {
      setImporting(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Main>
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Clientes</h1>
          <p className="text-sm text-gray-500">{total} clientes</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleImportFile}
          />
          <button
            onClick={repairImported}
            disabled={importing}
            className="bg-market-card text-white text-sm px-3 py-2 rounded-md hover:opacity-90 disabled:opacity-50"
          >
            Reorganizar
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={importing}
            className="bg-market-card text-white text-sm px-3 py-2 rounded-md hover:opacity-90 disabled:opacity-50"
          >
            {importing ? t('clients.import.submit') + '…' : t('clients.import.button')}
          </button>
          <button onClick={() => setShowCreate(!showCreate)} className="bg-market-accent text-white text-sm px-3 py-2 rounded-md hover:opacity-90">
            {showCreate ? 'Cancelar' : '+ Novo cliente'}
          </button>
        </div>
      </header>

      {importMsg && <p className="text-xs text-market-accent mb-3">{importMsg}</p>}

      {showCreate && (
        <Card className="mb-4">
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <input required value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} placeholder="Nome" className="bg-market-bg border border-market-border rounded-md px-3 py-2 text-sm" />
            <input value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} placeholder="E-mail" className="bg-market-bg border border-market-border rounded-md px-3 py-2 text-sm" />
            <input value={newClient.country} onChange={(e) => setNewClient({ ...newClient, country: e.target.value })} placeholder="País" className="bg-market-bg border border-market-border rounded-md px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <input value={newClient.interests} onChange={(e) => setNewClient({ ...newClient, interests: e.target.value })} placeholder="Interesses (separar por vírgula)" className="flex-1 bg-market-bg border border-market-border rounded-md px-3 py-2 text-sm" />
              <button type="submit" className="bg-market-accent text-white text-sm px-3 py-2 rounded-md">Criar</button>
            </div>
          </form>
        </Card>
      )}

      <div className="flex flex-wrap gap-3 mb-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar cliente..." className="flex-1 min-w-40 bg-market-card border border-market-border rounded-md px-3 py-2 text-sm text-gray-200" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="bg-market-card border border-market-border rounded-md px-3 py-2 text-sm text-gray-300">
          <option value="">Status</option>
          <option value="ACTIVE">Ativo</option>
          <option value="INACTIVE">Inativo</option>
          <option value="AT_RISK">Em risco</option>
        </select>
        <input value={churnMin} onChange={(e) => setChurnMin(e.target.value)} type="number" placeholder="Churn risk mín." className="bg-market-card border border-market-border rounded-md px-3 py-2 text-sm text-gray-200 w-32" />
      </div>

      {loading && clients.length === 0 ? (
        <Spinner />
      ) : (
        <Card>
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-market-border">
            <BaseChip active={base === 'all'} onClick={() => setBase('all')}>Todos · {clients.length}</BaseChip>
            <BaseChip active={base === 'old'} onClick={() => setBase('old')}>Base antiga · {clients.filter((c) => !isRecent(c.createdAt)).length}</BaseChip>
            <BaseChip active={base === 'new'} onClick={() => setBase('new')}>Novos · {clients.filter((c) => isRecent(c.createdAt)).length}</BaseChip>
            <span className="text-[11px] text-gray-500 ml-1">Novos são quem entrou nos últimos 30 dias. A base antiga continua na mesma lista.</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-market-border text-left">
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">Nome</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">Telefone</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">E-mail</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">País</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">Status</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">Owner</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">Último contato</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">Churn</th>
                  <th className="px-3 py-2 text-xs font-medium text-gray-400">Interesses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-market-border">
                {clients.filter((c) => base === 'all' || (base === 'new' ? isRecent(c.createdAt) : !isRecent(c.createdAt))).map((c) => (
                  <tr key={c.id} className="hover:bg-market-bg">
                    <td className="px-3 py-2">
                      <Link href={`/clients/${c.id}`} title={c.name} className="flex items-center gap-2 max-w-[18rem] font-medium text-gray-200 hover:text-market-accent">
                        <span className="truncate">{c.name}</span>
                        <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full border ${isRecent(c.createdAt) ? 'text-emerald-300 border-emerald-400/40 bg-emerald-400/10' : 'text-gray-400 border-market-border'}`}>
                          {isRecent(c.createdAt) ? 'Novo' : 'Base'}
                        </span>
                      </Link>
                      <p className="text-[10px] text-gray-500 mt-0.5">entrou {formatDate(c.createdAt)}</p>
                      <div className="mt-1"><ClickToCall sources={[c.phone, c.name]} /></div>
                    </td>
                    <td className="px-3 py-2 text-gray-400">{c.phone || '—'}</td>
                    <td className="px-3 py-2 text-gray-400">{c.email || '—'}</td>
                    <td className="px-3 py-2 text-gray-400">{displayCountry(c.country, c.phone) || '—'}</td>
                    <td className="px-3 py-2"><StatusBadge status={c.status} /></td>
                    <td className="px-3 py-2 text-gray-400">{c.owner?.name || '—'}</td>
                    <td className="px-3 py-2 text-gray-500">{formatDate(c.lastContactAt)}</td>
                    <td className="px-3 py-2">
                      <span className={`font-mono ${c.churnRisk >= 60 ? 'text-market-down' : c.churnRisk >= 30 ? 'text-amber-400' : 'text-gray-400'}`}>
                        {c.churnRisk}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {c.interests.slice(0, 3).map((i) => (
                          <span key={i.interest} className="text-xs bg-market-bg border border-market-border px-1.5 py-0.5 rounded text-gray-400">{i.interest}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </Main>
  )
}

const RECENT_MS = 30 * 24 * 60 * 60 * 1000

function isRecent(createdAt?: string) {
  if (!createdAt) return false
  return Date.now() - new Date(createdAt).getTime() < RECENT_MS
}

function BaseChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-7 px-2.5 rounded-full text-xs border ${active ? 'bg-market-accent/15 text-white border-market-accent/40' : 'text-gray-400 border-market-border hover:text-white'}`}
    >
      {children}
    </button>
  )
}