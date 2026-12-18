'use client'
import React, { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'

export interface TerminalBar {
  open: number
  high: number
  low: number
  close: number
  volume?: string | null
  timestamp: string
}

export function TerminalChart({
  ticker,
  interval,
  digits,
  onLast,
}: {
  ticker: string
  interval: string
  digits: number
  onLast?: (bar: TerminalBar | null) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const onLastRef = useRef(onLast)
  const [bars, setBars] = useState<TerminalBar[]>([])
  const [error, setError] = useState('')
  onLastRef.current = onLast

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await api.get<{ bars: TerminalBar[] }>(
          `/market/${encodeURIComponent(ticker)}/bars?interval=${encodeURIComponent(interval)}&range=160`,
        )
        if (cancelled) return
        const rows = data.bars || []
        setBars(rows)
        onLastRef.current?.(rows[rows.length - 1] || null)
        setError(rows.length ? '' : 'Sem histórico para este ativo')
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
  }, [ticker, interval])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const drawNow = () => draw(canvasRef.current, wrap, bars, digits)
    drawNow()
    const observer = new ResizeObserver(drawNow)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [bars, digits])

  return (
    <div ref={wrapRef} className="relative h-full min-h-[420px] bg-white overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      {error && <p className="absolute left-4 bottom-4 text-xs text-slate-400">{error}</p>}
    </div>
  )
}

function draw(canvas: HTMLCanvasElement | null, wrap: HTMLDivElement, bars: TerminalBar[], digits: number) {
  if (!canvas) return
  const width = wrap.clientWidth || 640
  const height = wrap.clientHeight || 480
  const ratio = window.devicePixelRatio || 1
  canvas.width = width * ratio
  canvas.height = height * ratio
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  if (bars.length === 0) return

  const padTop = 28
  const padBottom = 28
  const padRight = 72
  const padLeft = 8
  const volumeH = Math.max(70, Math.round(height * 0.18))
  const priceBottom = height - padBottom - volumeH
  const highs = bars.map((b) => b.high)
  const lows = bars.map((b) => b.low)
  let max = Math.max(...highs)
  let min = Math.min(...lows)
  const pad = (max - min) * 0.08 || Math.abs(max) * 0.002 || 0.0001
  max += pad
  min -= pad
  const span = max - min || 1
  const plotW = width - padLeft - padRight
  const slot = plotW / bars.length

  ctx.strokeStyle = '#eef1f6'
  ctx.lineWidth = 1
  ctx.fillStyle = '#98a2b3'
  ctx.font = '11px Inter, sans-serif'
  ctx.textAlign = 'left'
  for (let i = 0; i <= 4; i++) {
    const y = padTop + ((priceBottom - padTop) * i) / 4
    ctx.beginPath()
    ctx.moveTo(padLeft, y)
    ctx.lineTo(width - padRight, y)
    ctx.stroke()
    const price = max - (span * i) / 4
    ctx.fillText(price.toFixed(digits), width - padRight + 8, y + 4)
  }

  const yOf = (value: number) => padTop + ((max - value) / span) * (priceBottom - padTop)
  bars.forEach((bar, index) => {
    const x = padLeft + index * slot + slot / 2
    const up = bar.close >= bar.open
    ctx.strokeStyle = up ? '#1fad6a' : '#ef4d4d'
    ctx.fillStyle = up ? '#1fad6a' : '#ef4d4d'
    ctx.beginPath()
    ctx.moveTo(x, yOf(bar.high))
    ctx.lineTo(x, yOf(bar.low))
    ctx.stroke()
    const top = Math.min(yOf(bar.open), yOf(bar.close))
    const body = Math.max(1, Math.abs(yOf(bar.close) - yOf(bar.open)))
    const candleW = Math.max(3, slot * 0.62)
    ctx.fillRect(x - candleW / 2, top, candleW, body)
  })

  const last = bars[bars.length - 1]
  const yLast = yOf(last.close)
  ctx.save()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = '#9aa3b2'
  ctx.beginPath()
  ctx.moveTo(padLeft, yLast)
  ctx.lineTo(width - padRight, yLast)
  ctx.stroke()
  ctx.restore()
  const upLast = last.close >= last.open
  ctx.fillStyle = upLast ? '#1fad6a' : '#5b6475'
  const tag = last.close.toFixed(digits)
  const tagW = ctx.measureText(tag).width + 12
  ctx.fillRect(width - padRight, yLast - 9, tagW, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(tag, width - padRight + 6, yLast + 4)

  const vols = bars.map((b) => Number(b.volume || 0))
  const maxVol = Math.max(...vols, 1)
  const volTop = priceBottom + 8
  bars.forEach((bar, index) => {
    const x = padLeft + index * slot + slot / 2
    const h = (Number(bar.volume || 0) / maxVol) * (height - padBottom - volTop)
    ctx.fillStyle = bar.close >= bar.open ? '#8fd4b0' : '#f3a3a3'
    const candleW = Math.max(3, slot * 0.62)
    ctx.fillRect(x - candleW / 2, height - padBottom - h, candleW, h)
  })

  ctx.fillStyle = '#98a2b3'
  ctx.textAlign = 'center'
  const stamps = [0, Math.floor(bars.length / 2), bars.length - 1]
  stamps.forEach((index) => {
    const bar = bars[index]
    if (!bar) return
    const x = padLeft + index * slot + slot / 2
    const label = new Date(bar.timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    ctx.fillText(label, x, height - 8)
  })
}
