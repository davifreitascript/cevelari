// Server-side Efí API Pix adapter. Homologation ONLY. No HTTP endpoint/exported credentials.
import type { BankAdapter, Connection } from './pix2-engine.ts'
export const EFI_SANDBOX = 'https://pix-h.api.efipay.com.br'
export type EfiSandboxCredentials = {
  clientId: string; clientSecret: string; certificatePem: string; privateKeyPem: string;
  bindingKeyHex: string
}
export type EfiTransport = { fetch(request: Request): Promise<Response>; close(): void }
export type EfiTransportFactory = (certificatePem: string, privateKeyPem: string) => EfiTransport
export type CredentialLoader = (connectionId: string) => Promise<EfiSandboxCredentials | null>

function fail(): never { throw new Error('PIX2_EFI_CONSULTA_NAO_VALIDADA') }
function obj(x: unknown): Record<string,unknown> {
  if(x===null || typeof x!=='object' || Array.isArray(x)) return fail()
  return x as Record<string,unknown>
}
function regex(x: unknown,re: RegExp): string { if(typeof x!=='string'||!re.test(x)) return fail(); return x }
const realE2e=/^E[A-Za-z0-9]{31}$/
const testE2e=/^TESTE-E[A-Za-z0-9]{31}$/
const keyPattern=/^[\x21-\x7e]{1,77}$/
const encoder=new TextEncoder()
const hex=(x:ArrayBuffer)=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('')
function cents(x:unknown):number {
  const v=regex(x,/^(?:0|[1-9][0-9]{0,9})\.[0-9]{2}$/)
  const [whole,fraction]=v.split('.')
  const n=Number(whole)*100+Number(fraction)
  if(!Number.isSafeInteger(n)||n<1||n>999999999999) return fail()
  return n
}
function canonicalTime(x:unknown):string {
  const s=regex(x,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/)
  const n=Date.parse(s)
  if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,19)!==s.slice(0,19)) return fail()
  const [head,frac='']=s.slice(0,-1).split('.')
  return head+'.'+frac.padEnd(6,'0')+'Z'
}
function normalizeTxid(x:unknown):string|null {
  // Static BR Code allows up to 25; never truncate a dynamic-charging ID.
  return x===undefined||x===null||x==='***'?null:regex(x,/^[A-Za-z0-9]{1,25}$/)
}
// Pilot fingerprint of the receiver PIX KEY returned by Efí, not proof of account ownership
// across providers. Onboarding must independently bind the authorized key/version.
export async function efiSandboxReceiverFingerprint(receiverKey:string,bindingKeyHex:string):Promise<string>{
  const secret=regex(bindingKeyHex,/^[a-f0-9]{64}$/)
  const bytes=Uint8Array.from(secret.match(/../g)!,s=>parseInt(s,16))
  const h=await crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return hex(await crypto.subtle.sign('HMAC',h,encoder.encode(JSON.stringify(['celevari.efi.sandbox.receiver-key.v1',regex(receiverKey,keyPattern)]))))
}
// Deno native mTLS; normal certificate-chain/hostname verification, no custom CAs.
type NativeClient={close():void}
type NativeRuntime={createHttpClient(options:{cert:string;key:string}):NativeClient}
export const denoEfiTransport:EfiTransportFactory=(certificatePem,privateKeyPem)=>{
  const deno=(globalThis as typeof globalThis & {Deno?:NativeRuntime}).Deno
  if(!deno) return fail()
  const client=deno.createHttpClient({cert:certificatePem,key:privateKeyPem})
  return {fetch:request=>{
    if(new URL(request.url).origin!==EFI_SANDBOX||request.redirect!=='error') return Promise.reject(new Error('PIX2_EFI_ORIGEM_INVALIDA'))
    return fetch(request,{client} as RequestInit & {client:NativeClient})
  },close:()=>client.close()}
}
async function json(transport:EfiTransport,path:string,init:RequestInit):Promise<Record<string,unknown>>{
  const url=new URL(path,EFI_SANDBOX)
  if(url.origin!==EFI_SANDBOX) return fail()
  const response=await transport.fetch(new Request(url,{...init,redirect:'error',signal:AbortSignal.timeout(12_000)}))
  if(!response.ok||!response.body) { await response.body?.cancel();return fail() }
  const reader=response.body.getReader(), chunks:Uint8Array[]=[]
  let count=0
  try {
    while(true){
      const {done,value}=await reader.read()
      if(done) break
      count+=value.byteLength
      if(count>256*1024){await reader.cancel(); return fail()}
      chunks.push(value)
    }
  } finally {reader.releaseLock()}
  const all=new Uint8Array(count);let offset=0
  for(const b of chunks){all.set(b,offset);offset+=b.length}
  return obj(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all)))
}
function basic(creds:EfiSandboxCredentials):string{
  const id=regex(creds.clientId,/^[\x21-\x39\x3b-\x7e]{1,512}$/)
  const secret=regex(creds.clientSecret,/^[\x21-\x7e]{1,512}$/)
  return 'Basic '+btoa(id+':'+secret)
}
function refunds(value:unknown,receivedAt:string,amount:number){
  if(value===undefined) return []
  if(!Array.isArray(value)||value.length>100) return fail()
  let total=0; const seen=new Set<string>()
  return value.map(raw=>{
    const r=obj(raw)
    // Pending or unknown states block the import; no silently omitted return.
    if(r.status!=='DEVOLVIDO') return fail()
    const reference='TESTE-'+regex(r.rtrId,/^D[A-Za-z0-9]{31}$/)
    const amountCents=cents(r.valor)
    const occurredAt=canonicalTime(obj(r.horario).liquidacao)
    total+=amountCents
    if(seen.has(reference)||occurredAt<receivedAt||total>amount) return fail()
    seen.add(reference)
    return {reference,amountCents,occurredAt,status:'settled'}
  }).sort((a,b)=>a.reference<b.reference?-1:a.reference>b.reference?1:0)
}
export function createEfiSandboxAdapter(load:CredentialLoader,transportFactory:EfiTransportFactory=denoEfiTransport):BankAdapter{
  return {provider:'efi',modality:'api_pix',async queryCredit(ctx:Readonly<Connection>,expected:string){
    if(ctx.ambiente!=='teste'||ctx.provedor!=='efi'||ctx.modalidade!=='api_pix'||!testE2e.test(expected)) return fail()
    const rawId=regex(expected.slice(6),realE2e),creds=await load(ctx.id)
    if(!creds||!creds.certificatePem.includes('BEGIN CERTIFICATE')||!creds.privateKeyPem.includes('PRIVATE KEY')) return fail()
    const transport=transportFactory(creds.certificatePem,creds.privateKeyPem)
    try{
      const token=await json(transport,'/oauth/token',{method:'POST',headers:{Authorization:basic(creds),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({grant_type:'client_credentials'})})
      if((token.token_type as string)?.toLowerCase()!=='bearer'||typeof token.scope!=='string'||token.scope.trim()!=='pix.read') return fail()
      const access=regex(token.access_token,/^[A-Za-z0-9._~+\/=-]{1,8192}$/)
      const headers={Authorization:'Bearer '+access,Accept:'application/json'}
      const detail=await json(transport,'/v2/pix/'+rawId,{method:'GET',headers})
      if(detail.endToEndId!==rawId) return fail()
      const txid=normalizeTxid(detail.txid),amount=cents(detail.valor),receivedAt=canonicalTime(detail.horario)
      // Individual endpoint may omit the receiver key. Use a tightly bounded incoming-Pix
      // list query and require exactly one identical matching entry with a receiver key.
      let receiver=detail.chave
      if(receiver===undefined||receiver===null){
        const ms=Date.parse(receivedAt)
        const query=new URLSearchParams({inicio:new Date(ms-1000).toISOString(),fim:new Date(ms+1000).toISOString()})
        if(txid!==null) query.set('txid',txid)
        const page=await json(transport,'/v2/pix?'+query.toString(),{method:'GET',headers})
        const pagination=obj(obj(page.parametros).paginacao)
        if(pagination.quantidadeDePaginas!==1||pagination.paginaAtual!==0||!Array.isArray(page.pix)) return fail()
        const found=page.pix.map(obj).filter(x=>x.endToEndId===rawId)
        if(found.length!==1||normalizeTxid(found[0].txid)!==txid||cents(found[0].valor)!==amount||canonicalTime(found[0].horario)!==receivedAt) return fail()
        receiver=found[0].chave
        // Do not ignore refunds present in a second authenticated snapshot.
        if(JSON.stringify(refunds(found[0].devolucoes,receivedAt,amount))!==JSON.stringify(refunds(detail.devolucoes,receivedAt,amount))) return fail()
      }
      const accountFingerprint=await efiSandboxReceiverFingerprint(regex(receiver,keyPattern),creds.bindingKeyHex)
      if(accountFingerprint!==ctx.conta_ref_hash) return fail()
      const devolucoes=refunds(detail.devolucoes,receivedAt,amount)
      const snapshot=JSON.stringify(['efi.sandbox.v1',expected,txid,amount,receivedAt,accountFingerprint,devolucoes])
      const eventId='efi:'+hex(await crypto.subtle.digest('SHA-256',encoder.encode(snapshot)))
      return {eventId,provider:'efi',accountFingerprint,endToEndId:expected,txid,amountCents:amount,
        receivedAt,direction:'credit',status:'settled',refunds:devolucoes}
    } finally {transport.close()}
  }}
}
