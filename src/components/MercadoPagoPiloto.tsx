import { useDialogo } from '../context/DialogoContext'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
type Tentativa={id:string;ordem?:number;status:string;pagamento_id:string|null;valor_centavos:number;comissao_centavos:number;qr_code:string|null;expira_em:string|null;ultima_conciliacao_em:string|null;motivo_conciliacao:string|null}
type Estado={habilitado:boolean;segunda_disponivel?:boolean;anterior?:{id:string;status:string;falhas:number;motivo:string|null}|null;alvo:{formando_id:string;nome:string}|null;tentativa:Tentativa|null;valor_centavos:number;percentual_comissao:number;comissao_centavos:number}
const reais=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100)
const estados:Record<string,string>={em_processamento:'Criação não confirmada',aguardando_pagamento:'Aguardando pagamento',pago:'Aprovado',em_revisao:'Em revisão',em_disputa:'Em disputa',cancelado:'Cancelado',expirado:'Expirado',reembolsado:'Reembolsado',reembolso_parcial:'Reembolso parcial'}
export default function MercadoPagoPiloto(){
  const confirmarAcao = useDialogo()
 const [estado,setEstado]=useState<Estado|null>(null),[erro,setErro]=useState(''),[versao,setVersao]=useState(0),[ocupado,setOcupado]=useState(false),[bloqueado,setBloqueado]=useState(false),[carregando,setCarregando]=useState(true),[copiado,setCopiado]=useState(false)
 const [agora,setAgora]=useState(0),[conferencia,setConferencia]=useState(false)
 const [nome,setNome]=useState(''),[sobrenome,setSobrenome]=useState(''),[email,setEmail]=useState(''),[cpf,setCpf]=useState(''),[aceite,setAceite]=useState(false),[kyc,setKyc]=useState(false)
 const lock=useRef(false),producao=import.meta.env.VITE_SUPABASE_URL==='https://gspxzzwlpbubbzhxhfpi.supabase.co'
 useEffect(()=>{
  if(!producao)return
  let ativo=true
  const timer=window.setTimeout(async()=>{
   setCarregando(true)
   try{
    const r=await supabase.rpc('mp_marketplace_piloto_status')
    if(!ativo)return
    if(r.error||!r.data||typeof r.data.habilitado!=='boolean')throw new Error()
    setEstado(r.data);setAgora(Date.now())
   }catch{if(ativo)setErro('Não foi possível consultar a validação do split.')}
   finally{if(ativo)setCarregando(false)}
  },0)
  return()=>{ativo=false;window.clearTimeout(timer)}
 },[versao,producao])
 useEffect(()=>{
  const timer=window.setInterval(()=>setAgora(Date.now()),1000)
  return()=>window.clearInterval(timer)
 },[])
 useEffect(()=>{
  if(!estado?.tentativa||!['em_processamento','aguardando_pagamento','em_revisao'].includes(estado.tentativa.status))return
  const timer=window.setInterval(()=>setVersao(v=>v+1),30000)
  return()=>window.clearInterval(timer)
 },[estado?.tentativa])
 if(!producao)return null
 const segunda=estado?.segunda_disponivel===true&&estado.tentativa?.ordem===1&&!!estado.anterior
 async function criar(e:FormEvent){
  e.preventDefault()
  if(lock.current||bloqueado||!estado?.habilitado||!estado.alvo||(estado.tentativa&&!segunda)||!aceite||!kyc||(segunda&&!conferencia))return
  if(!(await confirmarAcao({ titulo: 'Gerar Pix de teste real?', mensagem: segunda?'Gerar a segunda e última tentativa de Pix REAL de R$ 5,00? Não pague mais de um Pix. A tentativa anterior permanece em conciliação.':'Gerar um único Pix REAL de R$ 5,00 para o formando indicado? O pagamento só ocorrerá se o pagador autorizar no banco.', acao: segunda?'Gerar segunda tentativa':'Gerar Pix', tom: 'aviso' })))return
  if(lock.current)return
  lock.current=true;setOcupado(true);setBloqueado(true);setErro('')
  try{
   const r=await supabase.functions.invoke('mp-marketplace-prod-piloto',{body:{acao:segunda?'criar_segunda':'criar',anterior_id:segunda?estado.anterior?.id:undefined,conferencia_anterior:segunda&&conferencia,formando_id:estado.alvo.formando_id,percentual_comissao:estado.percentual_comissao,nome,sobrenome,email,cpf,aceite,kyc_confirmado:kyc}})
   if(r.error||r.data?.sucesso!==true)throw new Error()
  }catch{setErro('Geração não confirmada. Consulte a tentativa existente; não gere outro pagamento.')}
  finally{setNome('');setSobrenome('');setEmail('');setCpf('');setAceite(false);setKyc(false);setConferencia(false);setOcupado(false);lock.current=false;setVersao(v=>v+1)}
 }
 const t=estado?.tentativa
 return <section className="cv-notif-card space-y-4" aria-labelledby="mp-piloto-titulo">
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="mp-piloto-titulo" className="text-lg font-semibold">Validação do split Mercado Pago</h2><button type="button" className="cv-notif-secondary" disabled={carregando||ocupado} onClick={()=>{setErro('');setVersao(v=>v+1)}}>Atualizar</button></div>
  <p className="text-sm">Teste exclusivo da administração. O checkout público continua desativado. As tentativas são limitadas e registradas individualmente para conciliação.</p>
  {estado?.anterior&&(segunda||t?.ordem===2)&&<div className="space-y-1 rounded-xl border p-3 text-sm"><strong>Primeira tentativa · R$ 5,00</strong><p>{estados[estado.anterior.status]??'Em revisão'} · {estado.anterior.falhas??0} buscas sem confirmação</p><p>Histórico preservado; não pague um código antigo.</p></div>}
  {erro&&<p role="alert">{erro}</p>}
  {carregando&&!estado?<p role="status">Consultando…</p>:t&&!segunda?<div className="space-y-3">
   <p><strong>{t.ordem===2?'Segunda tentativa · ':''}{estados[t.status]??'Em revisão'}</strong> · {reais(t.valor_centavos)} · Comissão nominal {reais(t.comissao_centavos)}</p>
   {t.pagamento_id&&<p className="text-sm break-all">ID no Mercado Pago: {t.pagamento_id}</p>}
   {t.qr_code&&t.expira_em&&Date.parse(t.expira_em)>agora&&<div className="space-y-2"><label className="cv-notif-fields">Pix copia e cola<textarea readOnly value={t.qr_code} rows={3}/></label><button type="button" className="cv-notif-primary" onClick={()=>{if(!t.expira_em||Date.parse(t.expira_em)<=Date.now()){setErro('O prazo do código terminou. Não repita a cobrança.');setVersao(v=>v+1);return}void navigator.clipboard.writeText(t.qr_code??'').then(()=>setCopiado(true)).catch(()=>setErro('Copie o código manualmente.'))}}>{copiado?'Copiado':'Copiar Pix'}</button><p className="text-sm">Confira beneficiário e valor no banco. Pague no máximo uma vez, utilizando a conta do pagador indicado.</p></div>}
   {t.ordem===2&&t.status==='aguardando_pagamento'&&!t.qr_code&&<p role="status">Código indisponível. Aguarde a verificação; não pague outro Pix.</p>}
   {t.motivo_conciliacao&&<p role="status">A conciliação requer verificação. Não repita a cobrança.</p>}
   {t.ultima_conciliacao_em&&<p className="text-sm">Última consulta: {new Date(t.ultima_conciliacao_em).toLocaleString('pt-BR')}</p>}
   {t.status==='pago'&&<p className="text-sm">Pagamento aprovado pelo provedor. Confirme a comissão e o crédito do formando nos extratos de ambas as contas antes de liberar o checkout.</p>}
  </div>:estado?.habilitado&&estado.alvo?<form className="cv-notif-fields space-y-3" onSubmit={criar}>
   <p><strong>Recebedor:</strong> {estado.alvo.nome} · Valor {reais(estado.valor_centavos)} · Comissão nominal {reais(estado.comissao_centavos)} ({estado.percentual_comissao}%)</p>
   <p className="text-sm">Informe os dados reais de um pagador distinto do recebedor, que concorde com o teste. O CPF e e-mail serão enviados ao Mercado Pago sem armazenamento no registro da Celevari.</p>
   {segunda&&<p className="text-sm">Segunda e última tentativa de R$ 5,00. O Mercado Pago não localizou a primeira até agora; isso não garante a inexistência de cobrança.</p>}
   <fieldset disabled={ocupado||bloqueado||carregando} className="space-y-3">
    <label>Nome do pagador<input required autoComplete="given-name" maxLength={60} value={nome} onChange={e=>setNome(e.target.value)}/></label>
    <label>Sobrenome<input required autoComplete="family-name" maxLength={60} value={sobrenome} onChange={e=>setSobrenome(e.target.value)}/></label>
    <label>E-mail<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label>CPF<input required inputMode="numeric" autoComplete="off" maxLength={14} value={cpf} onChange={e=>setCpf(e.target.value)}/></label>
    <label><input type="checkbox" checked={kyc} onChange={e=>setKyc(e.target.checked)}/> Confirmei a autorização do formando, titularidade da conta e elegibilidade cadastral do vendedor (KYC 6).</label>
    <label><input type="checkbox" checked={aceite} onChange={e=>setAceite(e.target.checked)}/> O pagador tem 18 anos ou mais e aceitou os <Link className="underline" to="/termos-de-uso?versao=1.6" target="_blank" rel="noopener noreferrer">Termos</Link> e está ciente da <Link className="underline" to="/politica-de-privacidade?versao=1.6" target="_blank" rel="noopener noreferrer">Política de Privacidade 1.6</Link>.</label>
    {segunda&&<label><input type="checkbox" checked={conferencia} onChange={e=>setConferencia(e.target.checked)}/> Conferi a conta do Mercado Pago e não localizei nem paguei a primeira cobrança. Autorizo uma segunda tentativa.</label>}
    <button type="submit" className="cv-notif-primary" disabled={!aceite||!kyc||(segunda&&!conferencia)||!nome.trim()||!sobrenome.trim()||!email.trim()||cpf.replace(/\D/g,'').length!==11||ocupado||bloqueado}>{ocupado?'Gerando…':segunda?'Gerar segundo Pix de R$ 5,00':'Gerar Pix real de R$ 5,00'}</button>
   </fieldset>
   {bloqueado&&<p role="status">Tentativa enviada. Use Atualizar para acompanhar; não repita.</p>}
  </form>:<p role="status">Piloto indisponível. Verifique se existe uma única conta conectada com Pix ativo.</p>}
 </section>
}
