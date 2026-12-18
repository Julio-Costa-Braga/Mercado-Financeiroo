const CALLING_CODES: Array<[string, string]> = [
  ['351', 'Portugal'],
  ['352', 'Luxemburgo'],
  ['353', 'Irlanda'],
  ['244', 'Angola'],
  ['258', 'Moçambique'],
  ['238', 'Cabo Verde'],
  ['245', 'Guiné-Bissau'],
  ['239', 'São Tomé e Príncipe'],
  ['55', 'Brasil'],
  ['54', 'Argentina'],
  ['34', 'Espanha'],
  ['33', 'França'],
  ['49', 'Alemanha'],
  ['44', 'Reino Unido'],
  ['39', 'Itália'],
  ['41', 'Suíça'],
  ['32', 'Bélgica'],
  ['31', 'Países Baixos'],
  ['1', 'EUA / Canadá'],
]

export function countryFromPhone(phone?: string | null): string | null {
  if (!phone) return null
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  const match = [...CALLING_CODES]
    .sort((a, b) => b[0].length - a[0].length)
    .find(([code]) => digits.startsWith(code) && digits.length >= code.length + 6)
  return match?.[1] || null
}

export function displayCountry(country?: string | null, phone?: string | null): string {
  const saved = (country || '').trim()
  if (saved) return saved
  return countryFromPhone(phone) || ''
}
