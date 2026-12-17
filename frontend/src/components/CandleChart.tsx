'use client'
import React, { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'

interface Bar {
  open: number
  high: number
  low: number
  close: number
  timestamp: string
}

export function CandleChart({
  ticker,
  light = false,
}: {
  ticker: string
  light?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await api.get<{ bars: Bar[] }>(`/market/${encodeURIComponent(ticker)}/bars?interval=1D&range=80`)
        if (cancelled) return
        setUpdatedAt(new Date())
        draw(canvasRef.current, data.bars || [], light)
        setError(data.bars?.length ? '' : 'Sem histórico para este ativo')
      } catch (err: any) {
        if (!cancelled) setError(err.message || 'Não foi possível carregar o gráfico')
      }
    }
    load()
    const timer = setInterval(load, 60 * 60 * 1000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [ticker, light])

  return (
    <div>
      <canvas ref={canvasRef} className="w-full h-64" />
      <p className={`text-[11px] mt-1 ${light ? 'text-slate-400' : 'text-gray-500'}`}>
        {error || (updatedAt ? `Gráfico carregado ${updatedAt.toLocaleTimeString()}` : 'Carregando gráfico…')}
        {' · '}cotação renovada de hora em hora
      </p>
    </div>
  )
}

function draw(canvas: HTMLCanvasElement | null, bars: Bar[], light: boolean) {
  if (!canvas) return
  const parent = canvas.parentElement
  const width = parent?.clientWidth || 640
  const height = 256
  const ratio = window.devicePixelRatio || 1
  canvas.width = width * ratio
  canvas.height = height * ratio
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)
  if (bars.length === 0) return

  const pad = 16
  const highs = bars.map((b) => b.high)
  const lows = bars.map((b) => b.low)
  const max = Math.max(...highs)
  const min = Math.min(...lows)
  const span = max - min || 1
  const slot = (width - pad * 2) / bars.length

  bars.forEach((bar, index) => {
    const x = pad + index * slot + slot / 2
    const yHigh = pad + ((max - bar.high) / span) * (height - pad * 2)
    const yLow = pad + ((max - bar.low) / span) * (height - pad * 2)
    const yOpen = pad + ((max - bar.open) / span) * (height - pad * 2)
    const yClose = pad + ((max - bar.close) / span) * (height - pad * 2)
    const up = bar.close >= bar.open
    ctx.strokeStyle = up ? '#16a34a' : '#dc2626'
    ctx.fillStyle = up ? '#16a34a' : '#dc2626'
    ctx.beginPath()
    ctx.moveTo(x, yHigh)
    ctx.lineTo(x, yLow)
    ctx.stroke()
    const top = Math.min(yOpen, yClose)
    const body = Math.max(1, Math.abs(yClose - yOpen))
    ctx.fillRect(x - Math.max(2, slot * 0.28), top, Math.max(4, slot * 0.56), body)
  })

  ctx.fillStyle = light ? '#64748b' : '#94a3b8'
  ctx.font = '11px sans-serif'
  ctx.fillText(max.toFixed(2), 4, 14)
  ctx.fillText(min.toFixed(2), 4, height - 4)
}
