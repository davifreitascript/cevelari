import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { RotateCcw, RotateCw, RefreshCw, ZoomIn, Move } from 'lucide-react'
import { AJUSTE_INICIAL, calcularRecorte, desenharRecorte, exportarRecorte, formatoRecorte, limitar, type AjusteImagem, type DestinoImagem } from '../lib/recortePerfil'
import { useToast } from '../context/ToastContext'

export default function RecortarImagemPerfil({ arquivo, destino, onAplicar, onCancelar }: { arquivo: Blob; destino: DestinoImagem; onAplicar: (arquivo: File) => void; onCancelar: () => void }) {
  const notificar = useToast()
  const [imagem,setImagem] = useState<HTMLImageElement|null>(null)
  const [ajuste,setAjuste] = useState<AjusteImagem>(AJUSTE_INICIAL)
  const [ocupado,setOcupado] = useState(false)
  const [falha,setFalha] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const ativo = useRef(false)
  const arraste = useRef<{ id:number; x:number; y:number; ajuste:AjusteImagem } | null>(null)
  const proporcao = formatoRecorte[destino].largura / formatoRecorte[destino].altura
  useEffect(() => {
    ativo.current=true
    const url=URL.createObjectURL(arquivo)
    const img=new Image()
    img.onload=()=>{
      if (!ativo.current) return
      if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 40_000_000) {
        setFalha(true); notificar('erro','Imagem muito grande. Escolha uma foto de até 40 megapixels.'); return
      }
      setImagem(img)
    }
    img.onerror=()=>{if(ativo.current){setFalha(true);notificar('erro','Não foi possível abrir a imagem. Escolha outro arquivo.')}}
    img.src=url
    return ()=>{ativo.current=false;img.onload=null;img.onerror=null;URL.revokeObjectURL(url)}
  },[arquivo,notificar])
  useEffect(()=>{
    if (imagem && canvas.current) {
      try { desenharRecorte(canvas.current,imagem,ajuste) } catch { notificar('erro','Não foi possível gerar a prévia da imagem.') }
    }
  },[imagem,ajuste,notificar])
  function iniciar(e:PointerEvent<HTMLCanvasElement>){
    if (!imagem || ocupado || !e.isPrimary || e.button!==0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    arraste.current={id:e.pointerId,x:e.clientX,y:e.clientY,ajuste}
  }
  function mover(e:PointerEvent<HTMLCanvasElement>){
    const a=arraste.current
    if (!a || a.id!==e.pointerId || !imagem) return
    const rect=e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const c=calcularRecorte(imagem.naturalWidth,imagem.naturalHeight,proporcao,a.ajuste)
    setAjuste({...a.ajuste,x:c.excessoX>0?limitar(a.ajuste.x-(e.clientX-a.x)*c.w/rect.width/c.excessoX*100,0,100):50,y:c.excessoY>0?limitar(a.ajuste.y-(e.clientY-a.y)*c.h/rect.height/c.excessoY*100,0,100):50})
  }
  async function aplicar(){
    if (!imagem || ocupado || falha) return
    setOcupado(true)
    try {
      const recorte=await exportarRecorte(imagem,destino,ajuste)
      if(ativo.current) onAplicar(recorte)
    } catch {if(ativo.current) notificar('erro','Não foi possível aplicar o recorte.')}
    finally {if(ativo.current) setOcupado(false)}
  }
  const limite=imagem?calcularRecorte(imagem.naturalWidth,imagem.naturalHeight,proporcao,ajuste):null
  return <div className="cf-recorte">
    <div className={'cf-recorte-area '+(destino==='avatar'?'cf-recorte-avatar':'cf-recorte-capa')}>
      {imagem && !falha ? <canvas ref={canvas} width={destino==='avatar'?480:800} height={destino==='avatar'?480:200} aria-label="Prévia do recorte" role="img" onPointerDown={iniciar} onPointerMove={mover} onPointerUp={()=>{arraste.current=null}} onPointerCancel={()=>{arraste.current=null}} onLostPointerCapture={()=>{arraste.current=null}}/> : <p role="status">{falha?'Imagem indisponível':'Preparando imagem…'}</p>}
    </div>
    <p className="cf-dica"><Move size={15} aria-hidden="true"/> Arraste a imagem para enquadrar ou use os controles.</p>
    <fieldset disabled={!imagem||ocupado||falha} className="cf-ajustes">
      <label className="cf-range"><span><ZoomIn size={17}/> Zoom <output>{Math.round(ajuste.zoom*100)}%</output></span><input aria-label="Zoom" type="range" min="1" max="4" step=".05" value={ajuste.zoom} onChange={e=>setAjuste(a=>({...a,zoom:Number(e.target.value)}))}/></label>
      <label className="cf-range"><span>Posição horizontal</span><input aria-label="Posição horizontal" type="range" min="0" max="100" disabled={!limite?.excessoX} value={ajuste.x} onChange={e=>setAjuste(a=>({...a,x:Number(e.target.value)}))}/></label>
      <label className="cf-range"><span>Posição vertical</span><input aria-label="Posição vertical" type="range" min="0" max="100" disabled={!limite?.excessoY} value={ajuste.y} onChange={e=>setAjuste(a=>({...a,y:Number(e.target.value)}))}/></label>
      <div className="cf-girar">
        <button type="button" className="cf-botao" aria-label="Girar 90 graus à esquerda" onClick={()=>setAjuste(a=>({...a,giro:a.giro-90,x:50,y:50}))}><RotateCcw size={18}/> Girar</button>
        <button type="button" className="cf-botao" aria-label="Girar 90 graus à direita" onClick={()=>setAjuste(a=>({...a,giro:a.giro+90,x:50,y:50}))}><RotateCw size={18}/> Girar</button>
        <button type="button" className="cf-botao" onClick={()=>setAjuste(AJUSTE_INICIAL)}><RefreshCw size={16}/> Redefinir</button>
      </div>
    </fieldset>
    <div className="cf-recorte-acoes"><button type="button" className="cf-botao" disabled={ocupado} onClick={onCancelar}>Voltar</button><button type="button" className="cf-botao cf-botao-principal" disabled={!imagem||ocupado||falha} onClick={()=>void aplicar()}>{ocupado?'Aplicando…':'Aplicar recorte'}</button></div>
  </div>
}
