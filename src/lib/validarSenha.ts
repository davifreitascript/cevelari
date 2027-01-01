// Política configurada no Supabase Auth: mínimo 12, letras maiúsculas e
// minúsculas, dígitos e símbolos. A validação definitiva permanece no servidor.
export const TAMANHO_MINIMO_SENHA = 12
const SIMBOLOS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~"

export function requisitosSenha(senha: string) {
  return {
    comprimento: Array.from(senha).length >= TAMANHO_MINIMO_SENHA,
    minuscula: /[a-z]/.test(senha),
    maiuscula: /[A-Z]/.test(senha),
    numero: /[0-9]/.test(senha),
    especial: Array.from(senha).some(caractere => SIMBOLOS.includes(caractere)),
  }
}

export function senhaValida(senha: string): boolean {
  return Object.values(requisitosSenha(senha)).every(Boolean)
}
