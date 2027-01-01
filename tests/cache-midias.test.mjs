import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {CacheMidias} from '../src/lib/cacheMidias.ts'
const blob = n => new Blob(['x'.repeat(n)], {type:'image/webp'})
const ler = p => readFileSync(new URL('../'+p,import.meta.url),'utf8')

test('deduplica pedidos simultâneos, reutiliza bytes e expira sem renovar em segundo plano', async()=>{
 let agora=0, chamadas=0
 const cache=new CacheMidias(100,120,()=>agora)
 cache.ativar('conta:A')
 const carregar=async()=>{chamadas++;return blob(9)}
 const [a,b]=await Promise.all([cache.obter('conta:A','foto',carregar),cache.obter('conta:A','foto',carregar)])
 assert.equal(a,b);assert.equal(chamadas,1)
 assert.equal(await cache.obter('conta:A','foto',carregar),a)
 agora=121;assert.equal(cache.ler('conta:A','foto'),null)
 await cache.obter('conta:A','foto',carregar);assert.equal(chamadas,2)
})
test('troca de sessão descarta dados e resultados tardios; falha permite nova tentativa',async()=>{
 const cache=new CacheMidias()
 cache.ativar('A')
 let resolver
 const atraso=new Promise(r=>resolver=r)
 const pendente=cache.obter('A','privada',()=>atraso)
 await Promise.resolve()
 cache.ativar('B')
 assert.equal(cache.ler('A','privada'),null)
 resolver(blob(5));await assert.rejects(pendente,/Sessão alterada/)
 assert.equal(cache.ler('B','privada'),null)
 await assert.rejects(cache.obter('A','privada',async()=>blob(1)))
 await assert.rejects(cache.obter('B','privada',async()=>{throw Error('temporário')}))
 assert.equal((await cache.obter('B','privada',async()=>blob(2))).size,2)
 cache.ativar('')
 assert.equal(cache.ler('B','privada'),null)
})
test('limites de memória LRU, validade de miniatura e cache por caminho',async()=>{
 let agora=0
 const cache=new CacheMidias(10,100,()=>agora)
 cache.ativar('A')
 await cache.obter('A','original',async()=>blob(6))
 agora=40
 await cache.obter('A','mini',async()=>blob(2),cache.validadeRestante('A','original'))
 assert.ok(cache.ler('A','original'))
 await cache.obter('A','outro',async()=>blob(4))
 assert.equal(cache.ler('A','mini'),null)
 assert.ok(cache.ler('A','original'))
 agora=101
 assert.equal(cache.ler('A','original'),null)
})
test('acesso autenticado, fila de prioridade, miniaturas locais e lazy antes de baixar',()=>{
 const midias=ler('src/lib/midiasProtegidas.ts'), img=ler('src/components/ImagemProtegida.tsx')
 assert.match(midias,/identificarSessao\(session\)/)
 assert.match(midias,/download\(obj.caminho, \{\}, \{cache:'no-store'\}\)/)
 assert.match(midias,/ativos < 4/)
 assert.match(midias,/b.prioridade-a.prioridade/)
 assert.match(midias,/miniaturas = \[192, 640, 1280\]/)
 assert.match(img,/IntersectionObserver/)
 assert.match(img,/loading==='lazy' && !visivel/)
 assert.match(img,/previaMidia/)
 assert.match(img,/revokeObjectURL/)
 assert.doesNotMatch(img,/setInterval|createSignedUrl/)
 assert.match(ler('src/lib/otimizarImagem.ts'),/image\/webp/)
 assert.match(ler('src/lib/recortePerfil.ts'),/exportarImagemCanvas\(canvas, .85\)/)
 assert.match(ler('src/components/CartaoPerfilFormando.tsx'),/tamanho=\{1280\} fetchPriority="high"/)
 assert.match(ler('src/pages/Conteudo.tsx'),/aberta && <dialog/)
})

test('encoder seleciona WebP e usa JPEG quando o navegador não suporta WebP',async()=>{
 const {exportarImagemCanvas}=await import('../src/lib/otimizarImagem.ts')
 const chamadas=[]
 const canvas={toBlob(cb,mime){chamadas.push(mime);cb(new Blob(['x'],{type:mime}))}}
 assert.equal((await exportarImagemCanvas(canvas)).type,'image/webp')
 assert.deepEqual(chamadas,['image/webp'])
 const fallback={toBlob(cb,mime){cb(new Blob(['x'],{type:mime==='image/webp'?'image/png':'image/jpeg'}))}}
 assert.equal((await exportarImagemCanvas(fallback)).type,'image/jpeg')
})
