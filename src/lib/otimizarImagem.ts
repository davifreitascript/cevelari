// WebP quando o navegador oferece encoder; JPEG compatível caso contrário.
export async function exportarImagemCanvas(canvas: HTMLCanvasElement, qualidade = .85, formato: 'image/webp' | 'image/jpeg' = 'image/webp'): Promise<Blob> {
  const codificar = (mime: string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, mime, qualidade))
  let blob = await codificar(formato)
  if (!blob || blob.type !== formato) blob = await codificar('image/jpeg')
  if (!blob || !blob.size || !['image/webp', 'image/jpeg'].includes(blob.type)) throw new Error('Falha ao converter imagem')
  return blob
}
export async function reduzirImagem(arquivo: Blob, lado: number, qualidade = .82): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo)
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 40_000_000) throw new Error('Dimensões inválidas')
    const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * escala))
    canvas.height = Math.max(1, Math.round(bitmap.height * escala))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas indisponível')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await exportarImagemCanvas(canvas, qualidade)
    // Preserve transparência quando o encoder WebP não estiver disponível.
    if (blob.type === 'image/jpeg' && arquivo.type !== 'image/jpeg') return arquivo
    return escala === 1 && blob.size >= arquivo.size ? arquivo : blob
  } finally { bitmap.close() }
}
export async function otimizarEnvio(arquivo: File, lado = 1600): Promise<File> {
  try {
    const blob = await reduzirImagem(arquivo, lado, .85)
    if (blob === arquivo || blob.size > arquivo.size) return arquivo
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
    return new File([blob], 'imagem.' + ext, { type: blob.type })
  } catch { return arquivo }
}
