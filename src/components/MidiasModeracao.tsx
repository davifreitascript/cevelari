import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
import {decidirMidiaModeracao, type BucketModeracao,type MidiaModeracao} from '../lib/moderacaoPerfil'
export default function MidiasModeracao({bucket,selecionar,direto=false}:{bucket:BucketModeracao;selecionar:(m:MidiaModeracao)=>void;direto?:boolean}){
 const [itens,setItens]=useState<MidiaModeracao[]>([])
 const [falha,setFalha]=useState(false)
 const [revisao,setRevisao]=useState(0)
 const [escolhida,setEscolhida]=useState('')
 const [ocupado,setOcupado]=useState(false)
 const [erroAcao,setErroAcao]=useState(false)
 useEffect(()=>{let ativo=true;void (async()=>{try{
  const {data,error}=await supabase.rpc('moderacao_minhas_midias',{p_bucket:bucket})
  if(error)throw error
  if(ativo){setItens(data??[]);setFalha(false)}
 }catch{if(ativo)setFalha(true)}})();return()=>{ativo=false}},[bucket,revisao])
 async function usar(m:MidiaModeracao){
  if(ocupado||m.estado==='rejeitada'||(!direto&&m.estado!=='aprovada'))return
  setOcupado(true);setErroAcao(false)
  try{
   if(m.estado==='pendente'){
    // Recupera envios anteriores sem exigir uma visita à central de moderação.
    await decidirMidiaModeracao(m.id,true)
    setItens(p=>p.map(i=>i.id===m.id?{...i,estado:'aprovada'}:i))
   }
   selecionar({...m,estado:'aprovada'});setEscolhida(m.id)
  }catch{setErroAcao(true)}finally{setOcupado(false)}
 }
 const lista=<>
  {erroAcao&&<p role="alert">Não foi possível recuperar esta imagem. Você pode enviar uma nova.</p>}
  {falha?<p role="alert">Não foi possível consultar as imagens.</p>:itens.length? <ul className="space-y-2 max-h-48 overflow-auto">{itens.map(m=><li key={m.id} className="flex justify-between items-center gap-2"><span>{m.destino==='avatar'?'Foto':'Capa'} · {new Date(m.criado_em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})} · {m.estado}</span>{(m.estado==='aprovada'||(direto&&m.estado==='pendente'))&&<button type="button" disabled={ocupado} className="cf-botao" onClick={()=>void usar(m)}>{escolhida===m.id?'Selecionada':'Usar'}</button>}</li>)}</ul>:<p>Nenhuma imagem enviada anteriormente.</p>}
 </>
 if(direto)return <details className="rounded-xl border border-[#a1844f]/30 p-3 space-y-2 text-sm">
  <summary className="cursor-pointer font-medium">Imagens anteriores</summary>
  <p>Novas fotos e capas são salvas diretamente. Você também pode reutilizar um envio anterior.</p>
  <button type="button" className="underline" onClick={()=>setRevisao(n=>n+1)}>Atualizar</button>
  {lista}
 </details>
 return <section className="rounded-xl border border-[#a1844f]/30 p-3 space-y-2 text-sm">
  <div className="flex items-center justify-between gap-2"><strong>Revisão de imagens</strong><button type="button" className="underline" onClick={()=>setRevisao(n=>n+1)}>Atualizar</button></div>
  <p>Novas fotos e capas ficam privadas até a aprovação. A imagem atual é preservada. Depois de aprovada, selecione a imagem e salve o perfil.</p>
  {lista}
 </section>
}
