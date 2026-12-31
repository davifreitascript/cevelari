import {useState} from 'react'
import {Flag} from 'lucide-react'
import {supabase} from '../lib/supabase'
import {useToast} from '../context/ToastContext'
export default function DenunciarPerfil({perfil}:{perfil:string}){
 const [aberto,setAberto]=useState(false)
 const [motivo,setMotivo]=useState('ofensa')
 const [ocupado,setOcupado]=useState(false)
 const toast=useToast()
 async function enviar(){
  if(ocupado)return
  setOcupado(true)
  try{const {error}=await supabase.rpc('moderacao_denunciar',{p_perfil:perfil,p_motivo:motivo});if(error)throw error;toast('sucesso','Denúncia recebida pela moderação.');setAberto(false)}
  catch{toast('erro','Não foi possível registrar a denúncia.')}
  finally{setOcupado(false)}
 }
 return <div className="mt-3 text-sm"><button className="cf-botao" type="button" onClick={()=>setAberto(v=>!v)} aria-expanded={aberto}><Flag size={16}/> Denunciar perfil</button>{aberto&&<div className="mt-2 rounded-xl border border-[#a1844f]/30 p-4 space-y-3"><label className="block" htmlFor={'motivo-'+perfil}>Motivo da denúncia</label><select id={'motivo-'+perfil} value={motivo} onChange={e=>setMotivo(e.target.value)} className="w-full rounded-lg border bg-transparent p-2"><option value="ofensa">Conteúdo ofensivo</option><option value="imagem">Imagem imprópria</option><option value="assedio">Assédio</option><option value="fraude">Fraude ou falsidade</option><option value="outro">Outro motivo</option></select><p>Seu perfil não será identificado para a pessoa denunciada.</p><button className="cf-botao cf-botao-principal" type="button" disabled={ocupado} onClick={()=>void enviar()}>{ocupado?'Enviando…':'Enviar denúncia'}</button></div>}</div>
}
