import { lerPersonalizacao, salvarPersonalizacao } from './privacidadePreferencias.ts'

// Preferência visual compartilhada pelos dois painéis, sem dependência do login.
const CHAVE_MENU = 'celevari.painel.menu-recolhido'
let emMemoria = false

export function lerPreferenciaMenu() {
  try {
    const valor = lerPersonalizacao(CHAVE_MENU)
    if (valor !== null) emMemoria = valor === '1'
  } catch { /* Armazenamento indisponível: preservar a preferência durante a navegação. */ }
  return emMemoria
}

export function salvarPreferenciaMenu(recolhido: boolean) {
  emMemoria = recolhido
  try { salvarPersonalizacao(CHAVE_MENU, recolhido ? '1' : '0') }
  catch { /* O menu funciona mesmo quando o armazenamento é bloqueado. */ }
}

const CHAVE_LARGURA = 'celevari.painel.menu-largura'
export const LARGURA_RECOLHIDA = 76
export const LARGURA_PADRAO = 256
export const LARGURA_MINIMA = 224
export const LARGURA_MAXIMA = 360
const LIMIAR_RECOLHER = 150
let larguraEmMemoria = LARGURA_PADRAO

export function limitarLarguraArraste(largura: number) {
  return Math.round(Math.min(LARGURA_MAXIMA, Math.max(LARGURA_RECOLHIDA,
    Number.isFinite(largura) ? largura : LARGURA_PADRAO)))
}

export function finalizarLargura(largura: number) {
  const limitada = limitarLarguraArraste(largura)
  return limitada < LIMIAR_RECOLHER ? LARGURA_RECOLHIDA : Math.max(LARGURA_MINIMA, limitada)
}

export function ajustarLarguraTeclado(largura: number, tecla: string) {
  switch (tecla) {
    case 'Home': return LARGURA_RECOLHIDA
    case 'End': return LARGURA_MAXIMA
    case 'ArrowLeft': return largura <= LARGURA_MINIMA ? LARGURA_RECOLHIDA : Math.max(LARGURA_MINIMA, largura - 16)
    case 'ArrowRight': return Math.min(LARGURA_MAXIMA, Math.max(LARGURA_MINIMA, largura + 16))
    default: return largura
  }
}

export function lerPreferenciaLargura() {
  try {
    const valor = lerPersonalizacao(CHAVE_LARGURA)
    if (valor !== null && Number.isFinite(Number(valor)) && Number(valor) >= LARGURA_MINIMA && Number(valor) <= LARGURA_MAXIMA) {
      larguraEmMemoria = Math.round(Number(valor))
    }
  } catch { /* Preservar a preferência em memória quando necessário. */ }
  return larguraEmMemoria
}

export function salvarPreferenciaLargura(largura: number) {
  larguraEmMemoria = Math.max(LARGURA_MINIMA, limitarLarguraArraste(largura))
  try { salvarPersonalizacao(CHAVE_LARGURA, String(larguraEmMemoria)) }
  catch { /* O redimensionamento continua disponível. */ }
}
