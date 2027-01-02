// Escolha por navegador, sem identificador de conta ou envio ao servidor.
export const CHAVE_PRIVACIDADE = 'celevari.privacidade.v1'
export const VERSAO_PREFERENCIAS = 1
export const PRAZO_PREFERENCIAS = 180 * 24 * 60 * 60 * 1000
export const EVENTO_PRIVACIDADE = 'celevari:preferencias-privacidade'
export const EVENTO_ABRIR_PRIVACIDADE = 'celevari:abrir-privacidade'
const CHAVES_OPCIONAIS = ['celevari.tema', 'celevari.painel.menu-recolhido', 'celevari.painel.menu-largura'] as const
export type ChavePersonalizacao = typeof CHAVES_OPCIONAIS[number]
export type PreferenciasPrivacidade = { versao: number; personalizacao: boolean; atualizadoEm: number }
type Armazenamento = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let bloquearPersistencia = false

function armazenamento(): Armazenamento | null {
  try { return localStorage } catch { return null }
}

export function lerPreferenciasPrivacidade(agora = Date.now(), storage = armazenamento()): PreferenciasPrivacidade | null {
  try {
    const dado: unknown = JSON.parse(storage?.getItem(CHAVE_PRIVACIDADE) ?? 'null')
    if (!dado || typeof dado !== 'object') return null
    const p = dado as Partial<PreferenciasPrivacidade>
    if (p.versao !== VERSAO_PREFERENCIAS || typeof p.personalizacao !== 'boolean' ||
        typeof p.atualizadoEm !== 'number' || !Number.isFinite(p.atualizadoEm) ||
        p.atualizadoEm > agora || agora - p.atualizadoEm >= PRAZO_PREFERENCIAS) return null
    return { versao: p.versao, personalizacao: p.personalizacao, atualizadoEm: p.atualizadoEm }
  } catch { return null }
}

export function personalizacaoPermitida(storage = armazenamento()) {
  return !bloquearPersistencia && lerPreferenciasPrivacidade(Date.now(), storage)?.personalizacao === true
}

export function removerPersonalizacao(storage = armazenamento()) {
  // Nunca limpar sessão autenticada, preferências de segurança ou dados de Pix.
  for (const chave of CHAVES_OPCIONAIS) {
    try { storage?.removeItem(chave) } catch { /* Armazenamento indisponível. */ }
  }
}

export function salvarPreferenciasPrivacidade(personalizacao: boolean, storage = armazenamento()) {
  const preferencia: PreferenciasPrivacidade = { versao: VERSAO_PREFERENCIAS, personalizacao, atualizadoEm: Date.now() }
  let persistido = false
  try {
    if (storage) {
      storage.setItem(CHAVE_PRIVACIDADE, JSON.stringify(preferencia))
      persistido = true
    }
  } catch { /* Sem armazenamento, não habilitar persistência opcional. */ }
  bloquearPersistencia = !persistido
  if (!persistido) { try { storage?.removeItem(CHAVE_PRIVACIDADE) } catch { /* Bloqueio em memória. */ } }
  if (!personalizacao || !persistido) removerPersonalizacao(storage)
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_PRIVACIDADE))
  return { preferencia, persistido }
}

export function lerPersonalizacao(chave: ChavePersonalizacao) {
  const storage = armazenamento()
  if (!personalizacaoPermitida(storage)) return null
  try { return storage?.getItem(chave) ?? null } catch { return null }
}

export function salvarPersonalizacao(chave: ChavePersonalizacao, valor: string) {
  const storage = armazenamento()
  if (!personalizacaoPermitida(storage)) return
  try { storage?.setItem(chave, valor) } catch { /* A escolha continua funcionando em memória. */ }
}

export function abrirPreferenciasPrivacidade() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_ABRIR_PRIVACIDADE))
}
