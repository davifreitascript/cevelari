import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
import type {BucketModeracao,MidiaModeracao} from '../lib/moderacaoPerfil'
export default function MidiasModeracao({bucket,selecionar}:{bucket:BucketModeracao;selecionar:(m:MidiaModeracao)=>void}){
 const [itens,setItens]=useState<MidiaModeracao[]>([])
 const [falha,setFalha]=useState(false)
 const [revisao,setRevisao]=useState(0)
 const [escolhida,setEscolhida]=useState('')
 useEffect(()=>{let ativo=true;void (async()=>{try{
  const {data,error}=await supabase.rpc('moderacao_minhas_midias',{p_bucket:bucket})
  if(error)throw error
  if(ativo){setItens(data??[]);setFalha(false)}
 }catch{if(ativo)setFalha(true)}})();return()=>{ativo=false}},[bucket,revisao])
 return <section className="rounded-xl border border-[#a1844f]/30 p-3 space-y-2 text-sm">
  <div className="flex items-center justify-between gap-2"><strong>Revisão de imagens</strong><button type="button" className="underline" onClick={()=>setRevisao(n=>n+1)}>Atualizar</button></div>
  <p>Novas fotos e capas ficam privadas até a aprovação. A imagem atual é preservada. Depois de aprovada, selecione a imagem e salve o perfil.</p>
  {falha?<p role="alert">Não foi possível consultar a revisão.</p>:itens.length? <ul className="space-y-2 max-h-48 overflow-auto">{itens.map(m=><li key={m.id} className="flex justify-between items-center gap-2"><span>{m.destino==='avatar'?'Foto':'Capa'} · {new Date(m.criado_em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})} · {m.estado}</span>{m.estado==='aprovada'&&<button type="button" className="cf-botao" onClick={()=>{selecionar(m);setEscolhida(m.id)}}>{escolhida===m.id?'Selecionada':'Usar'}</button>}</li>)}</ul>:<p>Nenhuma imagem enviada para revisão.</p>}
 </section>
}
