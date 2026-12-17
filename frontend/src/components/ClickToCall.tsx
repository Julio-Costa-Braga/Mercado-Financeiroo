'use client'
import React, { useState } from 'react'
import { extractPhones } from '@/lib/phones'

export function ClickToCall({
  sources,
  label = 'Ligar',
  className = '',
}: {
  sources: Array<string | null | undefined>
  label?: string
  className?: string
}) {
  const phones = extractPhones(...sources)
  const [open, setOpen] = useState(false)
  if (phones.length === 0) return null

  function dial(phone: string) {
    const link = document.createElement('a')
    link.href = `sip:${phone}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className || 'text-xs font-medium text-market-accent hover:underline'}
      >
        {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-market-card border border-market-border p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold text-white">Escolher número</h3>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              A chamada abre no MicroSIP, usando a conta Zadarma já registrada neste computador.
            </p>
            <div className="space-y-2">
              {phones.map((phone) => (
                <button
                  key={phone}
                  type="button"
                  onClick={() => dial(phone)}
                  className="w-full text-left px-3 py-2 rounded-xl border border-market-border text-sm text-gray-100 hover:border-market-accent"
                >
                  {phone}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setOpen(false)} className="mt-4 text-xs text-gray-500 hover:text-gray-300">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </>
  )
}
