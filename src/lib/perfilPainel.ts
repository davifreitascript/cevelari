export function textoPerfil(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ').slice(0, 160) : ''
}

export function nomePerfil(nome: unknown, metadata: Record<string, unknown> | undefined, email: unknown, area: 'admin' | 'formando' | 'moderador') {
  return textoPerfil(nome) || textoPerfil(metadata?.full_name) || textoPerfil(metadata?.name) ||
    textoPerfil(email).split('@')[0] || (area === 'admin' ? 'Administrador' : area === 'moderador' ? 'Moderador' : 'Formando')
}

export function iniciaisPerfil(nome: string) {
  const partes = textoPerfil(nome).split(' ').filter(Boolean)
  if (!partes.length) return '?'
  const primeira = Array.from(partes[0])
  const ultima = partes.length > 1 ? Array.from(partes[partes.length - 1])[0] : primeira[1]
  return (primeira[0] + (ultima ?? '')).toLocaleUpperCase('pt-BR')
}

// Apenas imagens históricas do Storage da Celevari; nunca URLs do provedor de login.
export function fotoPerfil(url: unknown, origemFotos?: string): string | undefined {
  if (typeof url !== 'string') return
  try {
    const foto = new URL(url)
    if (foto.protocol !== 'https:' || foto.username || foto.password) return
    if (origemFotos) {
      const base = new URL(origemFotos)
      if (foto.origin === base.origin && foto.pathname.startsWith(base.pathname.endsWith('/') ? base.pathname : base.pathname + '/')) return foto.href
    }
  } catch { /* Foto inválida: mostrar iniciais. */ }
}

export function escolherAvatarOficial(path: string | null | undefined, legado: unknown, origem: string | undefined, gerar: (p:string)=>string|null): string | null {
  if (path) return gerar(path)
  return fotoPerfil(legado,origem) ?? null
}
