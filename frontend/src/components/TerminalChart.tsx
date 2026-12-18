'use client'
import React, { useEffect, useRef, useState } from 'react'

export interface TxBar {
  time: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

const TZ = 'America/Sao_Paulo'

export function TerminalChart({ bars, digits }: { bars: TxBar[]; digits: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const barsRef = useRef(bars)
  const digitsRef = useRef(digits)
  const hoverRef = useRef<number | null>(null)
  barsRef.current = bars
  digitsRef.current = digits
  hoverRef.current = hover

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const paint = () => draw(canvasRef.current, wrap, barsRef.current, digitsRef.current, hoverRef.current)
    paint()
    const observer = new ResizeObserver(paint)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [bars, digits, hover])

  function move(event: React.MouseEvent<HTMLDivElement>) {
    const wrap = wrapRef.current
    if (!wrap || bars.length === 0) return
    const rect = wrap.getBoundingClientRect()
    const x = event.clientX - rect.left
    const padLeft = 8
    const padRight = 72
    const plot = rect.width - padLeft - padRight
    const index = Math.round(((x - padLeft) / plot) * (bars.length - 1))
    const next = Math.max(0, Math.min(bars.length - 1, index))
    setHover(next)
  }

  const bar = hover != null ? bars[hover] : bars[bars.length - 1]
  const spanDays = bars.length > 1 && new Date(bars[bars.length - 1].time).getTime() - new Date(bars[0].time).getTime() > 36 * 60 * 60 * 1000

  return (
    <div
      ref={wrapRef}
      className="relative h-full min-h-[420px] bg-white overflow-hidden"
      onMouseMove={move}
      onMouseLeave={() => setHover(null)}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
      {bar && (
        <div className="absolute top-2 left-3 text-[11px] text-[#667085] bg-white/90 px-1 pointer-events-none">
          <b className="text-[#1d2433] mr-2">{/* symbol is outside */}</b>
          O: <b className="text-[#1d2433]">{bar.open.toFixed(digits)}</b>
          <span className="mx-2">H: <b className="text-[#1d2433]">{bar.high.toFixed(digits)}</b></span>
          L: <b className="text-[#1d2433]">{bar.low.toFixed(digits)}</b>
          <span className="mx-2">C: <b className="text-[#1d2433]">{bar.close.toFixed(digits)}</b></span>
          V: <b className="text-[#1d2433]">{formatVol(bar.volume)}</b>
          <span className="ml-2">{formatStamp(bar.time, spanDays)}</span>
        </div>
      )}
    </div>
  )
}

function formatVol(value: number) {
  if (!value) return '—'
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`
  return String(Math.round(value))
}

function formatStamp(time: string, withDate: boolean) {
  const date = new Date(time)
  if (withDate) {
    return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ })
  }
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ })
}

function draw(canvas: HTMLCanvasElement | null, wrap: HTMLDivElement, bars: TxBar[], digits: number, hover: number | null) {
  if (!canvas) return
  const width = wrap.clientWidth || 640
  const height = wrap.clientHeight || 480
  const ratio = window.devicePixelRatio || 1
  canvas.width = width * ratio
  canvas.height = height * ratio
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  if (bars.length === 0) return

  const padTop = 36
  const padBottom = 28
  const padRight = 72
  const padLeft = 8
  const volumeH = Math.max(78, Math.round(height * 0.2))
  const priceBottom = height - padBottom - volumeH
  let max = Math.max(...bars.map((b) => b.high))
  let min = Math.min(...bars.map((b) => b.low))
  const pad = (max - min) * 0.08 || max * 0.002 || 0.0001
  max += pad
  min -= pad
  const span = max - min || 1
  const plotW = width - padLeft - padRight
  const slot = plotW / bars.length
  const yOf = (value: number) => padTop + ((max - value) / span) * (priceBottom - padTop)

  ctx.strokeStyle = '#eef1f6'
  ctx.lineWidth = 1
  ctx.font = '11px Inter, sans-serif'
  ctx.fillStyle = '#98a2b3'
  ctx.textAlign = 'left'
  for (let i = 0; i <= 4; i++) {
    const y = padTop + ((priceBottom - padTop) * i) / 4
    ctx.beginPath()
    ctx.moveTo(padLeft, y)
    ctx.lineTo(width - padRight, y)
    ctx.stroke()
    ctx.fillText((max - (span * i) / 4).toFixed(digits), width - padRight + 8, y + 4)
  }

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
    const candleW = Math.max(2, slot * 0.62)
    ctx.fillRect(x - candleW / 2, top, candleW, body)
  })

  const focus = hover == null ? bars.length - 1 : hover
  const focusBar = bars[focus]
  const xFocus = padLeft + focus * slot + slot / 2
  ctx.save()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = '#9aa3b2'
  ctx.beginPath()
  ctx.moveTo(xFocus, padTop)
  ctx.lineTo(xFocus, height - padBottom)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(padLeft, yOf(focusBar.close))
  ctx.lineTo(width - padRight, yOf(focusBar.close))
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = focusBar.close >= focusBar.open ? '#3b5bfd' : '#5b6475'
  const tag = focusBar.close.toFixed(digits)
  const tagW = ctx.measureText(tag).width + 12
  const yTag = yOf(focusBar.close)
  ctx.fillRect(width - padRight, yTag - 9, tagW, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(tag, width - padRight + 6, yTag + 4)

  const vols = bars.map((b) => b.volume)
  const maxVol = Math.max(...vols, 1)
  const volTop = priceBottom + 16
  ctx.fillStyle = '#98a2b3'
  ctx.textAlign = 'left'
  ctx.fillText(`Volume: ${formatVol(focusBar.volume)}`, padLeft + 4, volTop - 4)
  ctx.textAlign = 'left'
  ctx.fillText(formatVol(maxVol), width - padRight + 8, volTop + 10)
  ctx.fillText(formatVol(maxVol / 2), width - padRight + 8, volTop + (height - padBottom - volTop) / 2)
  bars.forEach((bar, index) => {
    const x = padLeft + index * slot + slot / 2
    const h = (bar.volume / maxVol) * (height - padBottom - volTop)
    ctx.fillStyle = bar.close >= bar.open ? '#8fd4b0' : '#f3a3a3'
    const candleW = Math.max(2, slot * 0.62)
    ctx.fillRect(x - candleW / 2, height - padBottom - h, candleW, Math.max(1, h))
  })

  const spanDays = new Date(bars[bars.length - 1].time).getTime() - new Date(bars[0].time).getTime() > 36 * 60 * 60 * 1000
  const tickCount = spanDays ? 4 : 5
  ctx.textAlign = 'center'
  for (let i = 0; i < tickCount; i++) {
    const index = Math.round((i / (tickCount - 1)) * (bars.length - 1))
    if (Math.abs(index - focus) < Math.max(2, bars.length / 18)) continue
    const x = padLeft + index * slot + slot / 2
    ctx.fillStyle = '#98a2b3'
    ctx.fillText(formatStamp(bars[index].time, spanDays), x, height - 8)
  }
  const mark = formatStamp(focusBar.time, spanDays)
  const markW = ctx.measureText(mark).width + 14
  const markX = Math.max(padLeft + markW / 2, Math.min(width - padRight - markW / 2, xFocus))
  ctx.fillStyle = '#1d2433'
  ctx.fillRect(markX - markW / 2, height - 22, markW, 18)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(mark, markX, height - 9)
}
