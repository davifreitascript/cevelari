import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { VERSAO_LEGAL } from '../lib/legal'
import AceiteLegal from './AceiteLegal'
import RecebimentosPixDireto from './RecebimentosPixDireto'
import MercadoPagoProducao from './MercadoPagoProducao'

export default function RecebimentosComAceite() {
  const {session,mfaLoading,mfaErro,mfaConfigurado,mfaVerificado} = useAuth()
  if (!session || mfaLoading || mfaErro || !mfaConfigurado || !mfaVerificado) return <RecebimentosPixDireto />
  return <PainelAceite key={session.user.id} />
}

function PainelAceite() {
  const [aceito,setAceito] = useState<boolean|null>(null)
  const [marcado,setMarcado] = useState(false)
  const [ocupado,setOcupado] = useState(false)
  const [erro,setErro] = useState('')
  const [revisao,setRevisao] = useState(0)
  const lock = useRef(false)
  useEffect(()=>{
    let ativo=true
    void (async()=>{
      try {
        const {data,error} = await supabase.rpc('consultar_meu_aceite_legal')
        if(error || typeof data!=='boolean') throw error ?? new Error()
        if(ativo) setAceito(data)
      } catch { if(ativo) setErro('Não foi possível consultar o aceite. Atualize e tente novamente.') }
    })()
    return ()=>{ativo=false}
  },[revisao])

  async function registrar(){
    if(lock.current || !marcado || aceito!==false) return
    lock.current=true;setOcupado(true);setErro('')
    try {
      const {data,error}=await supabase.rpc('registrar_meu_aceite_legal',{
        p_termos:VERSAO_LEGAL,p_privacidade:VERSAO_LEGAL,p_aceite:marcado,
      })
      if(error || data!==true) throw error ?? new Error()
      setAceito(true);setMarcado(false)
    }catch{setErro('Não foi possível registrar o aceite. Tente novamente.')}
    finally{lock.current=false;setOcupado(false)}
  }

  return <>
    {aceito!==true && <section className="space-y-4 rounded-lg border border-[#c5a46d]/30 bg-[#181818] p-5">
      <h2 className="font-serif text-xl">Atualização dos documentos</h2>
      {aceito===null ? <p className="text-sm text-gray-400">Verificando aceite...</p> : <>
        <p className="text-sm text-gray-400">Para gerar novos códigos Pix quando disponíveis, registre seu aceite. O histórico permanece acessível.</p>
        <AceiteLegal checked={marcado} onChange={setMarcado} disabled={ocupado} escuro />
        <button type="button" disabled={!marcado || ocupado} onClick={registrar}
          className="rounded-md bg-[#c5a46d] px-4 py-2.5 text-sm font-medium text-[#111] disabled:opacity-40">
          {ocupado?'Registrando...':'Registrar aceite'}
        </button>
      </>}
      {erro && <div className="space-y-2"><p role="alert" className="text-sm text-red-400">{erro}</p>
        {aceito===null && <button type="button" className="text-sm underline" onClick={()=>{setAceito(null);setErro('');setRevisao(v=>v+1)}}>Atualizar</button>}
      </div>}
    </section>}
    {/* O histórico permanece disponível enquanto o aceite é verificado. */}
    <RecebimentosPixDireto key={aceito===true?'legal-atual':'legal-pendente'} aceiteLegal={aceito} />
    <MercadoPagoProducao aceiteGeral={aceito===true} />
  </>
}
