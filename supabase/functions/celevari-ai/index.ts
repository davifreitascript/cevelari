import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { cabecalhosJson, origemPermitida, lerJsonLimitado, ErroCorpo } from '../_shared/http-seguro.ts'
import { prepararRequisicao, lerEventosSse, metrica, type Categoria } from './core.ts'

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const categorias=new Set(['visitante','formando','admin','moderador'])
const mensagens:Record<string,string>={
  desativada:'A Celevari AI está temporariamente desativada.',
  duplicada:'Esta pergunta já foi recebida. Consulte o histórico.',
  ocupada:'Já existe uma resposta em andamento. Aguarde um momento.',
  limite_diario:'Você atingiu seu limite diário de perguntas.',
  orcamento:'O limite mensal da Celevari AI foi atingido.',
  conversa:'Esta conversa não está disponível.',
  limite_historico:'Exclua uma conversa antiga para começar outra.',
  limite_conversa:'Inicie uma nova conversa para continuar.',
}

Deno.serve(async(req:Request)=>{
  const headers=cabecalhosJson(req)
  const json=(status:number,mensagem:string)=>Response.json({mensagem},{status,headers})
  if(!origemPermitida(req))return json(403,'Origem não permitida.')
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(req.method!=='POST')return json(405,'Método não permitido.')
  const token=req.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if(!token)return json(401,'Entre na sua conta para continuar.')
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),servico=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const chave=Deno.env.get('OPENAI_API_KEY')
  if(!url||!anon||!servico)return json(503,'Assistente temporariamente indisponível.')
  const cliente=createClient(url,anon,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}})
  const {data:usuario,error:erroUsuario}=await cliente.auth.getUser(token)
  if(erroUsuario||!usuario.user?.id)return json(401,'Sua sessão expirou. Entre novamente.')
  const {data:status,error:erroStatus}=await cliente.rpc('celevari_ia_status')
  if(erroStatus||!categorias.has(status?.categoria))return json(403,'Não foi possível confirmar seu acesso. Verifique a segurança da conta.')
  let dados:Record<string,unknown>
  try{dados=await lerJsonLimitado(req,8192)}catch(error){return json(error instanceof ErroCorpo?error.status:400,'Pergunta inválida.')}
  const servidor=createClient(url,servico,{auth:{persistSession:false,autoRefreshToken:false}})
  if(dados.acao==='testar'){
    if(status.categoria!=='admin')return json(403,'Apenas a administração pode testar a integração.')
    const {error:erroAdmin}=await cliente.rpc('celevari_ia_admin_status')
    if(erroAdmin)return json(403,'Verifique a autenticação em duas etapas.')
    if(!chave)return json(503,'A chave OPENAI_API_KEY não foi configurada no Supabase.')
    const id=crypto.randomUUID()
    const {data:reserva,error:erroReserva}=await servidor.rpc('celevari_ia_reservar_teste',{p_usuario:usuario.user.id,p_id:id})
    if(erroReserva||!reserva)return json(503,'Não foi possível reservar o orçamento do teste.')
    if(reserva.erro)return json(429,mensagens[reserva.erro]??'Não foi possível iniciar o teste.')
    let uso:ReturnType<typeof metrica>=null, sucesso=false, detalhe='Não foi possível validar a integração com a OpenAI.'
    try{
      const payload=prepararRequisicao('Teste de conectividade da Celevari. Responda apenas: OK.',[],'admin')
      const resposta=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+chave,'Content-Type':'application/json'},body:JSON.stringify({...payload,max_output_tokens:32}),signal:AbortSignal.timeout(30000)})
      if(!resposta.ok||!resposta.body){
        detalhe=resposta.status===401||resposta.status===403?'A OpenAI recusou a autenticação. Revise a chave e as permissões do projeto.':resposta.status===429?'A OpenAI recusou a chamada por limite de uso ou crédito insuficiente.':resposta.status===404?'O modelo não está disponível para este projeto da OpenAI.':detalhe
      }else{
        let texto=''
        for await(const evento of lerEventosSse(resposta.body)){
          if(evento.type==='response.output_text.delta'&&typeof evento.delta==='string')texto+=evento.delta
          if(evento.type==='response.completed'){uso=metrica(evento);sucesso=!!uso&&texto.trim().length>0;break}
          if(evento.type==='response.failed'||evento.type==='response.incomplete'||evento.type==='error'){uso=metrica(evento);break}
        }
      }
    }catch{/* Erros do provedor e a chave nunca são retornados. */}
    try{const {error}=await servidor.rpc('celevari_ia_finalizar',{p_id:id,p_resposta:null,p_concluido:sucesso,p_entrada:uso?.entrada??null,p_saida:uso?.saida??null});if(error)sucesso=false}catch{sucesso=false}
    return sucesso?Response.json({sucesso:true,mensagem:'Integração com a OpenAI validada.',entrada:uso?.entrada,saida:uso?.saida},{headers}):json(503,detalhe)
  }
  if(status.ativo!==true||!chave)return json(503,'Assistente temporariamente indisponível.')
  const pergunta=typeof dados.pergunta==='string'?dados.pergunta.trim():''
  const id=typeof dados.id==='string'&&uuid.test(dados.id)?dados.id:null
  const conversa=dados.conversa===null?null:typeof dados.conversa==='string'&&uuid.test(dados.conversa)?dados.conversa:undefined
  if(!id||conversa===undefined||!pergunta||pergunta.length>1200||dados.consentimento!=='1')return json(400,'Informe uma pergunta válida e confirme a ciência sobre a IA.')
  const {data:reserva,error}=await servidor.rpc('celevari_ia_reservar',{p_usuario:usuario.user.id,p_conversa:conversa,p_id:id,p_pergunta:pergunta,p_consentimento:'1'})
  if(error||!reserva)return json(503,'Não foi possível iniciar a conversa. Tente novamente.')
  if(reserva.erro)return json(429,mensagens[reserva.erro]??'Não foi possível iniciar a conversa.')
  const abort=new AbortController()
  const timer=setTimeout(()=>abort.abort(),45000)
  let cancelado=false
  const stream=new ReadableStream<Uint8Array>({
    async start(controller){
      const enviar=(value:Record<string,unknown>)=>{if(!cancelado)try{controller.enqueue(new TextEncoder().encode(JSON.stringify(value)+'\n'))}catch{cancelado=true;abort.abort()}}
      let texto='',concluido=false,uso:ReturnType<typeof metrica>=null,interrompido=false
      try{
        enviar({tipo:'inicio',id,conversa:reserva.conversa,restantes:reserva.restantes})
        const payload=prepararRequisicao(pergunta,reserva.historico,status.categoria as Categoria)
        const resposta=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+chave,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:abort.signal})
        if(!resposta.ok||!resposta.body)throw new Error('provedor_indisponivel')
        for await(const e of lerEventosSse(resposta.body)){
          if(e.type==='response.output_text.delta'||e.type==='response.refusal.delta'){
            if(typeof e.delta==='string'){
              texto+=e.delta
              if(texto.length>12000)throw new Error('resposta_excedida')
              enviar({tipo:'delta',texto:e.delta})
            }
          }else if(e.type==='response.completed'||e.type==='response.incomplete'){
            uso=metrica(e);interrompido=e.type==='response.incomplete'
            concluido=texto.trim().length>0
            break
          }else if(e.type==='response.failed'||e.type==='error'){uso=metrica(e);break}
        }
        if(concluido&&interrompido){const aviso='\n\nA resposta foi interrompida pelo limite de tamanho.';texto+=aviso;enviar({tipo:'delta',texto:aviso})}
      }catch{concluido=false}
      finally{
        clearTimeout(timer)
        let gravado=false
        try{const resultado=await servidor.rpc('celevari_ia_finalizar',{p_id:id,p_resposta:concluido?texto:null,p_concluido:concluido,p_entrada:uso?.entrada??null,p_saida:uso?.saida??null});gravado=!resultado.error}catch{/* reserva mantida */}
        if(concluido&&gravado)enviar({tipo:'fim'})
        else enviar({tipo:'erro',mensagem:'Não foi possível concluir a resposta. Consulte o histórico antes de tentar novamente.'})
        if(!cancelado)try{controller.close()}catch{/* cliente desconectado */}
      }
    },
    cancel(){cancelado=true;abort.abort()}
  })
  return new Response(stream,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no'}})
})
