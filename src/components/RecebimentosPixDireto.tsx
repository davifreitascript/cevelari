import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Wallet, RefreshCw, CircleCheck, CircleAlert, Clock3, Ban, Settings2, ChevronLeft, ChevronRight, Info, ReceiptText } from 'lucide-react'
import '../styles/recebimentos-pix.css'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { mensagemErroRecebimentosPix } from '../lib/erroRecebimentosPix'
import { mensagemAutorizacaoPix, podeAutorizarPix } from '../lib/autorizacaoPix'

type Config = { modo:'desativado'|'teste'|'producao'; autorizado:boolean }
type Registro = {
  id:string; presente_titulo:string; nome_contribuinte:string; valor_centavos:number;
  ambiente:'teste'|'producao'; txid:string; titular:string; chave_mascarada:string;
  status:'aguardando_pagamento'|'recebido_informado'|'prazo_encerrado'|'cancelado'; criado_em:string; confirmado_em:string|null
}

const botao = 'cv-receb-pix-button'
const moeda = (centavos:number) => (Number(centavos)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})

export default function RecebimentosPixDireto({ aceiteLegal = null }: { aceiteLegal?: boolean | null }) {
  const { session,mfaVerificado,mfaConfigurado,mfaLoading,mfaErro } = useAuth()
  if (mfaLoading || mfaErro || !mfaConfigurado || !mfaVerificado || !session) return (
    <section className="cv-receb-pix-panel">
      <h2 className="flex items-center gap-2 font-serif text-xl"><ShieldCheck size={20} className="text-[#c5a46d]"/> Recebimentos Pix</h2>
      <p className="mt-3 text-sm text-gray-400">Ative e confirme a autenticação em dois fatores para acessar seus recebimentos.</p>
      <Link to="/formando/seguranca" className={botao+' mt-4'}>Acessar segurança</Link>
    </section>
  )
  return <Painel key={session.user.id} aceiteLegal={aceiteLegal}/>
}

