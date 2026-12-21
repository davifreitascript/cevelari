// Aceita apenas um código completo, sem misturar outros dados da área de transferência.
export function codigoCompletoColado(texto: string): string | null {
  const codigo = texto.replace(/[\s-]/g, '')
  return /^\d{6}$/.test(codigo) ? codigo : null
}
