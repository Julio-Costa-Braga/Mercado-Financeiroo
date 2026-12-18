'use client'
import React, { useEffect, useState } from 'react'
import { Main } from '@/components/layout'
import { api } from '@/lib/api'

const TABS = [
  { id: 'deposit', label: 'Deposit' },
  { id: 'statement', label: 'Monetary Statement' },
  { id: 'transfers', label: 'Transfers' },
  { id: 'withdrawal', label: 'Withdrawal' },
  { id: 'documents', label: 'Upload Documents' },
  { id: 'history', label: 'Trading History' },
  { id: 'contact', label: 'Contact Us' },
  { id: 'notifications', label: 'Notifications' },
]

export default function AccountPage() {
  return (
    <Main>
      <AccountScreen />
    </Main>
  )
}

function AccountScreen() {
  const [tab, setTab] = useState('deposit')
  const [name, setName] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('tab')
    if (q && TABS.some((item) => item.id === q)) setTab(q)
    api.get<{ user: { name: string } }>('/auth/me').then((d) => setName(d.user?.name || '')).catch(() => {})
  }, [])

  return (
    <div className="h-full overflow-auto p-4 md:p-6">
      <p className="text-sm text-slate-500 mb-4">Welcome back, {name || 'cliente'}</p>
      <div className="bg-white border border-slate-200 rounded-xl min-h-[70vh] grid grid-cols-1 md:grid-cols-[220px_1fr]">
        <nav className="border-b md:border-b-0 md:border-r border-slate-200 p-3 space-y-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { setTab(item.id); setNotice('') }}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm ${tab === item.id ? 'bg-slate-100 font-semibold' : 'hover:bg-slate-50 text-slate-600'}`}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="p-5 md:p-8">
          {tab === 'deposit' && <DepositPane onNotice={setNotice} />}
          {tab === 'statement' && <Placeholder title="Monetary Statement" text="O extrato da conta ainda não está ligado." />}
          {tab === 'transfers' && <TransferPane onNotice={setNotice} />}
          {tab === 'withdrawal' && <WithdrawalPane onNotice={setNotice} />}
          {tab === 'documents' && <DocumentsPane />}
          {tab === 'history' && <Placeholder title="Trading History" text="No open orders yet." />}
          {tab === 'contact' && <ContactPane onNotice={setNotice} />}
          {tab === 'notifications' && <Placeholder title="Notifications" text="Não há notificações." />}
          {notice && <p className="mt-4 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{notice}</p>}
        </div>
      </div>
    </div>
  )
}

function DepositPane({ onNotice }: { onNotice: (v: string) => void }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold mb-2">Deposit</h1>
      <p className="text-sm text-slate-500 mb-6">Below is a list of deposit methods that you can use to fund your account.</p>
      <button type="button" onClick={() => onNotice('Depósito ainda não está ativo.')} className="bg-emerald-600 text-white rounded-md px-4 py-2 text-sm font-semibold">CREDIT/DEBIT CARD</button>
      <p className="text-sm text-slate-500 mt-4">Use your Visa, Mastercard, CashU or Wire transfer to place direct deposits.</p>
    </div>
  )
}

function WithdrawalPane({ onNotice }: { onNotice: (v: string) => void }) {
  return (
    <form className="max-w-3xl" onSubmit={(e) => { e.preventDefault(); onNotice('Saque ainda não está ativo.') }}>
      <h1 className="text-2xl font-semibold mb-4">Withdrawal</h1>
      <div className="flex gap-2 mb-4">
        <span className="px-3 py-1 rounded bg-slate-800 text-white text-sm">Bank Transfer</span>
        <span className="px-3 py-1 rounded bg-slate-200 text-slate-500 text-sm">Credit Card</span>
        <span className="px-3 py-1 rounded bg-slate-200 text-slate-500 text-sm">Crypto</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="Amount" />
        <Field label="Bank Name" />
        <Field label="Beneficiary" />
        <Field label="Bank Address" />
        <Field label="Bank Account" />
        <Field label="Swift Code" />
      </div>
      <button className="mt-4 bg-slate-800 text-white rounded-md px-8 py-2 text-sm">Submit</button>
    </form>
  )
}

function TransferPane({ onNotice }: { onNotice: (v: string) => void }) {
  return (
    <form className="max-w-3xl" onSubmit={(e) => { e.preventDefault(); onNotice('Transferência ainda não está ativa.') }}>
      <h1 className="text-2xl font-semibold mb-4">Transfer Between Accounts</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Field label="From Account Number" />
        <Field label="To Account Number" />
        <Field label="Amount" />
      </div>
      <button className="mt-4 bg-slate-800 text-white rounded-md px-8 py-2 text-sm">Submit</button>
    </form>
  )
}

function ContactPane({ onNotice }: { onNotice: (v: string) => void }) {
  return (
    <form className="max-w-xl" onSubmit={(e) => { e.preventDefault(); onNotice('O contato ainda não envia mensagem. A tela já está pronta.') }}>
      <h1 className="text-2xl font-semibold mb-4">Contact Us</h1>
      <Field label="Subject" />
      <label className="block text-xs text-slate-500 mt-3 mb-1">Message</label>
      <textarea className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm" rows={4} />
      <button className="mt-4 bg-slate-800 text-white rounded-md px-8 py-2 text-sm">Submit</button>
    </form>
  )
}

function DocumentsPane() {
  const [docs, setDocs] = useState<Array<{ id: string; name: string; size: number; createdAt: string; category: string }>>([])
  const [error, setError] = useState('')
  const [type, setType] = useState('IDENTITY')

  async function load() {
    const data = await api.get<{ documents: typeof docs }>('/portal/documents')
    setDocs(data.documents || [])
  }

  useEffect(() => { load().catch((err) => setError(err.message)) }, [])

  async function upload(file: File) {
    const form = new FormData()
    form.append('file', file)
    form.append('category', type)
    await api.postForm('/portal/documents', form)
    await load()
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-2">Upload Documents</h1>
      <p className="text-sm text-slate-500 mb-4">Select a document to upload. Supported file types: jpg, png, pdf. Max size 12 MB.</p>
      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      <label className="block text-xs text-slate-500 mb-1">Upload Type</label>
      <select value={type} onChange={(e) => setType(e.target.value)} className="border border-slate-200 rounded-md px-3 py-2 text-sm mb-3">
        <option value="IDENTITY">Proof of ID</option>
        <option value="ADDRESS">Proof of address</option>
        <option value="DOCUMENTO">Other</option>
      </select>
      <input
        type="file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) upload(file).catch((err) => setError(err.message))
        }}
        className="block text-sm"
      />
      <h2 className="text-sm font-semibold text-indigo-700 mt-8 mb-2">Uploaded Documents</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-slate-400 border-b">
            <th className="py-2">Document Name</th>
            <th>Size</th>
            <th>Date</th>
            <th>Document Type</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((doc) => (
            <tr key={doc.id} className="border-b border-slate-100">
              <td className="py-2">{doc.name}</td>
              <td>{Math.ceil(doc.size / 1024)} KB</td>
              <td>{new Date(doc.createdAt).toLocaleDateString()}</td>
              <td>{doc.category}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold mb-2">{title}</h1>
      <p className="text-sm text-slate-500">{text}</p>
    </div>
  )
}

function Field({ label }: { label: string }) {
  return (
    <label className="block">
      <span className="text-xs text-slate-500">{label}</span>
      <input className="mt-1 w-full border border-slate-200 rounded-md px-3 py-2 text-sm" />
    </label>
  )
}
