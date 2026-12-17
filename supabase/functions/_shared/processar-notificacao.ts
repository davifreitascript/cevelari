
import { createClient } from 'npm:@supabase/supabase-js@2'

import {
  enviarNotificacaoAtendimento,
} from './notificacoes.ts'

export async function processarNotificacao(
  notificacaoId: string,
) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Configuração do Supabase incompleta.')
  }

  const supabaseAdmin = createClient(
    supabaseUrl,
    serviceRoleKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  )

  const bloqueioId = crypto.randomUUID()

  // 1. Bloquear a notificação

  const { data: iniciado, error: erroInicio } =
    await supabaseAdmin.rpc(
      'iniciar_notificacao_atendimento',
      {
        p_notificacao_id: notificacaoId,
        p_bloqueio_id: bloqueioId,
      },
    )

  if (erroInicio) {
    throw new Error('Não foi possível iniciar a notificação.')
  }

  if (iniciado !== true) {
    return {
      status: 'ignorado',
      notificacaoId,
    }
  }

  let provedorId: string

  try {

    // 2. Consultar a notificação bloqueada

    const { data: notificacao, error: erroConsulta } =
      await supabaseAdmin
        .from('atendimento_notificacoes')
        .select('id, atendimento_id')
        .eq('id', notificacaoId)
        .eq('bloqueio_id', bloqueioId)
        .eq('status', 'processando')
        .single()

    if (erroConsulta || !notificacao) {
      throw new Error('Não foi possível consultar a notificação.')
    }

    // 3. Enviar o e-mail pelo Resend

    provedorId = await enviarNotificacaoAtendimento({
      notificacaoId: notificacao.id,
      atendimentoId: notificacao.atendimento_id,
    })

  } catch (erro) {

    // 4. Registrar a falha e programar nova tentativa

    const mensagem =
      erro instanceof Error
        ? erro.message
        : 'Erro desconhecido no processamento.'

    const { data: falhaRegistrada, error: erroFalha } =
      await supabaseAdmin.rpc(
        'falhar_notificacao_atendimento',
        {
          p_notificacao_id: notificacaoId,
          p_bloqueio_id: bloqueioId,
          p_erro: mensagem.slice(0, 500),
        },
      )

    if (erroFalha || falhaRegistrada !== true) {
      throw new Error(
        'Não foi possível registrar a falha da notificação.',
        { cause: erro },
      )
    }

    return {
      status: 'falhou',
      notificacaoId,
    }
  }

  // 5. Confirmar o envio aceito pelo Resend

  const { data: confirmado, error: erroConfirmacao } =
    await supabaseAdmin.rpc(
      'confirmar_notificacao_atendimento',
      {
        p_notificacao_id: notificacaoId,
        p_bloqueio_id: bloqueioId,
        p_provedor_id: provedorId,
      },
    )

  if (erroConfirmacao || confirmado !== true) {
    throw new Error(
      'E-mail aceito pelo provedor, mas a confirmação no banco falhou.',
    )
  }

  return {
    status: 'enviado',
    notificacaoId,
    provedorId,
  }
}