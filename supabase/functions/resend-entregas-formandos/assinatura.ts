export async function verificarAssinatura(payload: string, headers: Headers, secret: string, agora = Date.now()) {
  try {
    const id=headers.get('svix-id') ?? ''
    const ts=headers.get('svix-timestamp') ?? ''
    if(!id || !/^\d{1,12}$/.test(ts) || Math.abs(agora/1000-Number(ts))>300 || !secret.startsWith('whsec_')) return false
    const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(secret.slice(6)),c=>c.charCodeAt(0)),{name:'HMAC',hash:'SHA-256'},false,['verify'])
    const texto=new TextEncoder().encode(`${id}.${ts}.${payload}`)
    for(const parte of (headers.get('svix-signature')??'').split(' ')) {
      const [v,assinatura]=parte.split(',')
      if(v==='v1' && assinatura && await crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(assinatura),c=>c.charCodeAt(0)),texto)) return true
    }
  } catch { /* Reject malformed signatures. */ }
  return false
}

export const estados: Record<string,string> = {'email.sent':'enviado','email.delivered':'entregue','email.delivery_delayed':'atrasado','email.bounced':'recusado','email.failed':'falhou','email.suppressed':'recusado','email.complained':'reclamacao'}
