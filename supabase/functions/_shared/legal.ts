export const VERSAO_LEGAL = '1.2'
export function aceiteValido(termos: unknown, privacidade: unknown, aceite: unknown): boolean {
  return termos === VERSAO_LEGAL && privacidade === VERSAO_LEGAL && aceite === true
}
