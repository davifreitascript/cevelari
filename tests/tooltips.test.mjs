import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {posicaoTooltip} from '../src/lib/posicaoTooltip.ts'
const viewport={left:0,top:0,width:320,height:640}
const alvo=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height})
test('tooltip muda de lado e permanece dentro da tela',()=>{
 assert.equal(posicaoTooltip(alvo(140,10,32,32),{width:120,height:34},viewport).lado,'abaixo')
 assert.equal(posicaoTooltip(alvo(140,600,32,32),{width:120,height:34},viewport).lado,'acima')
 assert.equal(posicaoTooltip(alvo(0,300,20,20),{width:120,height:34},viewport).x,10)
 assert.equal(posicaoTooltip(alvo(300,300,20,20),{width:120,height:34},viewport).x,190)
 const zoom={left:80,top:120,width:180,height:220}
 const p=posicaoTooltip(alvo(250,130,10,20),{width:100,height:40},zoom)
 assert.ok(p.x>=90&&p.x+100<=250&&p.y>=130&&p.y+40<=330)
})
test('app não usa title nativo nos componentes; títulos de documento e aria-label permanecem',()=>{
 const raiz=new URL('../src/',import.meta.url)
 for(const path of readdirSync(raiz,{recursive:true}).filter(p=>p.endsWith('.tsx'))){
  const s=readFileSync(new URL(String(path),raiz),'utf8')
  assert.doesNotMatch(s,/(?<![\w.-])title=(?=["'{])/,`title nativo em ${path}`)
 }
 const tooltip=readFileSync(new URL('../src/components/TooltipGlobal.tsx',import.meta.url),'utf8')
 assert.match(tooltip,/showPopover\(\)/)
 assert.match(tooltip,/focusin/)
 assert.match(tooltip,/Escape/)
 assert.match(tooltip,/role','tooltip'/)
 assert.match(tooltip,/pointerType!=='mouse'/)
 assert.match(readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8'),/<TooltipGlobal \/>/)
})
