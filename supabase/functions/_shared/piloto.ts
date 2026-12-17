// O segredo é configurado somente na Edge Function. Nunca persistir ou registrar em logs.
export function codigoPilotoValido(codigo: unknown, segredo: unknown): boolean {
  const formato = /^[0-9a-f]{64}$/
  if (typeof codigo !== 'string' || typeof segredo !== 'string' ||
    !formato.test(codigo) || !formato.test(segredo)) return false
  let diferenca = 0
  for (let i = 0; i < 64; i++) diferenca |= codigo.charCodeAt(i) ^ segredo.charCodeAt(i)
  return diferenca === 0
}
