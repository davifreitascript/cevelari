export type AjusteImagem = { zoom: number; x: number; y: number; giro: number }
export type DestinoImagem = 'avatar' | 'capa'
export const AJUSTE_INICIAL: AjusteImagem = { zoom: 1, x: 50, y: 50, giro: 0 }
export const formatoRecorte = { avatar: { largura: 768, altura: 768 }, capa: { largura: 1600, altura: 400 } }
export const limitar = (n: number, minimo: number, maximo: number) => Math.max(minimo, Math.min(maximo, n))

export function calcularRecorte(w: number, h: number, proporcao: number, ajuste: AjusteImagem) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(proporcao) || w <= 0 || h <= 0 || proporcao <= 0) throw new Error('Dimensões inválidas')
  const giro = ((Math.round(ajuste.giro / 90) * 90) % 360 + 360) % 360
  const largura = giro % 180 === 0 ? w : h
  const altura = giro % 180 === 0 ? h : w
  const zoom = limitar(ajuste.zoom, 1, 4)
  const recorteW = Math.min(largura, altura * proporcao) / zoom
  const recorteH = recorteW / proporcao
  const excessoX = Math.max(0, largura - recorteW), excessoY = Math.max(0, altura - recorteH)
  return { largura, altura, giro, w: recorteW, h: recorteH, excessoX, excessoY, x: excessoX * limitar(ajuste.x, 0, 100) / 100, y: excessoY * limitar(ajuste.y, 0, 100) / 100 }
}

export function desenharRecorte(canvas: HTMLCanvasElement, imagem: HTMLImageElement, ajuste: AjusteImagem) {
  const c = calcularRecorte(imagem.naturalWidth, imagem.naturalHeight, canvas.width / canvas.height, ajuste)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Editor de imagem indisponível')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.scale(canvas.width / c.w, canvas.height / c.h)
  ctx.translate(-c.x + c.largura / 2, -c.y + c.altura / 2)
  ctx.rotate(c.giro * Math.PI / 180)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(imagem, -imagem.naturalWidth / 2, -imagem.naturalHeight / 2)
  ctx.restore()
}
export async function exportarRecorte(imagem: HTMLImageElement, destino: DestinoImagem, ajuste: AjusteImagem) {
  const canvas = document.createElement('canvas')
  canvas.width = formatoRecorte[destino].largura
  canvas.height = formatoRecorte[destino].altura
  desenharRecorte(canvas, imagem, ajuste)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Falha ao gerar recorte')), 'image/jpeg', .92))
  if (!blob.size || blob.size > 5 * 1024 * 1024) throw new Error('Recorte excede o limite')
  return new File([blob], destino + '.jpg', { type: 'image/jpeg' })
}
