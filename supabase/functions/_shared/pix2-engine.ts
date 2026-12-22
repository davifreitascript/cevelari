// Backend-only provider-neutral core. Never import into the browser.
export type Connection = {
  id: string
  ambiente: 'teste'
  provedor: string
  modalidade: 'api_pix' | 'open_finance'
  conta_ref_hash: string
}
export type Refund = { referencia: string; valor_centavos: number; ocorrido_em: string }
export type Credit = {
  eventId: string
  provider: string
  accountFingerprint: string
  endToEndId: string
  txid: string | null
  amountCents: number
  receivedAt: string
  refunds: Refund[]
}
export type ImportResult = { credito_id: string; resultado: string; repetido: boolean }
export interface BankAdapter {
  readonly provider: string
  readonly modality: Connection['modalidade']
  // Must fetch independently from an authenticated PSP/authorized Open Finance connection.
  // The adapter, not the input notification, derives account identity and settlement facts.
  queryCredit(connection: Readonly<Connection>, endToEndId: string): Promise<unknown>
}
export interface Ledger {
  context(connectionId: string): Promise<unknown>
  importCredit(connection: Connection, credit: Credit): Promise<unknown>
}
export interface RpcClient {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>
}
export class PaymentEngineError extends Error {
  readonly code: string
  constructor(code: string) { super(code); this.name='PaymentEngineError'; this.code=code }
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const e2e = /^TESTE-[A-Za-z0-9]{8,40}$/
const provider = /^[a-z0-9_-]{1,64}$/
const hex = /^[a-f0-9]{64}$/
const event = /^[A-Za-z0-9._:-]{1,200}$/
const ref = /^[A-Za-z0-9._:-]{1,100}$/
const txid = /^[A-Za-z0-9]{1,25}$/
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/
const results = new Set(['candidato','consulta_nao_validada','conexao_indisponivel','sem_txid',
  'txid_desconhecido','recebedor_divergente','valor_divergente','pagamento_fora_prazo','referencia_ja_utilizada',
  'transacao_indisponivel','integridade_nao_verificada','devolucao_identificada','multiplos_creditos'])
const fail = (code: string): never => { throw new PaymentEngineError(code) }
function record(x: unknown): Record<string, unknown> {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return fail('PIX2_DADOS_INVALIDOS')
  return x as Record<string, unknown>
}
function str(x: unknown, re: RegExp): string {
  if (typeof x !== 'string' || !re.test(x)) return fail('PIX2_DADOS_INVALIDOS')
  return x
}
function cents(x: unknown): number {
  if (typeof x !== 'number' || !Number.isSafeInteger(x) || x<1 || x>999999999999) return fail('PIX2_DADOS_INVALIDOS')
  return x
}
function time(x: unknown): string {
  const s=str(x,timestamp)
  const ms=Date.parse(s)
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,19)!==s.slice(0,19)) return fail('PIX2_DADOS_INVALIDOS')
  const [head,fraction='']=s.slice(0,-1).split('.')
  return head+'.'+fraction.padEnd(6,'0')+'Z'
}
function connection(x: unknown, id: string): Connection {
  if (x===null) return fail('PIX2_CONEXAO_INDISPONIVEL')
  const c=record(x)
  if (c.id!==id || c.ambiente!=='teste' || (c.modalidade!=='api_pix' && c.modalidade!=='open_finance')) return fail('PIX2_CONEXAO_INDISPONIVEL')
  return { id,ambiente:'teste',provedor:str(c.provedor,provider),modalidade:c.modalidade,conta_ref_hash:str(c.conta_ref_hash,hex) }
}
export function normalizeBankCredit(value: unknown, ctx: Readonly<Connection>, expected: string): Credit {
  const v=record(value)
  if (v.direction!=='credit' || v.status!=='settled') return fail('PIX2_CREDITO_NAO_LIQUIDADO')
  if (v.provider!==ctx.provedor || v.accountFingerprint!==ctx.conta_ref_hash || v.endToEndId!==expected) return fail('PIX2_CREDITO_DIVERGENTE')
  const receivedAt=time(v.receivedAt)
  const amountCents=cents(v.amountCents)
  if (!Array.isArray(v.refunds) || v.refunds.length>100) return fail('PIX2_DADOS_INVALIDOS')
  const refs=new Set<string>()
  let total=0
  const refunds: Refund[]=v.refunds.map((raw: unknown)=>{
    const r=record(raw)
    if (r.status!=='settled') return fail('PIX2_DEVOLUCAO_NAO_LIQUIDADA')
    const referencia=str(r.reference,ref)
    const valor_centavos=cents(r.amountCents)
    const ocorrido_em=time(r.occurredAt)
    if (refs.has(referencia) || ocorrido_em<receivedAt) return fail('PIX2_DADOS_INVALIDOS')
    refs.add(referencia); total+=valor_centavos
    if(total>amountCents) return fail('PIX2_DADOS_INVALIDOS')
    return {referencia,valor_centavos,ocorrido_em}
  }).sort((a,b)=>a.referencia<b.referencia?-1:a.referencia>b.referencia?1:0)
  return {eventId:str(v.eventId,event),provider:ctx.provedor,accountFingerprint:ctx.conta_ref_hash,
    endToEndId:str(v.endToEndId,e2e),txid:v.txid===null?null:str(v.txid,txid),amountCents,receivedAt,refunds}
}
export function rpcLedger(client: RpcClient): Ledger {
  async function call(name: string,args: Record<string,unknown>): Promise<unknown>{
    const {data,error}=await client.rpc(name,args)
    if(error) return fail('PIX2_LEDGER_INDISPONIVEL') // never leak raw provider/DB messages
    return data
  }
  return {
    context: id=>call('pix2_motor_contexto',{p_conexao:id}),
    importCredit: (ctx,c)=>call('pix2_motor_importar',{
      p_conexao:ctx.id,p_provedor:c.provider,p_conta_hash:c.accountFingerprint,p_evento:c.eventId,
      p_end_to_end_id:c.endToEndId,p_txid:c.txid,p_valor_centavos:c.amountCents,p_recebido_em:c.receivedAt,
      p_devolucoes:c.refunds
    })
  }
}
// Only an explicit server invocation with a pre-registered adapter is allowed.
// No default/simulated production adapter, no public HTTP handler, no payment confirmation.
export function createPaymentEngine(ledger: Ledger, adapters: readonly BankAdapter[]) {
  const registry=new Map<string,BankAdapter>()
  for(const a of adapters){
    const key=str(a.provider,provider)
    if(registry.has(key)) return fail('PIX2_PROVEDOR_DUPLICADO')
    registry.set(key,a)
  }
  return async function process(connectionId: string, endToEndId: string): Promise<ImportResult> {
    const id=str(connectionId,uuid), expected=str(endToEndId,e2e) // hard test-only gate
    const ctx=Object.freeze(connection(await ledger.context(id),id))
    const adapter=registry.get(ctx.provedor)
    if(!adapter || adapter.modality!==ctx.modalidade) return fail('PIX2_PROVEDOR_INDISPONIVEL')
    let raw: unknown
    try { raw=await adapter.queryCredit(ctx,expected) } catch { return fail('PIX2_CONSULTA_INDISPONIVEL') }
    const credit=normalizeBankCredit(raw,ctx,expected)
    const r=record(await ledger.importCredit(ctx,credit))
    if(typeof r.resultado!=='string'||!results.has(r.resultado)||typeof r.repetido!=='boolean') return fail('PIX2_RESPOSTA_INVALIDA')
    return {credito_id:str(r.credito_id,uuid),resultado:r.resultado,repetido:r.repetido}
  }
}
