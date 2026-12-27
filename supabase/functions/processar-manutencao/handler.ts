import { criarEmails, enviarLote } from '../notificar-formandos/mensagem.ts'

type Resultado = { data: unknown; error: unknown }
type Banco = { rpc: (nome: string, argumentos?: Record<string, unknown>) => PromiseLike<Resultado> }
type Item = { id: string; tentativa_id: string; email: string; mensagem: string; previsao_fim: string }
type Dependencias = { segredo: string | undefined; chave: string | undefined; banco: () => Banco; transporte?: typeof fetch }

export async function processarManutencao(req: Request, deps: Dependencias) {
  const reply = (status: number, resultado: string) => Response.json({ resultado }, { status, headers: { 'Cache-Control': 'no-store' } })
  if (req.method !== 'POST') return reply(405, 'Método inválido')
  if (!deps.segredo || req.headers.get('x-notificacoes-secret') !== deps.segredo) return reply(401, 'Não autorizado')
  if (!deps.chave) return reply(503, 'Serviço indisponível')
  try {
    const db = deps.banco()
    const { data, error } = await db.rpc('reivindicar_email_manutencao')
    if (error || !Array.isArray(data)) return reply(503, 'Falha ao obter aviso')
    const item = data[0] as Item | undefined
    if (!item) return reply(200, 'Sem avisos pendentes')
    let estado: string, ids: string[] = []
    try {
      const horario = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(item.previsao_fim))
      const emails = criarEmails([{ id: item.id, nome: '', email: item.email }], 'Manutenção na Celevari', `${item.mensagem}\n\nPrevisão de término: ${horario} (horário de Brasília).`)
      ;({ estado, ids } = await enviarLote(deps.chave, item.tentativa_id, emails, deps.transporte))
    } catch { estado = 'indeterminado' }
    const resultado = await db.rpc('finalizar_email_manutencao', { p_id: item.id, p_estado: estado, p_provedor_id: ids[0] ?? null })
    return resultado.error || resultado.data !== true ? reply(503, 'Resultado não confirmado') : reply(200, estado)
  } catch {
    return reply(503, 'Serviço indisponível')
  }
}
