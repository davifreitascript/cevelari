import { createClient } from 'npm:@supabase/supabase-js@2'
import { criarEmails, validarEnvio, validarHorario, enviarLote, uuid, LIMITE_24H, type Destinatario } from './mensagem.ts'

const origens = new Set(['https://celevari.com.br', 'https://celevari.vercel.app', 'http://localhost:5173'])
const camposHistorico = 'id,assunto,quantidade,estado,criado_em'

Deno.serve(async (req) => {
  const origem = req.headers.get('origin')
  const headers = {
    ...(origem && origens.has(origem) ? { 'Access-Control-Allow-Origin': origem } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json',
  }
  const resposta = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers })
  if (origem && !origens.has(origem)) return resposta({ erro: 'Origem não autorizada.' }, 403)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (req.method !== 'POST') return resposta({ erro: 'Método não permitido.' }, 405)
  try {
    const authorization = req.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) return resposta({ erro: 'Autenticação necessária.' }, 401)
    const url = Deno.env.get('SUPABASE_URL')!
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!
    const usuario = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } })
    const { data: identidade, error: erroAuth } = await usuario.auth.getUser(authorization.slice(7))
    if (erroAuth || !identidade.user) return resposta({ erro: 'Sessão inválida.' }, 401)
    // Consulta guardada no banco: valida admin + AAL2 + sessão ativa independentemente do front-end.
    const { data: acesso, error: erroAcesso } = await usuario.rpc('listar_destinatarios_notificacao', { p_ids: [] })
    if (erroAcesso || !acesso) return resposta({ erro: 'Acesso restrito a administradores com verificação em duas etapas.' }, 403)
    const texto = await req.text()
    if (texto.length > 15000) return resposta({ erro: 'Requisição muito grande.' }, 413)
    let body: Record<string, unknown>
    try { body = JSON.parse(texto) } catch { return resposta({ erro: 'Dados inválidos.' }, 400) }
    if (!body || typeof body !== 'object') return resposta({ erro: 'Dados inválidos.' }, 400)
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
    if (body.acao === 'listar') {
      const destinatarios: Destinatario[] = []
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await usuario.rpc('listar_destinatarios_notificacao', { p_offset: offset })
        if (error || !data) return resposta({ erro: 'Não foi possível consultar destinatários.' }, 500)
        destinatarios.push(...data)
        if (data.length < 500) break
        if (offset >= 9500) return resposta({ erro: 'Lista muito grande. Consulte o suporte.' }, 422)
      }
      const { data: historico, error: erroHistorico } = await admin.from('notificacoes_formandos').select(camposHistorico + ',provedor_ids').order('criado_em', { ascending: false }).limit(20)
      const { data: recentes, error: erroRecentes } = await admin.from('notificacoes_formandos').select('quantidade').gt('criado_em', new Date(Date.now() - 86400000).toISOString()).limit(51)
      if (erroHistorico || erroRecentes) return resposta({ erro: 'Não foi possível consultar histórico.' }, 500)
      const restantes = Math.max(0, LIMITE_24H - (recentes ?? []).reduce((total, item) => total + item.quantidade, 0))
      const { data: modelos, error: erroModelos } = await admin.from('modelos_notificacao_formandos').select('id,nome,assunto,mensagem').order('nome').limit(100)
      const { data: agendamentos, error: erroAgenda } = await admin.from('agendamentos_notificacao_formandos').select('id,assunto,quantidade,estado,enviar_em').order('enviar_em',{ascending:false}).limit(100)
      const provedorIds = (historico ?? []).flatMap(r => r.provedor_ids as string[])
      if (erroModelos || erroAgenda) return resposta({erro:'Não foi possível consultar as notificações.'},500)
      const estados = new Map<string,string>()
      for(let offset=0;offset<provedorIds.length;offset+=100){
        const {data,error}=await admin.from('entregas_notificacao_formandos').select('provedor_id,estado').in('provedor_id',provedorIds.slice(offset,offset+100))
        if(error) return resposta({erro:'Não foi possível consultar as entregas.'},500)
        for(const e of data??[])estados.set(e.provedor_id,e.estado)
      }
      const historicoComEntrega = (historico ?? []).map(({provedor_ids,...reg})=>({
        ...reg, entregas: (provedor_ids as string[]).reduce((acc:Record<string,number>,id:string)=>{
          const estado=estados.get(id) ?? 'sem_confirmacao'
          acc[estado]=(acc[estado]??0)+1
          return acc
        },{})
      }))
      return resposta({ destinatarios, historico:historicoComEntrega, restantes, modelos, agendamentos, monitoramentoConfigurado: !!Deno.env.get('RESEND_ENTREGAS_WEBHOOK_SECRET') })
    }
    if (body.acao === 'salvar_modelo') {
      const nome = typeof body.nome==='string' ? body.nome.trim() : ''
      const dados = validarEnvio({id:crypto.randomUUID(),ids:[crypto.randomUUID()],assunto:body.assunto,mensagem:body.mensagem})
      if (!nome || nome.length>80 || !dados || (body.id!==undefined && (typeof body.id!=='string'||!uuid.test(body.id)))) return resposta({erro:'Modelo inválido.'},400)
      const campos={nome,assunto:dados.assunto,mensagem:dados.mensagem,atualizado_em:new Date().toISOString()}
      const operacao = body.id ? admin.from('modelos_notificacao_formandos').update(campos).eq('id',body.id) : admin.from('modelos_notificacao_formandos').insert(campos)
      const {error} = await operacao.select('id').single()
      return error ? resposta({erro:'Não foi possível salvar. Confira se o nome já está em uso.'},409) : resposta({ok:true})
    }
    if (body.acao === 'excluir_modelo' || body.acao === 'cancelar_agendamento') {
      if (typeof body.id !== 'string' || !uuid.test(body.id)) return resposta({erro:'Identificador inválido.'},400)
      const operacao = body.acao === 'excluir_modelo'
        ? admin.from('modelos_notificacao_formandos').delete().eq('id',body.id)
        : admin.from('agendamentos_notificacao_formandos').update({estado:'cancelado',mensagem:null}).eq('id',body.id).eq('estado','agendado')
      const {error}=await operacao.select('id').single()
      return error ? resposta({erro:'O item não está mais disponível para esta ação.'},409) : resposta({ok:true})
    }
    if (body.acao !== 'enviar' && body.acao !== 'agendar') return resposta({ erro: 'Ação inválida.' }, 400)
    const envio = validarEnvio(body)
    if (!envio) return resposta({ erro: 'Confira o assunto, a mensagem e os destinatários.' }, 400)
    const chave = Deno.env.get('RESEND_API_KEY')
    if (!chave) return resposta({ erro: 'Envio indisponível. Contate o suporte.' }, 503)
    const { data: destinatarios, error: erroDest } = await usuario.rpc('listar_destinatarios_notificacao', { p_ids: envio.ids })
    if (erroDest || !destinatarios || destinatarios.length !== envio.ids.length) return resposta({ erro: 'Um ou mais destinatários não estão mais disponíveis. Atualize a lista.' }, 409)
    let emails
    try { emails = criarEmails(destinatarios, envio.assunto, envio.mensagem) }
    catch { return resposta({ erro: 'Há destinatários inválidos ou duplicados.' }, 409) }
    if (body.acao === 'agendar') {
      const enviar_em = validarHorario(body.enviar_em)
      if (!enviar_em) return resposta({erro:'Escolha uma data entre 2 minutos e 30 dias no futuro.'},400)
      const {error}=await admin.from('agendamentos_notificacao_formandos').insert({id:envio.id,criado_por:identidade.user.id,assunto:envio.assunto,mensagem:envio.mensagem,destinatarios:envio.ids,enviar_em})
      if (error && error.code!=='23505') return resposta({erro:'Não foi possível agendar.'},500)
      const {data:agendamento}=await admin.from('agendamentos_notificacao_formandos').select('id,assunto,quantidade,estado,enviar_em').eq('id',envio.id).eq('criado_por',identidade.user.id).single()
      return agendamento ? resposta({agendamento}) : resposta({erro:'Identificador indisponível.'},409)
    }
    const { data: reserva, error: erroReserva } = await admin.rpc('reservar_notificacao_formandos', { p_id: envio.id, p_admin: identidade.user.id, p_assunto: envio.assunto, p_ids: envio.ids })
    if (erroReserva) return resposta({ erro: 'Não foi possível reservar o envio.' }, 500)
    if (reserva === 'limite') return resposta({ erro: 'Limite de notificações em 24 horas atingido.' }, 429)
    if (reserva === 'existente') {
      const { data } = await admin.from('notificacoes_formandos').select(camposHistorico).eq('id', envio.id).eq('criado_por', identidade.user.id).maybeSingle()
      return data ? resposta({ registro: data, repetido: true }) : resposta({ erro: 'Identificador indisponível.' }, 409)
    }
    if (reserva !== 'reservado') return resposta({ erro: 'Não foi possível reservar o envio.' }, 500)
    const {estado,ids} = await enviarLote(chave,envio.id,emails)
    const { data: registro, error: erroFinal } = await admin.from('notificacoes_formandos').update({ estado, provedor_ids: ids }).eq('id', envio.id).eq('criado_por', identidade.user.id).select(camposHistorico).single()
    if (erroFinal) return resposta({ erro: 'Não foi possível confirmar o estado. Consulte o histórico e não reenvie.' }, 500)
    return resposta({ registro })
  } catch {
    return resposta({ erro: 'Não foi possível concluir. Consulte o histórico antes de reenviar.' }, 500)
  }
})
