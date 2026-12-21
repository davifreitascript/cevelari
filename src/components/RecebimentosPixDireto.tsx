import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Wallet, RefreshCw, CircleCheck, CircleAlert, Clock3, Ban, Settings2, ChevronLeft, ChevronRight, Info, ReceiptText } from 'lucide-react'
import '../styles/recebimentos-pix.css'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

type Config = { modo:'desativado'|'teste'|'producao'; autorizado:boolean }
type Registro = {
  id:string; presente_titulo:string; nome_contribuinte:string; valor_centavos:number;
  ambiente:'teste'|'producao'; txid:string; titular:string; chave_mascarada:string;
  status:'aguardando_pagamento'|'recebido_informado'|'prazo_encerrado'|'cancelado'; criado_em:string; confirmado_em:string|null
}

const botao = 'cv-receb-pix-button'
const moeda = (centavos:number) => (Number(centavos)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const mensagens:Record<string,string> = {
  PIX_CHAVE_INDISPONIVEL:'Cadastre uma chave principal válida em Minhas chaves Pix.',
  PIX_ACEITE_OBRIGATORIO:'Confirme a autorização antes de ativar.',
  PIX_MFA_OBRIGATORIO:'Confirme sua autenticação em dois fatores.',
  PIX_REFERENCIA_DUPLICADA:'Este identificador já foi utilizado em outro recebimento.',
  PIX_DADOS_INVALIDOS:'Confirme a declaração de conferência do crédito.',
  PIX_REVISAO_CANCELADA:'Este registro foi cancelado pela administração.',
  PIX_JA_CONFIRMADO:'Este recebimento já foi registrado.',
  PIX_INDISPONIVEL:'Operação indisponível.',
}
function mensagem(erro:unknown) {
  if (erro && typeof erro==='object' && 'message' in erro && typeof erro.message==='string' &&
    Object.prototype.hasOwnProperty.call(mensagens,erro.message)) return mensagens[erro.message]
  return 'Não foi possível confirmar a operação. Atualize a lista antes de tentar novamente.'
}

export default function RecebimentosPixDireto() {
  const { session,mfaVerificado,mfaConfigurado,mfaLoading,mfaErro } = useAuth()
  if (mfaLoading || mfaErro || !mfaConfigurado || !mfaVerificado || !session) return (
    <section className="cv-receb-pix-panel">
      <h2 className="flex items-center gap-2 font-serif text-xl"><ShieldCheck size={20} className="text-[#c5a46d]"/> Recebimentos Pix</h2>
      <p className="mt-3 text-sm text-gray-400">Ative e confirme a autenticação em dois fatores para acessar seus recebimentos.</p>
      <Link to="/formando/seguranca" className={botao+' mt-4'}>Acessar segurança</Link>
    </section>
  )
  return <Painel key={session.user.id}/>
}

function Painel() {
  const [config,setConfig]=useState<Config|null>(null)
  const [lista,setLista]=useState<Registro[]>([])
  const [pagina,setPagina]=useState(0)
  const [revisao,setRevisao]=useState(0)
  const [carregando,setCarregando]=useState(true)
  const [ocupado,setOcupado]=useState(false)
  const [erro,setErro]=useState('')
  const [aviso,setAviso]=useState('')
  const [aceite,setAceite]=useState(false)
  const [alvo,setAlvo]=useState<Registro|null>(null)
  const [declaracao,setDeclaracao]=useState(false)
  const lock=useRef(false)

  useEffect(()=>{
    let atual=true
    async function carregar(){
      setCarregando(true)
      try{
        const [cfg,reg]=await Promise.all([
          supabase.rpc('pix_direto_minha_config'),
          supabase.rpc('listar_meus_pix_diretos',{p_pagina:pagina}),
        ])
        if(cfg.error || reg.error || !cfg.data || !Array.isArray(reg.data)) throw cfg.error??reg.error??new Error()
        if(atual){setConfig(cfg.data as Config);setLista(reg.data as Registro[])}
      }catch(falha){if(atual){setConfig(null);setLista([]);setErro(mensagem(falha))}}
      finally{if(atual)setCarregando(false)}
    }
    void carregar()
    return()=>{atual=false}
  },[pagina,revisao])

  async function alterar(ativar:boolean) {
    if(lock.current || carregando || !config || (ativar && !aceite)) return
    lock.current=true;setOcupado(true);setErro('');setAviso('')
    try {
      const {data,error}=await supabase.rpc('pix_direto_adesao',{p_ativar:ativar,p_aceite:aceite,p_ambiente:config.modo})
      if(error || data!==ativar) throw error??new Error()
      setAceite(false)
      setAviso(ativar?'Chave principal autorizada neste ambiente.':'Novas gerações de Pix direto desativadas.')
      setCarregando(true);setRevisao(n=>n+1)
    }catch(falha){setErro(mensagem(falha))}
    finally{lock.current=false;setOcupado(false)}
  }

  function abrir(item:Registro) {
    setAlvo(item);setDeclaracao(false);setErro('');setAviso('')
  }

  async function confirmar(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!alvo || lock.current || carregando || !declaracao)return
    lock.current=true;setOcupado(true);setErro('');setAviso('')
    try{
      const {data,error}=await supabase.rpc('confirmar_pix_direto_assistido',{
        p_id:alvo.id,p_declaracao:declaracao,
      })
      if(error || data!==true) throw error??new Error()
      setAlvo(null);setAviso(alvo.ambiente==='teste'?'Recebimento simulado.':'Recebimento informado e registrado.')
      setCarregando(true);setRevisao(n=>n+1)
    }catch(falha){setErro(mensagem(falha))}
    finally{lock.current=false;setOcupado(false)}
  }

  const bloqueado=ocupado||carregando
  return (
    <section className="cv-receb-pix-panel" aria-labelledby="cv-receb-pix-heading">
      <header className="cv-receb-pix-heading">
        <h2 id="cv-receb-pix-heading"><Wallet size={21} aria-hidden="true"/> Recebimentos Pix</h2>
        <button type="button" disabled={bloqueado} onClick={()=>{setAlvo(null);setErro('');setCarregando(true);setRevisao(n=>n+1)}} className={botao}><RefreshCw size={15} aria-hidden="true"/> Atualizar</button>
      </header>
      {erro && (!alvo || !lista.some(item=>item.id===alvo.id)) && <p role="alert" className="cv-receb-pix-alert text-red-300">{erro}</p>}
      {aviso && <p role="status" className="cv-receb-pix-alert text-emerald-300">{aviso}</p>}
      {carregando ? <p role="status" className="cv-receb-pix-empty">Carregando recebimentos...</p> : (
        <>
          {config && (
            <div className="cv-receb-pix-config">
              <div className="cv-receb-pix-config-main">
                <div className="cv-receb-pix-config-status">
                  <span className="cv-receb-pix-label">Ambiente</span>
                  <span className="cv-receb-pix-badge" data-tone={config.modo==='producao'?'green':config.modo==='teste'?'amber':'neutral'}>
                    <span className="cv-receb-pix-dot" aria-hidden="true"/>
                    {config.modo==='teste'?'Teste (simulação)':config.modo==='producao'?'Produção':'Desativado'}
                  </span>
                </div>
                <div className="cv-receb-pix-config-status">
                  <span className="cv-receb-pix-label">Chave principal</span>
                  <span className="cv-receb-pix-key" data-tone={config.autorizado?'green':'neutral'}>
                    {config.autorizado?<CircleCheck size={16} aria-hidden="true"/>:<CircleAlert size={16} aria-hidden="true"/>}
                    {config.autorizado?'Autorizada neste ambiente':'Não autorizada ou alterada'}
                  </span>
                </div>
                <div className="cv-receb-pix-actions">
                  <Link to="/formando/pix" className={botao}><Settings2 size={15} aria-hidden="true"/> Gerenciar chaves</Link>
                  {config.autorizado && <button type="button" disabled={bloqueado} onClick={()=>void alterar(false)} className={botao+' cv-receb-pix-button-quiet'}>Desativar novas gerações</button>}
                </div>
              </div>
              {!config.autorizado && config.modo!=='desativado' && (
                <div className="cv-receb-pix-authorization">
                  <label className="flex items-start gap-3 text-sm text-gray-400 leading-6">
                    <input type="checkbox" className="mt-1 accent-[#c5a46d]" checked={aceite} disabled={bloqueado}
                      onChange={e=>setAceite(e.target.checked)}/>
                    {config.modo==='teste'
                      ? 'Autorizo o teste do fluxo com uma chave fictícia, sem pagamento real.'
                      : 'Declaro que a chave principal pertence à minha conta e autorizo sua inclusão no código Pix entregue aos visitantes. Entendo que a chave e os dados do titular podem ser lidos a partir do código e que devo conferir os créditos no banco.'}
                  </label>
                  <button type="button" disabled={bloqueado||!aceite} onClick={()=>void alterar(true)} className={botao+' cv-receb-pix-button-primary'}>Autorizar chave principal</button>
                  <p className="text-xs text-gray-500">Ao alterar ou substituir a chave principal, será necessário autorizar novamente. Prefira uma chave aleatória para preservar sua privacidade.</p>
                </div>
              )}
            </div>
          )}
          <aside className="cv-receb-pix-info">
            <Info size={18} aria-hidden="true"/>
            <div>
              <strong>Conferência manual do Pix</strong>
              <p>A Celevari não se comunica com o banco neste fluxo. Confira o crédito no extrato, incluindo o valor e o TXID, antes de confirmar. O valor e o identificador são fixos desde a geração. Não contabilize o mesmo crédito duas vezes.</p>
            </div>
          </aside>
          <div className="cv-receb-pix-history">
            <h3>Histórico de recebimentos</h3>
            {lista.length===0 ? <div className="cv-receb-pix-empty"><ReceiptText size={24} aria-hidden="true"/><p>Nenhuma contribuição Pix nesta página.</p></div> : (
              <ul className="cv-receb-pix-list">
                {lista.map(item=>(
                  <li key={item.id} className="cv-receb-pix-record">
                    <div className="cv-receb-pix-record-header">
                      <div className="cv-receb-pix-record-name">
                        <span className="cv-receb-pix-record-icon"><ReceiptText size={19} aria-hidden="true"/></span>
                        <div className="min-w-0">
                          <p className="cv-receb-pix-title">{item.presente_titulo}</p>
                          <p className="cv-receb-pix-subtitle">{item.nome_contribuinte}</p>
                        </div>
                      </div>
                      <div className="cv-receb-pix-amount">
                        <p>{moeda(item.valor_centavos)}</p>
                        <span>{item.ambiente==='teste'?'Simulação':'Produção'}</span>
                      </div>
                    </div>
                    <dl className="cv-receb-pix-details">
                      <div><dt>TXID</dt><dd className="cv-receb-pix-txid">{item.txid}</dd></div>
                      <div><dt>Recebedor</dt><dd>{item.titular} · {item.chave_mascarada}</dd></div>
                      <div><dt>Gerado em</dt><dd><time dateTime={item.criado_em}>{new Date(item.criado_em).toLocaleString('pt-BR')}</time></dd></div>
                    </dl>
                    <div className="cv-receb-pix-record-footer">
                      {item.status==='cancelado' ? <span className="cv-receb-pix-badge" data-tone="neutral"><Ban size={14} aria-hidden="true"/> Registro cancelado pela administração</span> : item.status==='recebido_informado' ?
                        <span className="cv-receb-pix-badge" data-tone="green"><CircleCheck size={14} aria-hidden="true"/>{item.ambiente==='teste'?'Simulação registrada':'Recebimento informado'}</span> :
                        <>
                          <span className="cv-receb-pix-badge" data-tone="amber"><Clock3 size={14} aria-hidden="true"/>{item.status==='prazo_encerrado'?'Prazo encerrado · confirme apenas se houve crédito':'Aguardando conferência'}</span>
                          <button type="button" className={botao+' cv-receb-pix-button-primary'} disabled={bloqueado} onClick={()=>abrir(item)}>
                            {item.ambiente==='teste'?'Simular recebimento':'Conferir recebimento'}
                          </button>
                        </>}
                    </div>
                    {alvo?.id===item.id && (
                      <form onSubmit={confirmar} className="cv-receb-pix-confirm space-y-4">
                        <h3 className="font-serif text-lg">{alvo.ambiente==='teste'?'Simular recebimento':'Registrar crédito conferido no banco'}</h3>
                        <div className="cv-receb-pix-confirm-data space-y-2">
                          <p className="text-sm text-gray-400">{alvo.presente_titulo} · {alvo.nome_contribuinte}</p>
                          <p className="text-2xl font-semibold text-[#c5a46d]">{moeda(alvo.valor_centavos)}</p>
                          <p className="break-all text-xs text-gray-400">TXID: {alvo.txid}</p>
                          <p className="text-xs text-gray-400">Recebedor: {alvo.titular} · {alvo.chave_mascarada}</p>
                          <p className="text-xs text-gray-400">Valor fixado na geração do Pix, sem possibilidade de edição.</p>
                        </div>
                        {alvo.status==='prazo_encerrado' && <p className="text-sm text-gray-400">O prazo da intenção acabou, mas o código já copiado pode ter sido pago. Confira o crédito real antes de confirmar.</p>}
                        <fieldset className="space-y-4" disabled={bloqueado}>
                          <label className="flex items-start gap-3 text-sm text-gray-300 leading-6">
                            <input type="checkbox" className="mt-1 accent-[#c5a46d]" required checked={declaracao} onChange={e=>setDeclaracao(e.target.checked)}/>
                            {alvo.ambiente==='teste'?'Confirmo que esta operação é apenas uma simulação.':'Conferi o crédito efetivamente recebido na minha conta, o valor, o destinatário e o TXID. Declaro que esta transação não foi contabilizada antes.'}
                          </label>
                          {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}
                          <div className="flex flex-wrap gap-2">
                            <button type="submit" disabled={!declaracao} className={botao+' cv-receb-pix-button-primary'}>{ocupado?'Registrando...':'Confirmar recebimento'}</button>
                            <button type="button" className={botao} onClick={()=>setAlvo(null)}>Cancelar</button>
                          </div>
                        </fieldset>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <nav aria-label="Paginação dos recebimentos Pix" className="cv-receb-pix-pagination">
              <button type="button" className={botao} disabled={bloqueado||pagina===0} onClick={()=>{setAlvo(null);setCarregando(true);setPagina(n=>n-1)}}><ChevronLeft size={16} aria-hidden="true"/> Anterior</button>
              <span>Página {pagina+1}</span>
              <button type="button" className={botao} disabled={bloqueado||lista.length<30} onClick={()=>{setAlvo(null);setCarregando(true);setPagina(n=>n+1)}}>Próxima <ChevronRight size={16} aria-hidden="true"/></button>
            </nav>
          </div>
        </>
      )}
    </section>
  )
}
