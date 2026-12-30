import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { AJUSTE_INICIAL, desenharPrevia, deslocarRecorte, exportarRecorte, formatoRecorte, janelaRecorte, type AjusteImagem, type DestinoImagem } from '../lib/recortePerfil'
import { useToast } from '../context/ToastContext'

export default function RecortarImagemPerfil({ arquivo, destino, ajusteInicial, onAplicar, onCancelar }: { arquivo: Blob; destino: DestinoImagem; ajusteInicial?: AjusteImagem; onAplicar: (arquivo: File, ajuste: AjusteImagem) => void; onCancelar: () => void }) {
  const notificar=useToast()
  const [imagem,setImagem]=useState<HTMLImageElement|null>(null)
  const [ajuste,setAjuste]=useState<AjusteImagem>(ajusteInicial??AJUSTE_INICIAL)
  const [ocupado,setOcupado]=useState(false)
  const [falha,setFalha]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null)
  const ativo=useRef(false)
  const arraste=useRef<{id:number;x:number;y:number}|null>(null)
  const proporcao=formatoRecorte[destino].largura/formatoRecorte[destino].altura
  useEffect(()=>{
    ativo.current=true
    const url=URL.createObjectURL(arquivo)
    const img=new Image()
    img.onload=()=>{
      if(!ativo.current)return
      if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40_000_000){
        setFalha(true);notificar('erro','Imagem muito grande. Escolha uma foto de até 40 megapixels.');return
      }
      setImagem(img)
    }
    img.onerror=()=>{if(ativo.current){setFalha(true);notificar('erro','Não foi possível abrir a imagem. Escolha outro arquivo.')}}
    img.src=url
    return()=>{ativo.current=false;img.onload=null;img.onerror=null;URL.revokeObjectURL(url)}
  },[arquivo,notificar])
  useEffect(()=>{
    if(imagem&&canvas.current){
      try{desenharPrevia(canvas.current,imagem,destino,ajuste)}
      catch{notificar('erro','Não foi possível gerar a prévia da imagem.')}
    }
  },[imagem,destino,ajuste,notificar])
  function iniciar(e:PointerEvent<HTMLCanvasElement>){
    if(!imagem||ocupado||!e.isPrimary||e.button!==0)return
    e.currentTarget.setPointerCapture(e.pointerId)
    arraste.current={id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  function deslocar(dx:number,dy:number,elemento:HTMLCanvasElement){
    if(!imagem||ocupado)return
    const rect=elemento.getBoundingClientRect()
    const j=janelaRecorte(elemento.width,elemento.height,proporcao)
    const largura=j.w*rect.width/elemento.width,altura=j.h*rect.height/elemento.height
    setAjuste(a=>deslocarRecorte(imagem.naturalWidth,imagem.naturalHeight,proporcao,a,dx,dy,largura,altura))
  }
  function mover(e:PointerEvent<HTMLCanvasElement>){
    const a=arraste.current
    if(!a||a.id!==e.pointerId)return
    deslocar(e.clientX-a.x,e.clientY-a.y,e.currentTarget)
    arraste.current={id:a.id,x:e.clientX,y:e.clientY}
  }
  function teclado(e:KeyboardEvent<HTMLCanvasElement>){
    const passo=e.shiftKey?24:6
    const d:Record<string,[number,number]>={ArrowLeft:[-passo,0],ArrowRight:[passo,0],ArrowUp:[0,-passo],ArrowDown:[0,passo]}
    if(!d[e.key])return
    e.preventDefault();deslocar(...d[e.key],e.currentTarget)
  }
  async function aplicar(){
    if(!imagem||ocupado||falha)return
    setOcupado(true)
    try{
      const recorte=await exportarRecorte(imagem,destino,ajuste)
      if(ativo.current)onAplicar(recorte,ajuste)
    }catch{if(ativo.current)notificar('erro','Não foi possível aplicar o recorte.')}
    finally{if(ativo.current)setOcupado(false)}
  }
  return <div className="cf-recorte">
    <div className="cf-recorte-area">
      {imagem&&!falha?<canvas ref={canvas} width={900} height={600} aria-label="Enquadramento da imagem" aria-describedby="cf-recorte-instrucao" role="img" tabIndex={0}
        onKeyDown={teclado} onPointerDown={iniciar} onPointerMove={mover}
        onPointerUp={()=>{arraste.current=null}} onPointerCancel={()=>{arraste.current=null}} onLostPointerCapture={()=>{arraste.current=null}}/>:<p role="status">{falha?'Imagem indisponível':'Preparando imagem…'}</p>}
    </div>
    <p id="cf-recorte-instrucao" className="sr-only">Arraste com o mouse ou dedo, ou use as setas do teclado para posicionar a imagem.</p>
    <div className="cf-zoom">
      <ZoomOut size={19} aria-hidden="true"/>
      <input aria-label="Zoom" type="range" min="1" max="4" step=".05" value={ajuste.zoom} aria-valuetext={Math.round(ajuste.zoom*100)+'%'} disabled={!imagem||ocupado||falha} onChange={e=>setAjuste(a=>({...a,zoom:Number(e.target.value)}))}/>
      <ZoomIn size={19} aria-hidden="true"/>
    </div>
    <div className="cf-recorte-acoes"><button type="button" className="cf-botao" disabled={ocupado} onClick={onCancelar}>Cancelar</button><button type="button" className="cf-botao cf-botao-principal" disabled={!imagem||ocupado||falha} onClick={()=>void aplicar()}>{ocupado?'Aplicando…':'Aplicar'}</button></div>
  </div>
}
