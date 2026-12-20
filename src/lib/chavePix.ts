export type TipoChavePix = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'

// Local da operação, não corresponde à cidade de residência do formando.
export const CIDADE_OPERACAO_PIX = 'SALVADOR'

export const tiposChavePix: Record<TipoChavePix, string> = {
  aleatoria: 'Chave aleatória',
  cpf: 'CPF',
  cnpj: 'CNPJ',
  telefone: 'Telefone',
  email: 'E-mail',
}

export const sugestoesChavePix: Record<TipoChavePix, string> = {
  cpf: '000.000.000-00',
  cnpj: '00.000.000/0000-00',
  telefone: '(00) 00000-0000',
  email: 'nome@exemplo.com',
  aleatoria: '00000000-0000-0000-0000-000000000000',
}

function agrupar(valor: string, tamanhos: number[], separadores: string[]) {
  let inicio = 0
  let resultado = ''
  for (let i = 0; i < tamanhos.length && inicio < valor.length; i++) {
    if (i > 0) resultado += separadores[i - 1]
    const fim = inicio + tamanhos[i]
    resultado += valor.slice(inicio, fim)
    inicio = fim
  }
  // Não trunque chaves longas: a validação deve rejeitá-las.
  if (inicio < valor.length) resultado += valor.slice(inicio)
  return resultado
}

export function formatarChavePix(tipo: TipoChavePix, valor: string): string {
  if (tipo === 'email') return valor
  if (tipo === 'aleatoria') {
    if (!/^[a-f0-9\s-]*$/i.test(valor)) return valor
    return agrupar(valor.replace(/[\s-]/g, '').toLowerCase(), [8, 4, 4, 4, 12], ['-', '-', '-', '-'])
  }
  if (tipo === 'cpf' || tipo === 'cnpj') {
    if (!/^[\d.\/\s-]*$/.test(valor)) return valor
    const numeros = valor.replace(/\D/g, '')
    return tipo === 'cpf'
      ? agrupar(numeros, [3, 3, 3, 2], ['.', '.', '-'])
      : agrupar(numeros, [2, 3, 3, 4, 2], ['.', '.', '/', '-'])
  }
  if (!/^[+\d()\s-]*$/.test(valor)) return valor
  const texto = valor.trim()
  if (texto === '+' || texto === '+5') return texto
  if (texto.startsWith('+') && !texto.startsWith('+55')) return valor
  if (texto.indexOf('+', 1) !== -1) return valor
  const numeros = texto.replace(/\D/g, '')
  const internacional = texto.startsWith('+55') || /^55\d{10,11}$/.test(texto)
  const nacional = internacional ? numeros.slice(2) : numeros
  if (!nacional) return internacional ? '+55' : ''
  const ddd = nacional.slice(0, 2)
  const restante = nacional.slice(2)
  const primeiro = restante.length > 8 ? 5 : 4
  const formatado = '(' + ddd + (ddd.length === 2 && restante.length ? ') ' : '')
    + restante.slice(0, primeiro) + (restante.length > primeiro ? '-' + restante.slice(primeiro) : '')
  return (internacional ? '+55 ' : '') + formatado
}

export function normalizarChavePix(tipo: TipoChavePix, valor: string): string {
  const chave = valor.trim()
  if (tipo === 'cpf' || tipo === 'cnpj') return chave.replace(/[./\s-]/g, '')
  if (tipo === 'telefone') {
    const limpo = chave.replace(/[()\s-]/g, '')
    if (/^\d{10,11}$/.test(limpo)) return '+55' + limpo
    if (/^55\d{10,11}$/.test(chave)) return '+' + limpo
    return limpo
  }
  return chave.toLowerCase()
}

function validarDocumento(chave: string): boolean {
  if (!/^\d+$/.test(chave) || /^(\d)\1+$/.test(chave)) return false
  const numeros = chave.split('').map(Number)
  if (numeros.length === 11) {
    for (let tamanho = 9; tamanho <= 10; tamanho++) {
      const soma = numeros.slice(0, tamanho).reduce((total, n, i) => total + n * (tamanho + 1 - i), 0)
      const resto = (soma * 10) % 11
      if ((resto === 10 ? 0 : resto) !== numeros[tamanho]) return false
    }
    return true
  }
  if (numeros.length === 14) {
    const pesos = [[5,4,3,2,9,8,7,6,5,4,3,2], [6,5,4,3,2,9,8,7,6,5,4,3,2]]
    return pesos.every((lista, etapa) => {
      const resto = lista.reduce((total, peso, i) => total + numeros[i] * peso, 0) % 11
      return (resto < 2 ? 0 : 11 - resto) === numeros[12 + etapa]
    })
  }
  return false
}

export function validarChavePix(tipo: TipoChavePix, chave: string): boolean {
  if (new TextEncoder().encode(chave).length > 77) return false
  switch (tipo) {
    case 'cpf': return chave.length === 11 && validarDocumento(chave)
    case 'cnpj': return chave.length === 14 && validarDocumento(chave)
    case 'telefone': return /^\+55[1-9]\d{9,10}$/.test(chave)
    case 'email': return /^[!-~]+$/.test(chave) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chave)
    case 'aleatoria': return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(chave)
  }
}
