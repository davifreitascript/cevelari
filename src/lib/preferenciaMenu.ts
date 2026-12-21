// Preferência visual compartilhada pelos dois painéis, sem dependência do login.
const CHAVE_MENU = 'celevari.painel.menu-recolhido'
let emMemoria = false

export function lerPreferenciaMenu() {
  try {
    const valor = localStorage.getItem(CHAVE_MENU)
    if (valor !== null) emMemoria = valor === '1'
  } catch { /* Armazenamento indisponível: preservar a preferência durante a navegação. */ }
  return emMemoria
}

export function salvarPreferenciaMenu(recolhido: boolean) {
  emMemoria = recolhido
  try { localStorage.setItem(CHAVE_MENU, recolhido ? '1' : '0') }
  catch { /* O menu funciona mesmo quando o armazenamento é bloqueado. */ }
}
