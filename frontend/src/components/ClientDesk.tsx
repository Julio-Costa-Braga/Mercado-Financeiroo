'use client'
import React, { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Card, Button, inputCls } from '@/components/ui'
import { ClickToCall } from '@/components/ClickToCall'

interface ContactRow {
  id: string
  type: string
  notes: string | null
  via: string | null
  contactAt: string
  user?: { name: string } | null
}

interface NoteRow {
  id: string
  content: string
  createdAt: string
  author?: { name: string } | null
}

function readContact(row: ContactRow) {
  const raw = row.notes || ''
  const match = raw.match(/^\[por:(.+?)\]\n?/)
  return {
    contactName: match?.[1] || '',
    text: match ? raw.slice(match[0].length) : raw,
    keyword: row.via && row.via !== 'manual' ? row.via : '',
  }
}

export function ClientDesk({
  clientId,
  email,
  phone,
  name,
  contacts,
  notes,
  portalEmail,
  onSaved,
}: {
  clientId: string
  email: string | null
  phone: string | null
  name: string
  contacts: ContactRow[]
  notes: NoteRow[]
  portalEmail: string | null
  onSaved: () => void
}) {
  const [role, setRole] = useState('')
  const [type, setType] = useState('CALL')
  const [keyword, setKeyword] = useState('')
  const [contactName, setContactName] = useState('')
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [portalPassword, setPortalPassword] = useState('')
  const [portalMail, setPortalMail] = useState(email || portalEmail || '')

  useEffect(() => {
    api.get<{ user: { role: string; name: string } }>('/auth/me').then((d) => {
      setRole(d.user?.role || '')
      setContactName((current) => current || d.user?.name || '')
    }).catch(() => {})
  }, [])

  async function saveHistory(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      await api.post(`/clients/${clientId}/contacts`, {
        type,
        keyword,
        contactName,
        notes: text,
      })
      setText('')
      setKeyword('')
      setMessage('Histórico registrado.')
      onSaved()
    } catch (err: any) {
      setError(err.message || 'Não foi possível gravar o histórico')
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      await api.post(`/clients/${clientId}/portal-access`, {
        email: portalMail,
        password: portalPassword,
      })
      setPortalPassword('')
      setMessage('Senha do cliente atualizada.')
      onSaved()
    } catch (err: any) {
      setError(err.message || 'Não foi possível alterar a senha')
    }
  }

  const historyNotes = notes.filter((n) => n.content && !n.content.startsWith('[IA]'))

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
      <Card title="Novo histórico" className="xl:col-span-1">
        <form onSubmit={saveHistory} className="space-y-3">
          <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
            <option value="CALL">Ligação</option>
            <option value="NOTE">Nota</option>
            <option value="EMAIL">E-mail</option>
            <option value="MEETING">Reunião</option>
          </select>
          <input value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Nome de quem entrou em contato" className={inputCls} />
          <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Palavra-chave" className={inputCls} />
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="O que foi tratado" rows={4} className={inputCls} />
          <div className="flex items-center justify-between gap-2">
            <ClickToCall sources={[phone, name]} label="Ligar via MicroSIP" />
            <Button type="submit" size="sm">Adicionar histórico</Button>
          </div>
        </form>
        {(role === 'ADMIN' || role === 'MANAGER') && (
          <form onSubmit={savePassword} className="space-y-2 mt-4 pt-4 border-t border-market-border">
            <p className="text-xs font-medium text-gray-300">Senha de acesso do cliente</p>
            <input value={portalMail} onChange={(e) => setPortalMail(e.target.value)} placeholder="E-mail de login" className={inputCls} />
            <input value={portalPassword} onChange={(e) => setPortalPassword(e.target.value)} placeholder="Nova senha (mín. 8)" type="password" className={inputCls} />
            <Button type="submit" size="sm" variant="ghost">Salvar senha</Button>
          </form>
        )}
        {message && <p className="text-xs text-market-accent mt-3">{message}</p>}
        {error && <p className="text-xs text-market-down mt-3">{error}</p>}
      </Card>

      <Card title="Histórico" className="xl:col-span-2">
        <div className="space-y-3 max-h-[420px] overflow-y-auto">
          {contacts.map((row) => {
            const parsed = readContact(row)
            return (
              <article key={row.id} className="border border-market-border rounded-xl p-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                  <span className="text-gray-300">{row.type}</span>
                  <span>{new Date(row.contactAt).toLocaleString()}</span>
                  {parsed.contactName && <span>Contato: {parsed.contactName}</span>}
                  {row.user?.name && <span>Registrado por {row.user.name}</span>}
                  {parsed.keyword && <span className="px-2 py-0.5 rounded-full border border-market-accent/30 text-market-accent">{parsed.keyword}</span>}
                </div>
                {parsed.text && <p className="text-sm text-gray-200 mt-2 whitespace-pre-wrap">{parsed.text}</p>}
              </article>
            )
          })}
          {historyNotes.map((note) => (
            <article key={note.id} className="border border-market-border rounded-xl p-3">
              <p className="text-[11px] text-gray-500">{note.author?.name || 'Nota'} · {new Date(note.createdAt).toLocaleString()}</p>
              <p className="text-sm text-gray-200 mt-2 whitespace-pre-wrap">{note.content}</p>
            </article>
          ))}
          {contacts.length === 0 && historyNotes.length === 0 && (
            <p className="text-sm text-gray-500">Ainda não há histórico deste cliente.</p>
          )}
        </div>
      </Card>
    </div>
  )
}
