export const LIMITE_COMPROVANTE = 5 * 1024 * 1024
export const formatosComprovante = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' } as const
export type MimeComprovante = keyof typeof formatosComprovante
export function mimeComprovante(valor: string): valor is MimeComprovante {
  return Object.hasOwn(formatosComprovante, valor)
}
export function tamanhoDeclarado(valor: string | null): number {
  if (valor === null) return 200
  if (!/^\d+$/.test(valor) || Number(valor) === 0) return 400
  return !Number.isSafeInteger(Number(valor)) || Number(valor) > LIMITE_COMPROVANTE ? 413 : 200
}
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const b of bytes) {
    crc ^= b
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
export function conteudoComprovante(b: Uint8Array, mime: MimeComprovante): boolean {
  if (!b.length || b.length > LIMITE_COMPROVANTE) return false
  const match = (o: number, s: number[]) => s.every((v, i) => b[o+i] === v)
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
  if (mime === 'application/pdf') {
    // Structural screening, not a malware scan. Never preview PDF inline.
    const dec = new TextDecoder('latin1')
    return b.length >= 32 && /^%PDF-[12]\.\d/.test(dec.decode(b.subarray(0, 8))) &&
      /startxref\s+\d+\s+%%EOF\s*$/.test(dec.decode(b.subarray(Math.max(0, b.length-1024))))
  }
  if (mime === 'image/png') {
    if (b.length < 57 || !match(0,[137,80,78,71,13,10,26,10])) return false
    let pos = 8, idat = false, primeiro = true
    while (pos + 12 <= b.length) {
      const len = view.getUint32(pos), end = pos + 12 + len
      if (end > b.length) return false
      const tipo = String.fromCharCode(...b.subarray(pos+4,pos+8))
      if (!/^[A-Za-z]{4}$/.test(tipo) || crc32(b.subarray(pos+4,end-4)) !== view.getUint32(end-4)) return false
      if (primeiro) {
        if (tipo !== 'IHDR' || len !== 13) return false
        const w = view.getUint32(pos+8), h = view.getUint32(pos+12)
        if (!w || !h || w*h > 40_000_000) return false
        primeiro = false
      } else if (tipo === 'IHDR') return false
      if (tipo === 'IDAT' && len > 0) idat = true
      if (tipo === 'IEND') return len === 0 && idat && end === b.length
      pos = end
    }
    return false
  }
  if (b.length < 16 || !match(0,[255,216]) || !match(b.length-2,[255,217])) return false
  // Walk JPEG segments up through the first scan; reject malformed lengths and missing frame.
  let pos = 2, frame = false
  while (pos + 4 <= b.length) {
    if (b[pos++] !== 255) return false
    while (b[pos] === 255) pos++
    const marker = b[pos++]
    if (pos+2 > b.length) return false
    const len = view.getUint16(pos)
    if (len < 2 || pos+len > b.length-2) return false
    if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
      if (len < 8) return false
      const h = view.getUint16(pos+3), w = view.getUint16(pos+5)
      if (!h || !w || w*h > 40_000_000) return false
      frame = true
    }
    if (marker === 0xda) return frame && pos+len < b.length-2
    pos += len
  }
  return false
}
export function caminhoComprovante(id: string, sha: string, mime: MimeComprovante) {
  return id + '/' + sha + '.' + formatosComprovante[mime]
}
