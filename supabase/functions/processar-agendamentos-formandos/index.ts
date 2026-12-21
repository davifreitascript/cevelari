import { createClient } from 'npm:@supabase/supabase-js@2'
import { criarEmails, enviarLote } from '../notificar-formandos/mensagem.ts'

Deno.serve(async req => {
  const responder = (status:number, resultado:string)=>new Response(JSON.stringify({resultado}),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
  if(req.method!=='POST') return responder(405,'Método inválido')
  const secret=Deno.env.get('NOTIFICACOES_SECRET')
  if(!secret || req.headers.get('x-notificacoes-secret')!==secret) return responder(401,'Não autorizado')
  const chave=Deno.env.get('RESEND_API_KEY')
  if(!chave) return responder(503,'Serviço indisponível')
  const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}})
  const {data,error}=await admin.rpc('reivindicar_agendamento_formandos')
  if(error) return responder(500,'Falha na reserva')
  const j=data?.[0]
  if(!j) return responder(200,'Sem agendamentos')
  const terminar=async(estado:string)=>{
    const {error}=await admin.from('agendamentos_notificacao_formandos').update({estado,mensagem:null}).eq('id',j.id).eq('estado','processando')
    return error ? responder(500,'Falha ao registrar o resultado') : responder(200,estado)
  }
  try {
    const {data:dest,error:erroDest}=await admin.rpc('destinatarios_agendamento_formandos',{p_id:j.id})
    if(erroDest) return await terminar('indeterminado')
    if(!dest || dest.length!==j.quantidade || typeof j.mensagem!=='string') return await terminar('inelegivel')
    let emails
    try {emails=criarEmails(dest,j.assunto,j.mensagem)} catch {return await terminar('inelegivel')}
    const {data:reserva,error:erroReserva}=await admin.rpc('reservar_notificacao_formandos',{p_id:j.id,p_admin:j.criado_por,p_assunto:j.assunto,p_ids:j.destinatarios})
    if(erroReserva) return await terminar('indeterminado')
    if(reserva==='limite') return await terminar('limite')
    if(reserva!=='reservado') return await terminar('indeterminado')
    const {estado,ids}=await enviarLote(chave,j.id,emails)
    const {error:erroRegistro}=await admin.from('notificacoes_formandos').update({estado,provedor_ids:ids}).eq('id',j.id).eq('criado_por',j.criado_por)
    return await terminar(erroRegistro?'indeterminado':estado)
  } catch {return await terminar('indeterminado')}
})
