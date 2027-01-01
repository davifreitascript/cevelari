import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react'
import { useAuth } from '../context/AuthContext'
import { escopoMidias, objetoMidia, obterOriginal, obterMiniatura, previaMidia } from '../lib/midiasProtegidas'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src?: string | null; onUnavailable?: () => void; tamanho?: 192 | 640 | 1280 }

export default function ImagemProtegida({ src, onUnavailable, tamanho, loading = 'eager', fetchPriority = loading === 'lazy' ? 'low' : 'auto', decoding = 'async', onLoad, ...props }: Props) {
  const escopo = escopoMidias(useAuth())
  const img = useRef<HTMLImageElement>(null)
  const [visivel, setVisivel] = useState(false)
  const [falha, setFalha] = useState<string | null>(null)
  const [imagem, setImagem] = useState<{ chave: string; url: string; previa: boolean } | null>(null)
  const indisponivel = useRef(onUnavailable)
  useEffect(()=>{indisponivel.current=onUnavailable},[onUnavailable])
  const privada = objetoMidia(src)
  const bucket = privada?.bucket, caminho = privada?.caminho
  const chave = JSON.stringify([escopo,bucket,caminho,tamanho])
  useEffect(()=>{
    if (loading !== 'lazy' || !img.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){setVisivel(true);observer.disconnect()}
    },{rootMargin:'160px'})
    observer.observe(img.current)
    return ()=>observer.disconnect()
  },[loading])
  useEffect(()=>{
    if (!bucket || !caminho || !escopo || (loading==='lazy' && !visivel && typeof IntersectionObserver !== 'undefined')) return
    let ativo = true
    const urls: string[] = []
    const obj={bucket,caminho}
    const exibir=(blob:Blob,previa:boolean)=>{
      if(!ativo)return
      const url=URL.createObjectURL(blob);urls.push(url)
      setImagem({chave,url,previa});setFalha(null)
    }
    const previa = !tamanho && previaMidia(escopo,obj)
    if(previa)exibir(previa,true)
    const prioridade = fetchPriority==='high'?2:fetchPriority==='low'?0:1
    const pedido = tamanho ? obterMiniatura(escopo,obj,tamanho,prioridade) : obterOriginal(escopo,obj,prioridade)
    void pedido.then(blob=>exibir(blob,false)).catch(()=>{if(ativo){setFalha(chave);indisponivel.current?.()}})
    return ()=>{ativo=false;urls.forEach(url=>URL.revokeObjectURL(url))}
  },[bucket,caminho,escopo,chave,loading,visivel,tamanho,fetchPriority])
  const atual = privada && imagem?.chave===chave ? imagem : null
  const url = privada ? (escopo ? atual?.url : undefined) : src ?? undefined
  return <img {...props} ref={img} src={url} loading={loading} fetchPriority={fetchPriority} decoding={decoding}
    data-cv-previa={atual?.previa || undefined} data-cv-carregando={Boolean(privada && escopo && !url && falha!==chave) || undefined} referrerPolicy="no-referrer" onLoad={e=>{if(!atual?.previa)onLoad?.(e)}} />
}
