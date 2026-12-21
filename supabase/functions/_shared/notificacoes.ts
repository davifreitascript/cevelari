
interface DadosNotificacao {
  notificacaoId: string
  atendimentoId: string
}

export async function enviarNotificacaoAtendimento({
  notificacaoId,
  atendimentoId,
}: DadosNotificacao): Promise<string> {

  const apiKey = Deno.env.get('RESEND_API_KEY')
  const remetente = Deno.env.get('ATENDIMENTO_EMAIL_REMETENTE')
  const destino = Deno.env.get('ATENDIMENTO_EMAIL_DESTINO')

  if (!apiKey || !remetente || !destino) {
    throw new Error('Configuração de e-mail incompleta.')
  }

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

  if (
    !uuidRegex.test(notificacaoId) ||
    !uuidRegex.test(atendimentoId)
  ) {
    throw new Error('Identificador de notificação inválido.')
  }

  const painelUrl =
    'https://celevari.com.br/admin/atendimentos'

  const resposta = await fetch(
    'https://api.resend.com/emails',
    {
      method: 'POST',

      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `atendimento-${notificacaoId}`,
      },

      signal: AbortSignal.timeout(15000),

      body: JSON.stringify({
        from: remetente,
        to: [destino],

        subject: 'Celevari | Novo atendimento recebido',

        text: `
Uma nova solicitação de atendimento foi recebida.

Protocolo: ${atendimentoId}

Acesse a central de atendimento:
${painelUrl}

Celevari
        `.trim(),

        html: `
<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#0e0e0e;font-family:Arial,sans-serif;">

<table width="100%" cellpadding="0" cellspacing="0"
       style="background:#0e0e0e;padding:32px 16px;">
<tr>
<td align="center">

<table width="100%" cellpadding="0" cellspacing="0"
       style="max-width:560px;background:#181818;border:1px solid #514331;border-radius:12px;">

<tr>
<td style="padding:40px 28px;text-align:center;">

<p style="font-family:Georgia,serif;font-size:30px;letter-spacing:4px;color:#c5a46d;margin:0;">
<img src="https://celevari.com.br/monograma-escuro.png" width="32" height="34" alt="" style="display:inline-block;vertical-align:middle;margin-right:8px">CELEVARI
</p>

<p style="font-size:10px;letter-spacing:2px;color:#a3a3a3;margin-top:12px;">
CENTRAL DE ATENDIMENTO
</p>

<div style="height:1px;background:#514331;margin:30px 0;"></div>

<h1 style="font-family:Georgia,serif;font-size:28px;font-weight:normal;color:#ffffff;">
Novo atendimento
</h1>

<p style="font-size:15px;line-height:1.8;color:#b8b8b8;">
Uma nova solicitação foi recebida através da plataforma Celevari e está disponível na central de atendimento.
</p>

<div style="background:#222222;border:1px solid #40372b;border-radius:8px;padding:20px;margin:28px 0;">

<p style="font-size:11px;color:#c5a46d;letter-spacing:2px;">
PROTOCOLO
</p>

<p style="font-size:13px;color:#ffffff;word-break:break-all;">
${atendimentoId}
</p>

</div>

<a href="${painelUrl}"
   style="display:inline-block;background:#c5a46d;color:#171614;padding:16px 28px;border-radius:6px;text-decoration:none;font-size:14px;font-weight:bold;">
Acessar atendimento
</a>

<p style="font-size:12px;color:#999999;line-height:1.7;margin-top:30px;">
Esta é uma notificação automática de uso administrativo.
</p>

<div style="height:1px;background:#514331;margin:30px 0;"></div>

<p style="font-size:11px;color:#999999;">
© Celevari — Todos os direitos reservados.
</p>

</td>
</tr>
</table>

</td>
</tr>
</table>

</body>
</html>
        `,
      }),
    },
  )

  if (!resposta.ok) {
    throw new Error(`Resend retornou HTTP ${resposta.status}.`)
  }

  const dados = await resposta.json()

  if (
    typeof dados.id !== 'string' ||
    !dados.id.trim()
  ) {
    throw new Error('Resposta inválida do Resend.')
  }

  return dados.id
}