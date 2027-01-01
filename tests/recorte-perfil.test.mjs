import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {calcularRecorte,AJUSTE_INICIAL,formatoRecorte,janelaRecorte,deslocarRecorte} from '../src/lib/recortePerfil.ts'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('recorte central, zoom, limites e rotação sem área vazia',()=>{
  for(const [w,h] of [[4000,3000],[1080,1920],[500,500],[1800,400]])for(const ratio of [1,4/5,4])for(const giro of [0,90,180,270,-90])for(const zoom of [1,2,4])for(const xy of [0,50,100]){
    const c=calcularRecorte(w,h,ratio,{zoom,x:xy,y:100-xy,giro})
    assert.ok(c.x>=0&&c.y>=0&&c.x+c.w<=c.largura+0.001&&c.y+c.h<=c.altura+0.001)
    assert.ok(Math.abs(c.w/c.h-ratio)<0.00001)
  }
  const c=calcularRecorte(4000,2000,1,AJUSTE_INICIAL)
  assert.equal(c.x,1000);assert.equal(c.w,2000);assert.equal(c.y,0)
  assert.equal(formatoRecorte.capa.largura/formatoRecorte.capa.altura,4)
  assert.equal(formatoRecorte.avatar.largura/formatoRecorte.avatar.altura,4/5)
})
test('modal nativo, toasts no top-layer, dashboard sem atalhos e Pix direto',()=>{
  const editor=ler('src/components/EditorPerfilFormando.tsx')
  assert.match(editor,/showModal\(\)/)
  assert.match(editor,/data-cv-toast-host/)
  assert.match(editor,/notificar\('sucesso'/)
  assert.match(editor,/notificar\('erro'/)
  assert.match(ler('src/context/ToastProvider.tsx'),/dialog\[data-cv-toast-host\]\[open\]/)
  const painel=ler('src/pages/FormandoDashboard.tsx')
  assert.doesNotMatch(painel,/IndicadoresPixDireto|Atalhos do formando|\/formando\/pix|\/formando\/presentes/)
  assert.doesNotMatch(painel,/MercadoPagoResumo/)
  assert.match(ler('src/pages/FormandoPresentes.tsx'),/<RecebimentosComAceite\s*\/>/)
  assert.match(ler('src/components/RecebimentosComAceite.tsx'),/<MercadoPagoProducao\b/)
  assert.match(ler('src/components/MercadoPagoProducao.tsx'),/<MercadoPagoResumo\s*\/>/)
  const css=ler('src/styles/perfil-formando.css')
  assert.match(css,/aspect-ratio:4\/1/)
  assert.match(css,/100dvh/)
  assert.match(css,/\.cf-capa\s*\{[^}]*width:100%[^}]*max-height:240px/)
  assert.match(css,/\.cf-capa-img\s*\{[^}]*position:absolute[^}]*inset:0[^}]*width:100%[^}]*height:100%[^}]*object-fit:cover/)
})

test('janela central e arraste: tamanho correto, limites e reversão imediata',()=>{
  for(const [w,h] of [[900,600],[320,200],[500,800]])for(const ratio of [1,4/5,4]){
    const j=janelaRecorte(w,h,ratio)
    assert.ok(j.x>=0&&j.y>=0&&j.x+j.w<=w&&j.y+j.h<=h)
    assert.ok(Math.abs(j.w/j.h-ratio)<.00001)
    assert.ok(Math.abs(j.x+j.w/2-w/2)<.00001)
  }
  const a={...AJUSTE_INICIAL,zoom:2}
  const esquerda=deslocarRecorte(1600,1000,4,a,100000,0,300,75)
  assert.equal(esquerda.x,0)
  assert.ok(deslocarRecorte(1600,1000,4,esquerda,-10,0,300,75).x>0)
  const baixo=deslocarRecorte(1600,1000,4,a,0,-100000,300,75)
  assert.equal(baixo.y,100)
})
test('editor com uma única barra e movimento por ponteiro e teclado',()=>{
  const recorte=ler('src/components/RecortarImagemPerfil.tsx')
  assert.equal((recorte.match(/type="range"/g)??[]).length,1)
  assert.match(recorte,/onPointerMove=\{mover\}/)
  assert.match(recorte,/onKeyDown=\{teclado\}/)
  assert.match(recorte,/desenharPrevia/)
  assert.doesNotMatch(recorte,/Posição horizontal|Posição vertical|Girar 90|Redefinir/)
  const editor=ler('src/components/EditorPerfilFormando.tsx')
  assert.doesNotMatch(editor,/Ver perfil|ExternalLink/)
  assert.match(editor,/originais\.current\[recorte\.destino\]/)
})

test('prévia do avatar tem moldura retangular e exportação usa mesma proporção',()=>{
  const lib=ler('src/lib/recortePerfil.ts')
  assert.match(lib,/avatar: \{ largura: 768, altura: 960 \}/)
  assert.match(lib,/destino==='avatar'&&typeof ctx.roundRect==='function'\) ctx.roundRect\(j.x,j.y,j.w,j.h,/)
  assert.match(lib,/else ctx.rect\(j.x,j.y,j.w,j.h\)/)
  assert.doesNotMatch(lib,/ctx\.arc\(/)
  assert.match(lib,/canvas.width = formatoRecorte\[destino\].largura/)
  assert.match(lib,/canvas.height = formatoRecorte\[destino\].altura/)
})
