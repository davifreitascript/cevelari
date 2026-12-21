export const LIMITE_ENVIO = 20
export const LIMITE_24H = 50
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export interface Destinatario { id: string; nome: string; email: string }

export function validarEnvio(valor: unknown) {
  if (!valor || typeof valor !== 'object') return null
  const v = valor as Record<string, unknown>
  if (typeof v.id !== 'string' || !uuid.test(v.id) ||
    typeof v.assunto !== 'string' || typeof v.mensagem !== 'string' ||
    !Array.isArray(v.ids) || v.ids.length < 1 || v.ids.length > LIMITE_ENVIO ||
    !v.ids.every(id => typeof id === 'string' && uuid.test(id)) ||
    new Set(v.ids.map(id => String(id).toLowerCase())).size !== v.ids.length) return null
  const assunto = v.assunto.trim()
  const mensagem = v.mensagem.trim()
  // Control characters are rejected deliberately (including CR/LF in subject).
  /* eslint-disable no-control-regex */
  if (!assunto || assunto.length > 120 || /[\r\n\u0000-\u001f\u007f]/.test(assunto) ||
    !mensagem || mensagem.length > 3000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(mensagem)) return null
  /* eslint-enable no-control-regex */
  return { id: v.id, assunto, mensagem, ids: v.ids as string[] }
}

export function escapar(texto: string) {
  return texto.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export function criarEmails(destinatarios: Destinatario[], assunto: string, mensagem: string) {
  const vistos = new Set<string>()
  return destinatarios.map(d => {
    const email = d.email.trim().toLowerCase()
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || vistos.has(email)) throw new Error('Destinatários inválidos ou duplicados.')
    vistos.add(email)
    return {
      from: 'Celevari <notificacoes@celevari.com.br>',
      to: [email],
      reply_to: 'suporte@celevari.com.br',
      subject: assunto,
      text: mensagem + '\n\nCelevari — https://celevari.com.br\nDúvidas? suporte@celevari.com.br',
      html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f5f3ef;font-family:Arial,sans-serif;color:#28241e"><div style="max-width:560px;margin:24px auto;background:#fff;border:1px solid #e5e0d7;border-radius:12px;padding:32px"><p style="font-family:Georgia,serif;letter-spacing:4px;color:#927340;font-size:24px;margin:0 0 24px"><img src="https://celevari.com.br/monograma-claro.png" width="30" height="32" alt="" style="display:inline-block;vertical-align:middle;margin-right:8px">CELEVARI</p><h1 style="font-family:Georgia,serif;font-size:25px">${escapar(assunto)}</h1><p style="line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere">${escapar(mensagem).replace(/\r?\n/g, '<br>')}</p><hr style="border:0;border-top:1px solid #e5e0d7;margin:24px 0"><p style="font-size:13px;color:#63594a">Celevari · <a href="https://celevari.com.br">Acessar plataforma</a><br>Dúvidas? <a href="mailto:suporte@celevari.com.br">suporte@celevari.com.br</a></p></div></body></html>`,
    }
  })
}

export async function enviarLote(chave: string, id: string, emails: ReturnType<typeof criarEmails>, transporte = fetch) {
  let estado = 'indeterminado'
  let ids: string[] = []
  try {
    const res = await transporte('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json', 'Idempotency-Key': `formandos/${id}`, 'X-Batch-Validation': 'strict' },
      body: JSON.stringify(emails),
      signal: AbortSignal.timeout(15000),
    })
    if (res.ok) {
      const dados = await res.json()
      if (Array.isArray(dados.data) && dados.data.length === emails.length && dados.data.every((item: { id?: unknown }) => typeof item?.id === 'string' && item.id.length > 0) && new Set(dados.data.map((item: {id: string})=>item.id)).size===emails.length) {
        ids = dados.data.map((item: { id: string }) => item.id)
        estado = 'aceito'
      }
    } else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 409) estado = 'rejeitado'
  } catch { /* Never retry an unknown result automatically. */ }
  return { estado, ids }
}

export function validarHorario(valor: unknown, agora = Date.now()) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(valor)) return null
  const t = Date.parse(valor)
  return Number.isFinite(t) && t >= agora + 120000 && t <= agora + 30*86400000 ? valor : null
}
