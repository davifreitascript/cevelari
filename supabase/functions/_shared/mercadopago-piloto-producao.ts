export function cpfValido(v:string):boolean{
 if(!/^\d{11}$/.test(v)||/^(\d)\1{10}$/.test(v))return false
 for(let n=9;n<=10;n++){
  let soma=0
  for(let i=0;i<n;i++)soma+=Number(v[i])*(n+1-i)
  const d=(soma*10)%11
  if((d===10?0:d)!==Number(v[n]))return false
 }
 return true
}
export function validarPagador(b:Record<string,unknown>){
 const nome=typeof b.nome==='string'?b.nome.trim():'',sobrenome=typeof b.sobrenome==='string'?b.sobrenome.trim():'',email=typeof b.email==='string'?b.email.trim():'',cpf=typeof b.cpf==='string'?b.cpf.replace(/[.\-\s]/g,''):''
 if(!nome||nome.length>60||!sobrenome||sobrenome.length>60||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!cpfValido(cpf)||b.aceite!==true||b.kyc_confirmado!==true)return null
 return {nome,sobrenome,email,cpf}
}
export function validarCriacaoPiloto(p:Record<string,unknown>,id:string,vendedor:string,fee:number){
 const q=(p.point_of_interaction as {transaction_data?:{qr_code?:unknown}}|undefined)?.transaction_data?.qr_code
 const exp=p.date_of_expiration
 if(p.live_mode!==true||String(p.collector_id)!==vendedor||p.external_reference!==id||p.currency_id!=='BRL'||p.payment_method_id!=='pix'||p.transaction_amount!==5||p.application_fee!==fee/100||p.status!=='pending'||! /^[1-9][0-9]{0,14}$/.test(String(p.id))||typeof q!=='string'||q.length<1||q.length>2048||typeof exp!=='string'||!Number.isFinite(Date.parse(exp))||Date.parse(exp)<=Date.now())return null
 return {pagamento_id:String(p.id),qr:q,expira:exp}
}

/** Só códigos numéricos curtos; jamais mensagens, corpos, identificadores ou credenciais. */
export function codigosFalhaProvedor(payload:unknown):string[]{
 if(!payload||typeof payload!=='object')return []
 const causas=(payload as {cause?:unknown}).cause
 if(!Array.isArray(causas))return []
 const codigos=causas.slice(0,8).flatMap(c=>{
  const v=c&&typeof c==='object'?(c as {code?:unknown}).code:null
  if(typeof v!=='number'&&typeof v!=='string')return []
  const s=String(v)
  return /^[0-9]{1,4}$/.test(s)?[s]:[]
 })
 return [...new Set(codigos)]
}

/** A segunda tentativa exige uma busca recente e inequivocamente vazia. */
export function buscaPilotoAnteriorVazia(payload:unknown):boolean{
 if(!payload||typeof payload!=='object')return false
 const p=payload as {paging?:{total?:unknown};results?:unknown}
 return p.paging?.total===0&&Array.isArray(p.results)&&p.results.length===0
}
