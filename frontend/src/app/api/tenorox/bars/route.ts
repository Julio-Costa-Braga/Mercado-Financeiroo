import { NextRequest, NextResponse } from 'next/server'
import { tenoroxBars } from '@/lib/tenoroxServer'

const API = process.env.NEXT_PUBLIC_API_URL || 'https://mercado-financeiroo.onrender.com'

export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization') || ''
  if (!auth) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const me = await fetch(`${API}/api/v1/auth/me`, { headers: { Authorization: auth } })
  if (!me.ok) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const symbol = req.nextUrl.searchParams.get('symbol') || ''
  const period = Number(req.nextUrl.searchParams.get('period') || '60')
  const count = Number(req.nextUrl.searchParams.get('count') || '90')
  if (!symbol) return NextResponse.json({ error: 'Símbolo obrigatório' }, { status: 400 })
  try {
    const bars = await tenoroxBars(symbol, period, count)
    return NextResponse.json({ bars })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Falha na TenoroX' }, { status: 502 })
  }
}
