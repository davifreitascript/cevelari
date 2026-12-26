import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {tamanhoDeclarado, conteudoComprovante, caminhoComprovante, LIMITE_COMPROVANTE} from '../supabase/functions/_shared/comprovante-pix.ts'
import {receberComprovante} from '../supabase/functions/enviar-comprovante-pix/handler.ts'
const id='11111111-1111-4111-8111-111111111111', token='a'.repeat(64)
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD9sAAAAASUVORK5CYII=','base64')
// Use a valid minimal PNG assembled from standards-compliant chunks.
function crc(b){let c=0xffffffff;for(const v of b){c^=v;for(let n=0;n<8;n++)c=(c>>>1)^(c&1?0xedb88320:0)}return(c^0xffffffff)>>>0}
function chunk(type,data){const t=Buffer.from(type),b=Buffer.alloc(12+data.length);b.writeUInt32BE(data.length);t.copy(b,4);data.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,b.length-4)),b.length-4);return b}
const header=Buffer.from([0,0,0,1,0,0,0,1,8,6,0,0,0])
const validPng=Buffer.concat([png.subarray(0,8),chunk('IHDR',header),chunk('IDAT',Buffer.from([120,156,99,96,0,2,0,0,5,0,1])),chunk('IEND',Buffer.alloc(0))])
const pdf=new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\nstartxref\n9\n%%EOF\n')
function req(body=pdf,overrides={},method='POST'){return new Request('https://example.invalid/enviar-comprovante-pix',{method,headers:{origin:'https://celevari.com.br','content-type':'application/pdf','x-contribuicao-id':id,'x-recuperacao-token':token,...overrides},...(method==='POST'?{body,duplex:'half'}:{})})}
function admin({reserva='ok',rpcError=null,upError=null,registerError=null,stored=pdf}={}){
  const calls=[]
  const client={rpc:async(name,args)=>{calls.push([name,args]);return name==='reservar_envio_comprovante_pix'?{data:reserva,error:rpcError}:{data:'registro',error:registerError}},storage:{from:(name)=>({upload:async(path,b,opts)=>{calls.push(['upload',name,path,opts,b.byteLength]);return {error:upError}},download:async(path)=>{calls.push(['download',path]);return {data:new Blob([stored]),error:null}}})}}
  return {client,calls}
}
test('declared size rejects malformed or oversized inputs; streamed limit independent',()=>{
  for(const v of ['-1','0','1.5','NaN','1,2',''])assert.equal(tamanhoDeclarado(v),400)
  assert.equal(tamanhoDeclarado('5242881'),413)
  assert.equal(tamanhoDeclarado(String(LIMITE_COMPROVANTE)),200)
  assert.equal(tamanhoDeclarado(null),200)
})
test('receipt screening verifies structure and rejects spoofed types, trailing data and corrupt PNG',()=>{
  assert.equal(conteudoComprovante(pdf,'application/pdf'),true)
  assert.equal(conteudoComprovante(pdf,'image/png'),false)
  assert.equal(conteudoComprovante(new TextEncoder().encode('%PDF-1.4\n%%EOF'),'application/pdf'),false)
  assert.equal(conteudoComprovante(validPng,'image/png'),true)
  const corrupt=Buffer.from(validPng);corrupt[20]^=1
  assert.equal(conteudoComprovante(corrupt,'image/png'),false)
  assert.equal(conteudoComprovante(Buffer.concat([validPng,Buffer.from('x')]),'image/png'),false)
  assert.equal(conteudoComprovante(Uint8Array.from([255,216,255,0,0,0,0,0,0,0,255,217]),'image/jpeg'),false)
})
test('HTTP origin, method, token, MIME and length rejected before privileged client',async()=>{
  const fail=()=>{throw new Error('client must not be created')}
  assert.equal((await receberComprovante(req(pdf,{origin:'https://evil.invalid'}),fail)).status,403)
  assert.equal((await receberComprovante(req(pdf,{},'OPTIONS'),fail)).status,204)
  assert.equal((await receberComprovante(req(pdf,{},'GET'),fail)).status,405)
  assert.equal((await receberComprovante(req(pdf,{'x-recuperacao-token':'bad'}),fail)).status,400)
  assert.equal((await receberComprovante(req(pdf,{'content-type':'text/html'}),fail)).status,415)
  assert.equal((await receberComprovante(req(pdf,{'content-length':'5242881'}),fail)).status,413)
})
test('HTTP authorization and rate limit stop storage writes; existing pending is idempotent',async()=>{
  for(const [reserva,status] of [['indisponivel',404],['limite',429],['registrado',200]]){
    const {client,calls}=admin({reserva})
    assert.equal((await receberComprovante(req(),()=>client)).status,status)
    assert.equal(calls.length,1)
    assert.notEqual(calls[0][1].p_token_hash,token)
  }
})
test('HTTP stream overflow and invalid file do not write storage',async()=>{
  const {client,calls}=admin()
  assert.equal((await receberComprovante(req(new Uint8Array(LIMITE_COMPROVANTE+1)),()=>client)).status,413)
  assert.equal((await receberComprovante(req(new Uint8Array(64)),()=>client)).status,400)
  assert.equal(calls.filter(c=>c[0]==='upload').length,0)
})
test('HTTP successful upload preserves hash, deterministic path, no upsert and original amount untouched',async()=>{
  const {client,calls}=admin()
  const response=await receberComprovante(req(),()=>client)
  assert.equal(response.status,201)
  assert.equal((await response.json()).status,'pendente')
  const [,,path,options]=calls.find(c=>c[0]==='upload')
  assert.equal(options.upsert,false)
  const args=calls.find(c=>c[0]==='registrar_comprovante_pix')[1]
  assert.equal(path,caminhoComprovante(id,args.p_sha256,'application/pdf'))
  assert.equal(args.p_tamanho,pdf.length)
  assert.ok(!('p_valor_centavos' in args))
})
test('HTTP retry only reuses exact same object; ambiguous RPC leaves object intact',async()=>{
  for(const [stored,expected] of [[pdf,201],[new Uint8Array(pdf.length),503]]){
    const {client,calls}=admin({upError:{message:'already exists'},stored})
    assert.equal((await receberComprovante(req(),()=>client)).status,expected)
    assert.equal(calls.some(c=>c[0]==='registrar_comprovante_pix'),expected===201)
  }
  const {client,calls}=admin({registerError:{code:'57014'}})
  assert.equal((await receberComprovante(req(),()=>client)).status,503)
  assert.equal(calls.length,3)
})
test('migration preserves authorization, recovery after QR expiry and legacy blocks',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261226170000_recaso_comprovantes_pix.sql',import.meta.url),'utf8')
  assert.match(sql,/c\.decisao IS NULL AND cfg\.modo/)
  assert.match(sql,/pix_direto_meu_formando\(\)/)
  assert.match(sql,/revoke execute on function public\.confirmar_pix_direto_assistido/)
  assert.match(sql,/for update;/)
  assert.match(sql,/not exists\(select 1 from public\.pix_direto_revisoes/)
  assert.match(sql,/from public,anon,authenticated/)
})

test('private recovery code roundtrip, rejects URL or malformed token', async()=>{
  const {codigoRecuperacaoPix,interpretarRecuperacaoPix}=await import('../src/lib/recuperarPix.ts')
  const codigo=codigoRecuperacaoPix(id,token)
  assert.deepEqual(interpretarRecuperacaoPix(codigo),{id,token})
  assert.equal(interpretarRecuperacaoPix('https://celevari.com.br/?token='+token),null)
  assert.equal(interpretarRecuperacaoPix(id+'.short'),null)
})
