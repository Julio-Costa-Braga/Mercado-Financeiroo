'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { disconnectSocket } from '@/lib/socket'

const NAV = [
  { href: '/portal', label: 'Trading', icon: 'chart' },
  { href: '/portal/account', label: 'Account', icon: 'user' },
]

export function ClientShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [clock, setClock] = useState('')
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    api.get<{ user: { name: string; role: string } }>('/auth/me').then((d) => {
      setName(d.user?.name || '')
      setRole(d.user?.role || '')
    }).catch(() => {})
  }, [])

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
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
    <div className="h-screen overflow-hidden bg-[#f3f5f8] text-[#1d2433] flex flex-col">
      <header className="h-[52px] shrink-0 bg-white border-b border-[#e6e9ef] flex items-center gap-3 px-3">
        <Link href="/portal" className="flex items-center gap-2 w-[168px] shrink-0">
          <span className="w-8 h-8 rounded-md bg-[#16324f] text-white flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 16l4-5 3 3 5-7" />
              <path d="M4 19h16" />
            </svg>
          </span>
          <span className="text-[13px] font-semibold leading-tight text-[#16324f]">Market Now<br />Trade</span>
        </Link>
        <Link href="/portal/account?tab=deposit" className="h-8 px-3 rounded-md bg-[#1fa971] text-white text-[11px] font-bold tracking-wide inline-flex items-center gap-1.5">
          <span className="text-sm leading-none">$</span> DEPOSIT
        </Link>
        <Link href="/portal/account?tab=withdrawal" className="h-8 px-3 rounded-md border border-[#1fa971] text-[#1fa971] text-[11px] font-bold tracking-wide inline-flex items-center gap-1.5">
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="6" width="18" height="12" rx="2" />
            <path d="M3 10h18" />
          </svg>
          WITHDRAWAL
        </Link>
        <div className="flex-1" />
        <div className="flex items-end gap-4 pr-1">
          <HeaderStat label="FREE" value="$0.00" />
          <HeaderStat label="MARGIN" value="$0.00" />
          <HeaderStat label="EQUITY" value="$0.00" />
          <HeaderStat label="OPEN PL" value="$0.00" />
        </div>
        <div className="relative">
          <button type="button" onClick={() => setMenu((v) => !v)} className="w-8 h-8 rounded-full bg-[#e8edf3] text-[#5c6b80] flex items-center justify-center" title={name}>
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6">
              <circle cx="12" cy="8" r="3" />
              <path d="M5 19a7 7 0 0114 0" />
            </svg>
          </button>
          {menu && (
            <div className="absolute right-0 top-10 z-20 w-44 rounded-lg border border-[#e6e9ef] bg-white shadow-lg py-1">
              <p className="px-3 py-2 text-xs text-slate-500 truncate">{name || 'Cliente'}</p>
              <button type="button" onClick={logout} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50">Log out</button>
            </div>
          )}
        </div>
      </header>
      <div className="flex flex-1 min-h-0">
        <aside className="w-[68px] shrink-0 bg-[#f7f8fb] border-r border-[#e6e9ef] flex flex-col items-center py-3">
          {role && role !== 'CLIENT' && (
            <Link href="/dashboard" className="w-[60px] rounded-lg px-1 py-2 text-center text-[#8b95a7] hover:text-[#516074]">
              <svg className="w-5 h-5 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                <path strokeLinecap="round" d="M4 5h7v7H4zM13 5h7v4h-7zM13 12h7v7h-7zM4 15h7v4H4z" />
              </svg>
              <span className="block text-[10px] mt-1">Painel</span>
            </Link>
          )}
          {NAV.map((item) => {
            const active = item.href === '/portal' ? pathname === '/portal' : pathname.startsWith(item.href)
            return (
              <Link key={item.href} href={item.href} className={`w-[60px] rounded-lg px-1 py-2 text-center ${active ? 'text-[#2f6bff]' : 'text-[#8b95a7] hover:text-[#516074]'}`}>
                {item.icon === 'chart' ? (
                  <svg className="w-5 h-5 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                    <path strokeLinecap="round" d="M4 19V5M4 19h16" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 15l3-4 3 2 5-7" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                    <circle cx="12" cy="8" r="3" />
                    <path d="M5 19a7 7 0 0114 0" />
                  </svg>
                )}
                <span className="block text-[10px] mt-1">{item.label}</span>
              </Link>
            )
          })}
          <div className="mt-auto pb-2 text-center text-[10px] text-[#98a2b3] leading-tight">
            <p className="tabular-nums text-[#667085]">{clock}</p>
            <p>(UTC-03:00)</p>
            <p className="mt-3 font-semibold text-[#667085]">EN</p>
          </div>
        </aside>
        <div className="flex-1 min-w-0 min-h-0 overflow-hidden">{children}</div>
      </div>
    </div>
  )
}

function HeaderStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-right leading-tight">
      <p className="text-[10px] tracking-wide text-[#98a2b3]">{label}</p>
      <p className="text-[13px] font-semibold text-[#1fa971]">{value}</p>
    </div>
  )
}
