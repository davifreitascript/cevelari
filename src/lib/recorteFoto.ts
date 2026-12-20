export type Ajuste = { zoom: number; x: number; y: number }
export const ajusteInicial: Ajuste = { zoom: 1, x: 50, y: 50 }

export function enquadramento(largura: number, altura: number, ajuste: Ajuste) {
  const proporcao = 4 / 5
  const w = Math.min(largura, altura * proporcao) / ajuste.zoom
  const h = w / proporcao
  return { w, h, x: (largura - w) * ajuste.x / 100, y: (altura - h) * ajuste.y / 100 }
}
