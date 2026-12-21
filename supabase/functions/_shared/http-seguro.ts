// Shared HTTP protections for browser-facing JSON Edge Functions.
const origens = new Set(['https://celevari.com.br', 'https://celevari.vercel.app', 'http://localhost:5173'])

export function origemPermitida(req: Request): boolean {
  const origem = req.headers.get('origin')
  return origem === null || origens.has(origem)
}

export function cabecalhosJson(req: Request): Record<string, string> {
  const origem = req.headers.get('origin')
  return {
    ...(origem && origens.has(origem) ? { 'Access-Control-Allow-Origin': origem } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  }
}

export class ErroCorpo extends Error {
  readonly status: number
  constructor(status: number) { super('Corpo inválido'); this.status = status }
}

// Enforce the byte limit while streaming, even without Content-Length.
export async function lerJsonLimitado(req: Request, limite: number, limiteCaracteres?: number): Promise<Record<string, unknown>> {
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ErroCorpo(415)
  }
  const leitor = req.body?.getReader()
  if (!leitor) throw new ErroCorpo(400)
  const partes: Uint8Array[] = []
  let tamanho = 0
  try {
    while (true) {
      const { done, value } = await leitor.read()
      if (done) break
      tamanho += value.byteLength
      if (tamanho > limite) {
        await leitor.cancel().catch(() => {})
        throw new ErroCorpo(413)
      }
      partes.push(value)
    }
    const bytes = new Uint8Array(tamanho)
    let offset = 0
    for (const parte of partes) { bytes.set(parte, offset); offset += parte.byteLength }
    const texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    if (limiteCaracteres !== undefined && texto.length > limiteCaracteres) throw new ErroCorpo(413)
    const dados: unknown = JSON.parse(texto)
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new ErroCorpo(400)
    return dados as Record<string, unknown>
  } catch (erro) {
    if (erro instanceof ErroCorpo) throw erro
    throw new ErroCorpo(400)
  } finally {
    leitor.releaseLock()
  }
}
