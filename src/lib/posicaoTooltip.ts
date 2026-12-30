type Retangulo={left:number;top:number;right:number;bottom:number;width:number;height:number}
type Viewport={left:number;top:number;width:number;height:number}
type Tamanho={width:number;height:number}
/** Coordenadas no viewport, inclusive em zoom; o balão nunca ultrapassa as bordas. */
export function posicaoTooltip(alvo:Retangulo,tamanho:Tamanho,viewport:Viewport,folga=8,margem=10){
 const centro=alvo.left+alvo.width/2
 const maxX=viewport.left+viewport.width-margem-tamanho.width
 const maxY=viewport.top+viewport.height-margem-tamanho.height
 const x=Math.max(viewport.left+margem,Math.min(centro-tamanho.width/2,maxX))
 const acima=alvo.top-folga-tamanho.height
 const abaixo=alvo.bottom+folga
 const cabeAcima=acima>=viewport.top+margem
 const cabeAbaixo=abaixo<=maxY
 const lado=cabeAcima||(!cabeAbaixo&&alvo.top-viewport.top>viewport.top+viewport.height-alvo.bottom)?'acima':'abaixo'
 const y=Math.max(viewport.top+margem,Math.min(lado==='acima'?acima:abaixo,maxY))
 return {x,y,lado}
}
