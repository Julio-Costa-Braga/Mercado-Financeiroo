import { NextRequest, NextResponse } from 'next/server'
import { tenoroxCatalog } from '@/lib/tenoroxServer'

const API = process.env.NEXT_PUBLIC_API_URL || 'https://mercado-financeiroo.onrender.com'

export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization') || ''
  if (!auth) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const me = await fetch(`${API}/api/v1/auth/me`, { headers: { Authorization: auth } })
  if (!me.ok) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  try {
    const catalog = await tenoroxCatalog()
    return NextResponse.json(catalog)
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Falha na TenoroX' }, { status: 502 })
  }
}
