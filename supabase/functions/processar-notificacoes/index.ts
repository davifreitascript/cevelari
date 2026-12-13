
import { createClient } from '@supabase/supabase-js'
import { processarNotificacao } from '../_shared/processar-notificacao.ts'

Deno.serve(async (req) => {

  function responder(
    dados: Record<string, unknown>,
    status = 200,
  ) {
    return new Response(JSON.stringify(dados), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    })
  }

  if (req.method !== 'POST') {
    return responder({
      sucesso: false,
      mensagem: 'Método não permitido.',
    }, 405)
  }

  const secret = Deno.env.get('NOTIFICACOES_SECRET')

  if (!secret) {
    return responder({
      sucesso: false,
      mensagem: 'Serviço indisponível.',
    }, 503)
  }

  if (req.headers.get('x-notificacoes-secret') !== secret) {
    return responder({
      sucesso: false,
      mensagem: 'Acesso não autorizado.',
    }, 401)
  }

  try {

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Configuração incompleta.')
    }

    const supabaseAdmin = createClient(
      supabaseUrl,
      supabaseKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    )

    // 1. Recuperar notificações abandonadas.

    const { data: recuperadas, error: erroRecuperacao } =
      await supabaseAdmin.rpc(
        'recuperar_notificacoes_abandonadas',
      )

    if (erroRecuperacao) {
      throw new Error('Falha ao recuperar notificações.')
    }

    // 2. Encerrar notificações fora do prazo.

    const { data: vencidas, error: erroVencidas } =
      await supabaseAdmin.rpc(
        'encerrar_notificacoes_vencidas',
      )

    if (erroVencidas) {
      throw new Error('Falha ao encerrar notificações vencidas.')
    }

    // 3. Consultar notificações disponíveis.

    const { data: notificacoes, error: erroConsulta } =
      await supabaseAdmin
        .from('atendimento_notificacoes')
        .select('id')
        .in('status', ['pendente', 'falhou'])
        .lt('tentativas', 5)
        .is('bloqueio_id', null)
        .lte('proxima_tentativa_em', new Date().toISOString())
        .order('proxima_tentativa_em', { ascending: true })
        .order('id', { ascending: true })
        .limit(5)

    if (erroConsulta) {
      throw new Error('Falha ao consultar notificações.')
    }

    let enviadas = 0
    let falharam = 0
    let ignoradas = 0
    let erros = 0

    // 4. Processar cada notificação.

    for (const notificacao of notificacoes ?? []) {

      try {

        const resultado = await processarNotificacao(
          notificacao.id,
        )

        switch (resultado.status) {

          case 'enviado':
            enviadas++
            break

          case 'falhou':
            falharam++
            break

          case 'ignorado':
            ignoradas++
            break
        }

      } catch {

        erros++

        console.error(
          'Falha individual no processamento da notificação.',
        )
      }
    }

    // 5. Retornar o resumo da execução.

    return responder({
      sucesso: erros === 0 && falharam === 0,
      recuperadas: recuperadas ?? 0,
      vencidas: vencidas ?? 0,
      consultadas: notificacoes?.length ?? 0,
      enviadas,
      falharam,
      ignoradas,
      erros,
    })

  } catch {

    console.error(
      'Falha no processamento automático de notificações.',
    )

    return responder({
      sucesso: false,
      mensagem: 'Falha no processamento das notificações.',
    }, 500)
  }
})