function Painel({ aceiteLegal }: { aceiteLegal: boolean | null }) {
  const [config,setConfig]=useState<Config|null>(null)
  const [lista,setLista]=useState<Registro[]>([])
  const [pagina,setPagina]=useState(0)
  const [revisao,setRevisao]=useState(0)
  const [carregando,setCarregando]=useState(true)
  const [ocupado,setOcupado]=useState(false)
  const [erro,setErro]=useState('')
  const [aviso,setAviso]=useState('')
  const [avisoTipo,setAvisoTipo]=useState<'sucesso'|'atencao'>('sucesso')
  const [aceite,setAceite]=useState(false)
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
      }catch(falha){if(atual){setConfig(null);setLista([]);setErro(mensagemErroRecebimentosPix(falha))}}
      finally{if(atual)setCarregando(false)}
    }
    void carregar()
    return()=>{atual=false}
  },[pagina,revisao])

  async function alterar(ativar:boolean) {
    if(lock.current || carregando || !config || (ativar && !podeAutorizarPix(aceiteLegal, aceite))) return
    lock.current=true;setOcupado(true);setErro('');setAviso('')
    try {
      const {data,error}=await supabase.rpc('pix_direto_adesao',{p_ativar:ativar,p_aceite:aceite,p_ambiente:config.modo})
      if(error || data!==ativar) throw error??new Error()
      setAceite(false)
      if (ativar) {
        let autorizado: boolean | null = null
        try {
          const resultado = await supabase.rpc('pix_direto_minha_config')
          if (!resultado.error && typeof resultado.data?.autorizado === 'boolean') autorizado = resultado.data.autorizado
        } catch { /* A operação foi registrada, mas seu resultado efetivo precisa ser consultado novamente. */ }
        setAvisoTipo(autorizado === true ? 'sucesso' : 'atencao')
        setAviso(mensagemAutorizacaoPix(autorizado))
      } else {
        setAvisoTipo('sucesso')
        setAviso('Novas gerações de Pix direto desativadas.')
      }
      setCarregando(true);setRevisao(n=>n+1)
    }catch(falha){setErro(mensagemErroRecebimentosPix(falha, ativar && config.modo==='producao'))}
    finally{lock.current=false;setOcupado(false)}
  }

  const bloqueado=ocupado||carregando
  return (
    <section className="cv-receb-pix-panel" aria-labelledby="cv-receb-pix-heading">
      <header className="cv-receb-pix-heading">
        <h2 id="cv-receb-pix-heading"><Wallet size={21} aria-hidden="true"/> Recebimentos Pix</h2>
        <button type="button" disabled={bloqueado} onClick={()=>{setErro('');setCarregando(true);setRevisao(n=>n+1)}} className={botao}><RefreshCw size={15} aria-hidden="true"/> Atualizar</button>
      </header>
      {erro && <p role="alert" className="cv-receb-pix-alert text-red-300">{erro}</p>}
      {aviso && <p role="status" className={'cv-receb-pix-alert '+(avisoTipo==='sucesso'?'text-emerald-300':'text-amber-300')}>{aviso}</p>}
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
                    {aceiteLegal===null?'Verificando aceite dos documentos':aceiteLegal===false?'Aceite dos documentos pendente':config.autorizado?'Autorizada neste ambiente':'Não autorizada ou alterada'}
                  </span>
                </div>
                <div className="cv-receb-pix-actions">
                  <Link to="/formando/pix" className={botao}><Settings2 size={15} aria-hidden="true"/> Gerenciar chaves</Link>
                  {config.autorizado && <button type="button" disabled={bloqueado} onClick={()=>void alterar(false)} className={botao+' cv-receb-pix-button-quiet'}>Desativar novas gerações</button>}
                </div>
              </div>
              {aceiteLegal===true && !config.autorizado && config.modo!=='desativado' && (
                <div className="cv-receb-pix-authorization">
                  <label className="flex items-start gap-3 text-sm text-gray-400 leading-6">
                    <input type="checkbox" className="mt-1 accent-[#c5a46d]" checked={aceite} disabled={bloqueado}
                      onChange={e=>setAceite(e.target.checked)}/>
                    {config.modo==='teste'
                      ? 'Autorizo o teste do fluxo com uma chave fictícia, sem pagamento real.'
                      : 'Declaro que a chave principal pertence à minha conta e autorizo sua inclusão no código Pix entregue aos visitantes. Entendo que a chave e os dados do titular podem ser lidos a partir do código e que devo conferir os créditos no banco.'}
                  </label>
                  <button type="button" disabled={bloqueado||!podeAutorizarPix(aceiteLegal, aceite)} onClick={()=>void alterar(true)} className={botao+' cv-receb-pix-button-primary'}>Autorizar chave principal</button>
                  <p className="text-xs text-gray-500">{config.modo==='producao' ? 'A chave principal deve estar cadastrada na sua conta bancária. Quem receber o código Pix poderá visualizar e compartilhar a chave, inclusive CPF, CNPJ, telefone ou e-mail. A chave aleatória oferece mais privacidade. Ao alterá-la, autorize novamente.' : 'Ao alterar ou substituir a chave principal, será necessário autorizá-la novamente.'}</p>
                </div>
              )}
            </div>
          )}
          <aside className="cv-receb-pix-info">
            <Info size={18} aria-hidden="true"/>
            <div>
              <strong>Acompanhamento de pagamentos</strong>
              <p>A administração é responsável pela análise dos comprovantes. Você pode acompanhar os registros, mas não pode confirmar ou alterar pagamentos. A Celevari não possui confirmação bancária automática.</p>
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
                          <span className="cv-receb-pix-badge" data-tone="amber"><Clock3 size={14} aria-hidden="true"/>{item.status==='prazo_encerrado'?'Prazo encerrado':'Aguardando pagamento ou análise'}</span>
                        </>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <nav aria-label="Paginação dos recebimentos Pix" className="cv-receb-pix-pagination">
              <button type="button" className={botao} disabled={bloqueado||pagina===0} onClick={()=>{setCarregando(true);setPagina(n=>n-1)}}><ChevronLeft size={16} aria-hidden="true"/> Anterior</button>
              <span>Página {pagina+1}</span>
              <button type="button" className={botao} disabled={bloqueado||lista.length<30} onClick={()=>{setCarregando(true);setPagina(n=>n+1)}}>Próxima <ChevronRight size={16} aria-hidden="true"/></button>
            </nav>
          </div>
        </>
      )}
    </section>
  )
}
