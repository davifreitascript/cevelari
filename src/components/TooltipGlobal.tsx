import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { posicaoTooltip } from '../lib/posicaoTooltip'
import '../styles/tooltips.css'

const SELETOR='[data-tooltip]'
const ID='cv-tooltip-global'
const texto=(el:Element|null)=>el?.getAttribute('data-tooltip')?.trim()??''
function alvo(no:EventTarget|null):Element|null{
 const el=no instanceof Element?no.closest(SELETOR):null
 return el&&texto(el)?el:null
}
function contem(el:Element|null,no:EventTarget|null){return !!el&&no instanceof Node&&el.contains(no)}

/** Uma única camada compartilhada: não altera o layout dos controles nem usa title nativo. */
export default function TooltipGlobal(){
 const {key}=useLocation()
 useEffect(()=>{
  const balao=document.createElement('div')
  balao.id=ID
  balao.className='cv-tooltip-global'
  balao.setAttribute('role','tooltip')
  balao.hidden=true
  document.body.appendChild(balao)
  let atual:Element|null=null
  let mouse:Element|null=null
  let foco:Element|null=null
  let abertura=0,fechamento=0,quadro=0
  let visivel=false,emPopover=false,descrito=false

  function cancelar(){window.clearTimeout(abertura);window.clearTimeout(fechamento)}
  function retirarDescricao(){
   if(atual&&descrito){
    const ids=(atual.getAttribute('aria-describedby')??'').split(/\s+/).filter(id=>id&&id!==ID)
    if(ids.length)atual.setAttribute('aria-describedby',ids.join(' '))
    else atual.removeAttribute('aria-describedby')
   }
   descrito=false
  }
  function esconder(){
   cancelar()
   window.cancelAnimationFrame(quadro)
   retirarDescricao()
   if(emPopover){try{balao.hidePopover()}catch{/* O diálogo pode ter sido fechado. */}}
   emPopover=false
   balao.removeAttribute('popover')
   balao.hidden=true
   balao.textContent=''
   atual=null;visivel=false
  }
  function posicionar(){
   if(!visivel||!atual)return
   if(!atual.isConnected||!texto(atual)||!atual.getClientRects().length){esconder();return}
   const dialogo=atual.closest('dialog')
   if(dialogo&&!dialogo.open){esconder();return}
   const vv=window.visualViewport
   const viewport={left:vv?.offsetLeft??0,top:vv?.offsetTop??0,width:vv?.width??document.documentElement.clientWidth,height:vv?.height??document.documentElement.clientHeight}
   const r=atual.getBoundingClientRect()
   if(r.bottom<viewport.top||r.top>viewport.top+viewport.height||r.right<viewport.left||r.left>viewport.left+viewport.width){esconder();return}
   balao.style.maxWidth=Math.max(0,Math.min(288,viewport.width-20))+'px'
   const p=posicaoTooltip(r,{width:balao.offsetWidth,height:balao.offsetHeight},viewport)
   balao.style.left=Math.round(p.x)+'px'
   balao.style.top=Math.round(p.y)+'px'
  }
  function atualizarPosicao(){window.cancelAnimationFrame(quadro);quadro=window.requestAnimationFrame(posicionar)}
  function mostrar(el:Element){
   if(atual!==el||!el.isConnected||!texto(el)||!el.getClientRects().length)return
   const dialogo=el.closest('dialog')
   if(dialogo&&!dialogo.open){esconder();return}
   // Descendente do diálogo para não ficar inerte; popover manual fica acima da top layer.
   const destino=dialogo??document.body
   destino.appendChild(balao)
   balao.textContent=texto(el)
   balao.hidden=false
   balao.style.left='0px';balao.style.top='0px'
   if(typeof balao.showPopover==='function'){
    balao.setAttribute('popover','manual')
    try{balao.showPopover();emPopover=true}catch{balao.removeAttribute('popover')}
   }
   const descricao=(el.getAttribute('aria-describedby')??'').split(/\s+/).filter(Boolean)
   // Evita que leitores de tela repitam um rótulo idêntico.
   if(el.getAttribute('aria-label')!==texto(el)&&!descricao.includes(ID)){
    el.setAttribute('aria-describedby',[...descricao,ID].join(' '));descrito=true
   }
   visivel=true
   posicionar()
  }
  function agendar(el:Element,imediato=false){
   window.clearTimeout(fechamento)
   if(atual===el&&visivel)return
   if(atual!==el)esconder()
   else window.clearTimeout(abertura)
   atual=el
   abertura=window.setTimeout(()=>mostrar(el),imediato?0:350)
  }
  function afastar(){
   if(foco&&atual===foco)return
   window.clearTimeout(abertura)
   window.clearTimeout(fechamento)
   fechamento=window.setTimeout(esconder,140)
  }
  function sobre(e:PointerEvent){
   if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return
   if(contem(balao,e.target)){window.clearTimeout(fechamento);return}
   const el=alvo(e.target)
   if(!el||el===mouse)return
   mouse=el
   agendar(el)
  }
  function fora(e:PointerEvent){
   if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return
   if(contem(balao,e.target)){
    if(contem(atual,e.relatedTarget))return
    afastar();return
   }
   const el=alvo(e.target)
   if(!el||contem(el,e.relatedTarget))return
   if(mouse===el)mouse=null
   if(atual===el&&!contem(balao,e.relatedTarget))afastar()
  }
  function receberFoco(e:FocusEvent){
   const el=alvo(e.target)
   if(!(e.target instanceof Element)||!el||!e.target.matches(':focus-visible'))return
   foco=el;agendar(el,true)
  }
  function perderFoco(e:FocusEvent){
   if(foco&&contem(foco,e.target)&&!contem(foco,e.relatedTarget)){
    const anterior=foco;foco=null
    if(atual===anterior&&mouse!==anterior)esconder()
   }
  }
  function teclado(e:KeyboardEvent){
   if(e.key==='Escape'&&visivel){
    e.preventDefault();e.stopPropagation();esconder()
   }
  }
  function clique(){esconder()}
  function sairJanela(){mouse=null;foco=null;esconder()}
  const observer=new MutationObserver(()=>{
   if(!atual)return
   if(!atual.isConnected||!texto(atual)||!atual.getClientRects().length||atual.closest('dialog:not([open])')){esconder();return}
   if(visivel&&balao.textContent!==texto(atual)){balao.textContent=texto(atual);atualizarPosicao()}
  })
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-tooltip','open','hidden']})
  document.addEventListener('pointerover',sobre,true)
  document.addEventListener('pointerout',fora,true)
  document.addEventListener('focusin',receberFoco,true)
  document.addEventListener('focusout',perderFoco,true)
  document.addEventListener('keydown',teclado,true)
  document.addEventListener('pointerdown',clique,true)
  document.addEventListener('scroll',atualizarPosicao,true)
  window.addEventListener('resize',atualizarPosicao)
  window.addEventListener('blur',sairJanela)
  window.visualViewport?.addEventListener('resize',atualizarPosicao)
  window.visualViewport?.addEventListener('scroll',atualizarPosicao)
  return()=>{
   observer.disconnect();esconder();balao.remove()
   document.removeEventListener('pointerover',sobre,true)
   document.removeEventListener('pointerout',fora,true)
   document.removeEventListener('focusin',receberFoco,true)
   document.removeEventListener('focusout',perderFoco,true)
   document.removeEventListener('keydown',teclado,true)
   document.removeEventListener('pointerdown',clique,true)
   document.removeEventListener('scroll',atualizarPosicao,true)
   window.removeEventListener('resize',atualizarPosicao)
   window.removeEventListener('blur',sairJanela)
   window.visualViewport?.removeEventListener('resize',atualizarPosicao)
   window.visualViewport?.removeEventListener('scroll',atualizarPosicao)
  }
 },[key])
 return null
}
