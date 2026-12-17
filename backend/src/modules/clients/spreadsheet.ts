import * as XLSX from 'xlsx'

export interface ParsedClientRow {
  name: string
  email: string
  phone: string
  country: string
  interests: string[]
}

function norm(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

function looksLikePhone(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 8 || digits.length > 15) return false
  return !/[a-z]/i.test(value.replace(/ext\.?/gi, ''))
}

export function splitPackedLine(raw: string): ParsedClientRow | null {
  const text = String(raw || '').trim()
  if (!/[;\t|]/.test(text)) return null
  const parts = text.split(/[;\t|]/).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return null

  let email = ''
  let phone = ''
  const rest: string[] = []
  for (const part of parts) {
    if (!email && looksLikeEmail(part)) {
      email = part.toLowerCase()
      continue
    }
    if (!phone && looksLikePhone(part)) {
      phone = part.replace(/[^\d+]/g, '')
      continue
    }
    rest.push(part)
  }

  const name = rest[0] || ''
  if (!name || looksLikeEmail(name)) return null
  const country = rest.find((p) => p !== name && p.length <= 32 && !looksLikePhone(p)) || ''
  return { name, email, phone, country, interests: [] }
}

function headerKind(header: string): 'name' | 'email' | 'phone' | 'country' | 'interests' | '' {
  const n = norm(header)
  if (!n || n === 'p') return ''
  if (['nome', 'name', 'cliente', 'client', 'contato'].some((v) => n === v || n.startsWith(v))) return 'name'
  if (n.includes('mail')) return 'email'
  if (['telefone', 'phone', 'celular', 'telemovel', 'tel', 'whatsapp', 'mobile'].some((v) => n.includes(v))) return 'phone'
  if (n.includes('pais') || n.includes('country') || n === 'nacionalidade') return 'country'
  if (n.includes('interesse')) return 'interests'
  return ''
}

function rowLooksLikeHeader(cells: string[]): boolean {
  return cells.some((cell) => headerKind(cell) !== '')
}

function fieldsFromCells(headers: string[], cells: string[]): ParsedClientRow {
  const row: ParsedClientRow = { name: '', email: '', phone: '', country: '', interests: [] }
  headers.forEach((header, index) => {
    const value = String(cells[index] ?? '').trim()
    if (!value) return
    const kind = headerKind(header)
    if (kind === 'name' && !row.name) row.name = value
    else if (kind === 'email' && !row.email) row.email = value.toLowerCase()
    else if (kind === 'phone' && !row.phone) row.phone = value
    else if (kind === 'country' && !row.country) row.country = value
    else if (kind === 'interests') row.interests = value.split(/[,;/|]/).map((i) => i.trim()).filter(Boolean)
  })

  const packed = splitPackedLine(row.name)
  if (packed) {
    row.name = packed.name
    row.email = row.email || packed.email
    row.phone = row.phone || packed.phone
    row.country = row.country || packed.country
  }

  if (!row.email) {
    const found = cells.find((cell) => looksLikeEmail(cell))
    if (found) row.email = found.toLowerCase()
  }
  if (!row.phone) {
    const found = cells.find((cell) => looksLikePhone(cell))
    if (found) row.phone = found.replace(/[^\d+]/g, '')
  }
  return row
}

function matrixFromSheet(sheet: XLSX.WorkSheet): string[][] {
  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  }) as Array<Array<string | number | null>>
  return matrix
    .map((row) => (row || []).map((cell) => String(cell ?? '').trim()))
    .filter((row) => row.some(Boolean))
}

function unpackSingleColumn(matrix: string[][]): string[][] | null {
  const sample = matrix.slice(0, 8)
  const packed = sample.some((row) => (row[0] || '').includes(';'))
  const wide = sample.some((row) => row.filter(Boolean).length > 1)
  if (!packed || wide) return null
  const text = matrix.map((row) => row[0] || '').filter(Boolean).join('\n')
  const book = XLSX.read(text, { type: 'string', FS: ';' })
  const sheet = book.Sheets[book.SheetNames[0]]
  return sheet ? matrixFromSheet(sheet) : null
}

export function rowsFromWorkbook(fileName: string, mime: string, buffer: Buffer): ParsedClientRow[] {
  const head = buffer.slice(0, 800).toString('utf8')
  const isZip = buffer[0] === 0x50 && buffer[1] === 0x4b
  const looksCsv = /csv$/i.test(fileName) || mime.includes('csv') || (!isZip && head.includes(';'))

  let matrix: string[][]
  if (looksCsv) {
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '')
    const first = text.split(/\r?\n/).find((line) => line.trim()) || ''
    const semi = (first.match(/;/g) || []).length
    const comma = (first.match(/,/g) || []).length
    const book = XLSX.read(text, { type: 'string', FS: semi >= comma ? ';' : ',' })
    const sheet = book.Sheets[book.SheetNames[0]]
    matrix = sheet ? matrixFromSheet(sheet) : []
  } else {
    const book = XLSX.read(buffer, { type: 'buffer', cellDates: true })
    const sheet = book.Sheets[book.SheetNames[0]]
    if (!sheet) return []
    matrix = unpackSingleColumn(matrixFromSheet(sheet)) || matrixFromSheet(sheet)
  }

  if (matrix.length === 0) return []

  const header = rowLooksLikeHeader(matrix[0])
  const headers = header ? matrix[0] : ['nome', 'telefone', 'email', 'pais', 'interesses']
  const body = header ? matrix.slice(1) : matrix

  return body
    .map((cells) => fieldsFromCells(headers, cells))
    .filter((row) => row.name)
}
