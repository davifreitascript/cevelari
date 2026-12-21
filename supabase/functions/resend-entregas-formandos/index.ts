import { createClient } from 'npm:@supabase/supabase-js@2'
import { verificarAssinatura, estados } from './assinatura.ts'

Deno.serve(async req=>{
  const responder=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
  if(req.method!=='POST') return responder(405)
  const secret=Deno.env.get('RESEND_ENTREGAS_WEBHOOK_SECRET')
  if(!secret) return responder(503)
  const payload=await req.text()
  if(payload.length>100000 || !await verificarAssinatura(payload,req.headers,secret)) return responder(401)
  try {
    const evento=JSON.parse(payload)
    const estado=Object.hasOwn(estados,evento.type)?estados[evento.type]:null
    if(!estado) return responder(204)
    const id=evento.data?.email_id, ocorrido=evento.created_at
    if(typeof id!=='string'||id.length>128||typeof ocorrido!=='string'||!Number.isFinite(Date.parse(ocorrido))) return responder(400)
    const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}})
    const {data,error}=await admin.rpc('registrar_entrega_formandos',{p_id:id,p_estado:estado,p_ocorrido:ocorrido})
    return responder(error||data==='aguardar'?503:204)
  } catch { return responder(400) }
})
