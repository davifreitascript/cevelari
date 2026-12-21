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
      html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f5f3ef;font-family:Arial,sans-serif;color:#28241e"><div style="max-width:560px;margin:24px auto;background:#fff;border:1px solid #e5e0d7;border-radius:12px;padding:32px"><p style="font-family:Georgia,serif;letter-spacing:4px;color:#927340;font-size:24px;margin:0 0 24px">CELEVARI</p><h1 style="font-family:Georgia,serif;font-size:25px">${escapar(assunto)}</h1><p style="line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere">${escapar(mensagem).replace(/\r?\n/g, '<br>')}</p><hr style="border:0;border-top:1px solid #e5e0d7;margin:24px 0"><p style="font-size:13px;color:#63594a">Celevari · <a href="https://celevari.com.br">Acessar plataforma</a><br>Dúvidas? <a href="mailto:suporte@celevari.com.br">suporte@celevari.com.br</a></p></div></body></html>`,
    }
  })
}
