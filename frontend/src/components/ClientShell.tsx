'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { disconnectSocket } from '@/lib/socket'

const NAV = [
  { href: '/portal', label: 'Trading', icon: 'M4 19V5m0 14h16M7 15l3-4 3 2 4-6' },
  { href: '/portal/account', label: 'Account', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 8a7 7 0 0114 0' },
]

export function ClientShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [name, setName] = useState('')
  const [clock, setClock] = useState('')

  useEffect(() => {
    api.get<{ user: { name: string } }>('/auth/me').then((d) => setName(d.user?.name || '')).catch(() => {})
  }, [])

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString())
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  async function logout() {
    try { await api.post('/auth/logout') } catch {}
    api.clearTokens()
    disconnectSocket()
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-800">
      <header className="h-14 bg-white border-b border-slate-200 flex items-center gap-3 px-4">
        <Link href="/portal" className="flex items-center gap-2 mr-2">
          <span className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-bold">MT</span>
          <span className="font-semibold text-slate-900">Market Now Trade</span>
        </Link>
        <div className="flex-1" />
        <Link href="/portal/account?tab=deposit" className="hidden sm:inline-flex border border-emerald-600 text-emerald-700 rounded-md px-3 py-1 text-xs font-semibold">DEPOSIT</Link>
        <Link href="/portal/account?tab=withdrawal" className="hidden sm:inline-flex border border-emerald-600 text-emerald-700 rounded-md px-3 py-1 text-xs font-semibold">WITHDRAWAL</Link>
        <HeaderStat label="FREE" value="$0.00" />
        <HeaderStat label="MARGIN" value="$0.00" />
        <HeaderStat label="EQUITY" value="$0.00" />
        <HeaderStat label="OPEN PL" value="$0.00" />
        <span className="text-[11px] text-slate-400 tabular-nums w-16 text-right">{clock}</span>
        <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-xs font-semibold" title={name}>
          {(name || 'C').slice(0, 1).toUpperCase()}
        </div>
      </header>
      <div className="flex min-h-[calc(100vh-3.5rem)]">
        <aside className="w-20 bg-white border-r border-slate-200 py-3 flex flex-col items-center gap-2">
          {NAV.map((item) => {
            const active = item.href === '/portal' ? pathname === '/portal' : pathname.startsWith(item.href)
            return (
              <Link key={item.href} href={item.href} className={`w-16 rounded-xl px-1 py-2 text-center ${active ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-50'}`}>
                <svg className="w-5 h-5 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                </svg>
                <span className="block text-[10px] mt-1">{item.label}</span>
              </Link>
            )
          })}
          <button type="button" onClick={logout} className="mt-auto text-[10px] text-slate-400 hover:text-slate-700">Log out</button>
        </aside>
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  )
}

function HeaderStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="hidden lg:block text-right leading-tight px-2">
      <p className="text-[10px] text-slate-400">{label}</p>
      <p className="text-xs font-semibold text-emerald-600">{value}</p>
    </div>
  )
}
