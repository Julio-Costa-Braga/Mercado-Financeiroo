export function extractPhones(...sources: Array<string | null | undefined>): string[] {
  const found: string[] = []
  const seen = new Set<string>()
  for (const source of sources) {
    if (!source) continue
    for (const chunk of source.split(/[;,/|\n]/)) {
      const digits = chunk.replace(/\D/g, '')
      if (digits.length < 8 || digits.length > 15 || seen.has(digits)) continue
      seen.add(digits)
      found.push(digits)
    }
  }
  return found
}
