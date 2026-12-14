export function requisitosSenha(senha: string) {
  return {
    comprimento: senha.length >= 8,
    maiuscula: /[A-Z]/.test(senha),
    numero: /[0-9]/.test(senha),
    especial: /[!-\/:-@[-`{-~]/.test(senha),
    comprimentoRecomendado: senha.length >= 12,
  }
}

export function senhaValida(senha: string): boolean {
  const requisitos = requisitosSenha(senha)

  return (
    requisitos.comprimento &&
    requisitos.maiuscula &&
    requisitos.numero &&
    requisitos.especial
  )
}