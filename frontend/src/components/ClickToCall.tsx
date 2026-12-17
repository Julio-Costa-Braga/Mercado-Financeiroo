'use client'
import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [box, setBox] = useState({ top: 0, left: 0 })

  useEffect(() => {
    if (!open) return
    function place() {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = 220
      setBox({
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      })
    }
    place()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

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
        ref={buttonRef}
        type="button"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          if (phones.length === 1) {
            dial(phones[0])
            return
          }
          setOpen((value) => !value)
        }}
        className={className || 'text-xs font-medium text-market-accent hover:underline'}
      >
        {label}
      </button>
      {open && createPortal(
        <>
          <button
            type="button"
            aria-label="Fechar"
            className="fixed inset-0 z-[80] cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            style={{ top: box.top, left: box.left }}
            className="fixed z-[90] w-56 max-h-56 overflow-y-auto rounded-xl border border-market-border bg-market-card shadow-xl"
          >
            <p className="px-3 pt-2 pb-1 text-[11px] text-gray-500">Escolher número</p>
            {phones.map((phone) => (
              <button
                key={phone}
                type="button"
                onClick={() => dial(phone)}
                className="block w-full text-left px-3 py-2 text-sm text-gray-100 hover:bg-market-bg"
              >
                {phone}
              </button>
            ))}
          </div>
        </>,
        document.body,
      )}
    </>
  )
}
