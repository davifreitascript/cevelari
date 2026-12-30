import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import MercadoPagoResumo from './MercadoPagoResumo'
type Status={conectada:boolean;pix_disponivel:boolean;reautorizacao_necessaria:boolean;aceite_marketplace:boolean;onboarding_disponivel:boolean;checkout_disponivel:false}
export default function MercadoPagoProducao({aceiteGeral}:{aceiteGeral:boolean}){
 const [situacao,setSituacao]=useState<Status|null>(null),[marcado,setMarcado]=useState(false),[ocupado,setOcupado]=useState(false),[erro,setErro]=useState(''),[revisao,setRevisao]=useState(0)
 const trava=useRef(false),producao=import.meta.env.VITE_SUPABASE_URL==='https://gspxzzwlpbubbzhxhfpi.supabase.co'
 useEffect(()=>{
  if(!producao)return
  let ativo=true
  void supabase.functions.invoke('mp-marketplace-prod-conta',{body:{acao:'status'}}).then(({data,error})=>{
   if(!ativo)return
   if(error||data?.ambiente!=='producao'||typeof data.onboarding_disponivel!=='boolean'||typeof data.aceite_marketplace!=='boolean'||data.checkout_disponivel!==false){setSituacao(null);setErro('Não foi possível consultar a integração.');return}
   setSituacao(data);setErro('')
  }).catch(()=>{if(ativo)setErro('Não foi possível consultar a integração.')})
  return()=>{ativo=false}
 },[revisao,producao])
 if(!producao)return null
 async function executar(acao:'aceitar'|'conectar'|'desconectar'){
  if(trava.current||!situacao||(acao==='aceitar'&&(!marcado||!aceiteGeral||!situacao.onboarding_disponivel))||(acao==='conectar'&&(!aceiteGeral||!situacao.aceite_marketplace||!situacao.onboarding_disponivel)))return
  trava.current=true;setOcupado(true);setErro('')
  try{
   const r=await supabase.functions.invoke('mp-marketplace-prod-conta',{body:{acao,termos_versao:'1.6',privacidade_versao:'1.6',aceite_legal:marcado}})
   if(r.error)throw new Error()
   if(acao==='conectar'){
    const url=new URL(r.data?.url)
    if(url.origin!=='https://auth.mercadopago.com.br'||url.pathname!=='/authorization')throw new Error()
    window.location.assign(url.toString())
   }else{if(r.data?.sucesso!==true)throw new Error();setMarcado(false);setRevisao(n=>n+1)}
  }catch{setErro('Não foi possível concluir a operação. Atualize e tente novamente.')}
  finally{trava.current=false;setOcupado(false)}
 }
 return <>
 <section className="cv-receb-pix-panel" aria-labelledby="mp-producao-titulo">
  <header className="cv-receb-pix-heading"><h2 id="mp-producao-titulo">Mercado Pago</h2><p className="text-sm">Conecte sua própria conta para a futura liberação de pagamentos automáticos.</p></header>
  <div className="cv-receb-pix-config space-y-3">
   <p role="status" className="cv-receb-pix-label">{situacao===null?'Conexão não verificada':situacao.reautorizacao_necessaria?'Reconexão necessária':situacao.conectada?'Conta conectada':situacao.onboarding_disponivel?'Conta não conectada':'Configuração em preparação'}</p>
   {situacao?.conectada&&<p className="text-sm">{situacao.pix_disponivel?'Pix indicado como disponível pelo provedor; elegibilidade para split ainda em validação.':'Pix indisponível para esta conta.'}</p>}
   <p className="text-sm">Cobranças Mercado Pago ainda desativadas. O Pix direto continua disponível.</p>
   {situacao?.onboarding_disponivel&&!situacao.aceite_marketplace&&<><label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 shrink-0" checked={marcado} disabled={ocupado} onChange={e=>setMarcado(e.target.checked)}/><span>Declaro ter 18 anos ou mais, aceito os <Link className="underline" to="/termos-de-uso?versao=1.6" target="_blank" rel="noopener noreferrer">Termos de Uso</Link> e estou ciente da <Link className="underline" to="/politica-de-privacidade?versao=1.6" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link> (versão 1.6 — Mercado Pago).</span></label><button type="button" className="cv-receb-pix-button" disabled={!marcado||!aceiteGeral||ocupado} onClick={()=>void executar('aceitar')}>Registrar aceite 1.6</button></>}
   <div className="flex flex-wrap gap-2">
    {situacao?.onboarding_disponivel&&<button type="button" className="cv-receb-pix-button cv-receb-pix-button-primary" disabled={!aceiteGeral||!situacao.aceite_marketplace||ocupado} onClick={()=>void executar('conectar')}>{situacao.conectada?'Reconectar conta':'Conectar Mercado Pago'}</button>}
    {(situacao?.conectada||situacao?.reautorizacao_necessaria)&&<button type="button" className="cv-receb-pix-button" disabled={ocupado} onClick={()=>void executar('desconectar')}>Desconectar da Celevari</button>}
    <button type="button" className="cv-receb-pix-button" disabled={ocupado} onClick={()=>setRevisao(n=>n+1)}>Atualizar</button>
   </div>
   {erro&&<p role="alert" className="text-sm text-red-400">{erro}</p>}
  </div>
 </section><MercadoPagoResumo/>
 </>
}
