import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Wallet, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

type Config = { modo:'desativado'|'teste'|'producao'; autorizado:boolean }
type Registro = {
  id:string; presente_titulo:string; nome_contribuinte:string; valor_centavos:number;
  ambiente:'teste'|'producao'; txid:string; titular:string; chave_mascarada:string;
  status:'aguardando_pagamento'|'recebido_informado'; criado_em:string; confirmado_em:string|null
}

const botao = 'inline-flex items-center justify-center gap-2 rounded-md border border-[#c5a46d]/40 px-4 py-2.5 text-sm text-[#d7ba85] hover:bg-[#c5a46d]/10 disabled:opacity-40'
const campo = 'mt-1 w-full rounded-md border border-white/15 bg-[#222] px-3 py-2.5 text-sm text-white focus:border-[#c5a46d] outline-none'
const moeda = (centavos:number) => (Number(centavos)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const mensagens:Record<string,string> = {
  PIX_CHAVE_INDISPONIVEL:'Cadastre uma chave principal válida em Minhas chaves Pix.',
  PIX_ACEITE_OBRIGATORIO:'Confirme a autorização antes de ativar.',
  PIX_MFA_OBRIGATORIO:'Confirme sua autenticação em dois fatores.',
  PIX_REFERENCIA_DUPLICADA:'Este identificador já foi utilizado em outro recebimento.',
  PIX_DADOS_INVALIDOS:'Confira o valor, o identificador e a declaração.',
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
    <section className="rounded-lg border border-[#c5a46d]/25 bg-[#181818] p-5">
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
  const [txid,setTxid]=useState('')
  const [valor,setValor]=useState('')
  const [referencia,setReferencia]=useState('')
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
    setAlvo(item);setTxid('');setValor('');setReferencia('');setDeclaracao(false);setErro('');setAviso('')
  }

  async function confirmar(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!alvo || lock.current || carregando || !declaracao)return
    const partes=/^(\d+)[,.]?(\d{0,2})$/.exec(valor.trim())
    const centavos=partes?Number(partes[1])*100+Number(partes[2].padEnd(2,'0')):NaN
    if(!Number.isSafeInteger(centavos)||centavos!==Number(alvo.valor_centavos)||txid.trim()!==alvo.txid||
      (alvo.ambiente==='teste'?!/^TESTE-[A-Za-z0-9]{8,40}$/.test(referencia.trim()):!/^E[A-Za-z0-9]{31}$/.test(referencia.trim()))){
      setErro('O valor e o identificador devem coincidir com o registro. Confira também a referência.');return
    }
    lock.current=true;setOcupado(true);setErro('');setAviso('')
    try{
      const {data,error}=await supabase.rpc('confirmar_recebimento_pix_direto',{
        p_id:alvo.id,p_txid:txid.trim(),p_valor_centavos:centavos,p_referencia:referencia.trim(),p_declaracao:declaracao,
      })
      if(error || data!==true) throw error??new Error()
      setAlvo(null);setReferencia('');setAviso(alvo.ambiente==='teste'?'Recebimento simulado.':'Recebimento informado e registrado.')
      setCarregando(true);setRevisao(n=>n+1)
    }catch(falha){setErro(mensagem(falha))}
    finally{lock.current=false;setOcupado(false)}
  }

  const bloqueado=ocupado||carregando
  return (
    <section className="rounded-lg border border-[#c5a46d]/25 bg-[#181818] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-serif text-xl"><Wallet size={21} className="text-[#c5a46d]" aria-hidden="true"/> Recebimentos Pix</h2>
        <button type="button" disabled={bloqueado} onClick={()=>{setAlvo(null);setErro('');setCarregando(true);setRevisao(n=>n+1)}} className={botao}><RefreshCw size={14} aria-hidden="true"/> Atualizar</button>
      </div>
      {erro && !alvo && <p role="alert" className="rounded-md border border-red-500/30 p-3 text-sm text-red-300">{erro}</p>}
      {aviso && <p role="status" className="text-sm text-emerald-300">{aviso}</p>}
      {carregando ? <p role="status" className="text-sm text-gray-400">Carregando recebimentos...</p> : (
        <>
          {config && (
            <div className="rounded-lg border border-white/10 p-4 space-y-3">
              <p className="text-sm text-gray-300">Ambiente: <span className="text-[#c5a46d]">{config.modo==='teste'?'Teste (simulação)':config.modo==='producao'?'Produção':'Desativado'}</span></p>
              <p className="text-sm text-gray-300">Chave principal: {config.autorizado?'autorizada neste ambiente':'não autorizada ou alterada'}</p>
              <Link to="/formando/pix" className="text-sm text-[#c5a46d] underline">Gerenciar chaves Pix</Link>
              {config.autorizado ? (
                <button type="button" disabled={bloqueado} onClick={()=>void alterar(false)} className={botao+' block'}>Desativar novas gerações</button>
              ): config.modo!=='desativado' ? (
                <>
                  <label className="flex items-start gap-3 text-sm text-gray-400 leading-6">
                    <input type="checkbox" className="mt-1 accent-[#c5a46d]" checked={aceite} disabled={bloqueado}
                      onChange={e=>setAceite(e.target.checked)}/>
                    {config.modo==='teste'
                      ? 'Autorizo o teste do fluxo com uma chave fictícia, sem pagamento real.'
                      : 'Declaro que a chave principal pertence à minha conta e autorizo sua inclusão no código Pix entregue aos visitantes. Entendo que a chave e os dados do titular podem ser lidos a partir do código e que devo conferir os créditos no banco.'}
                  </label>
                  <button type="button" disabled={bloqueado||!aceite} onClick={()=>void alterar(true)} className={botao}>Autorizar chave principal</button>
                  <p className="text-xs text-gray-500">Ao alterar ou substituir a chave principal, será necessário autorizar novamente. Prefira uma chave aleatória para preservar sua privacidade.</p>
                </>
              ):null}
            </div>
          )}
          <p className="text-xs leading-5 text-gray-400">A Celevari não se comunica com o banco neste fluxo. Só registre um recebimento real após conferir o crédito e o identificador no extrato. Não use comprovantes de terceiros como única prova.</p>
          {lista.length===0 ? <p className="text-sm text-gray-400">Nenhuma contribuição Pix nesta página.</p> : (
            <ul className="space-y-3">
              {lista.map(item=>(
                <li key={item.id} className="rounded-md border border-white/10 p-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{item.presente_titulo}</p>
                      <p className="text-sm text-gray-400 break-words">{item.nome_contribuinte}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-[#c5a46d]">{moeda(item.valor_centavos)}</p>
                      <p className="text-xs text-gray-400">{item.ambiente==='teste'?'Simulação':'Produção'}</p>
                    </div>
                  </div>
                  <p className="mt-3 break-all text-xs text-gray-400">Identificador: {item.txid}</p>
                  <p className="mt-1 text-xs text-gray-400">{item.titular} · {item.chave_mascarada}</p>
                  <p className="mt-1 text-xs text-gray-400">{new Date(item.criado_em).toLocaleString('pt-BR')}</p>
                  {item.status==='recebido_informado' ?
                    <p className="mt-3 text-sm text-emerald-300">{item.ambiente==='teste'?'Simulação registrada':'Recebimento informado'}</p> :
                    <button type="button" className={botao+' mt-3'} disabled={bloqueado} onClick={()=>abrir(item)}>
                      {item.ambiente==='teste'?'Simular recebimento':'Registrar recebimento'}
                    </button>}
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between">
            <button type="button" className={botao} disabled={bloqueado||pagina===0} onClick={()=>{setAlvo(null);setCarregando(true);setPagina(n=>n-1)}}>Anterior</button>
            <span className="text-xs text-gray-400">Página {pagina+1}</span>
            <button type="button" className={botao} disabled={bloqueado||lista.length<30} onClick={()=>{setAlvo(null);setCarregando(true);setPagina(n=>n+1)}}>Próxima</button>
          </div>
        </>
      )}
      {alvo && (
        <form onSubmit={confirmar} className="rounded-lg border border-[#c5a46d]/40 p-4 space-y-4">
          <h3 className="font-serif text-lg">{alvo.ambiente==='teste'?'Simular recebimento':'Registrar crédito conferido no banco'}</h3>
          <p className="text-sm text-gray-400">{alvo.presente_titulo} · {moeda(alvo.valor_centavos)}</p>
          <fieldset className="space-y-4" disabled={bloqueado}>
            <label className="block text-sm text-gray-300">Identificador da transação (txid)
              <input className={campo} required maxLength={25} value={txid} onChange={e=>setTxid(e.target.value)}/>
            </label>
            <label className="block text-sm text-gray-300">Valor recebido (R$)
              <input className={campo} required inputMode="decimal" placeholder="0,00" value={valor} onChange={e=>setValor(e.target.value)}/>
            </label>
            <label className="block text-sm text-gray-300">{alvo.ambiente==='teste'?'Referência fictícia (ex.: TESTE-12345678)':'ID fim a fim (EndToEndId) do crédito no banco'}
              <input className={campo} required autoComplete="off" maxLength={46} value={referencia} onChange={e=>setReferencia(e.target.value)}/>
            </label>
            <label className="flex items-start gap-3 text-sm text-gray-300 leading-6">
              <input type="checkbox" className="mt-1 accent-[#c5a46d]" required checked={declaracao} onChange={e=>setDeclaracao(e.target.checked)}/>
              {alvo.ambiente==='teste'?'Confirmo que esta operação é apenas uma simulação.':'Conferi o crédito efetivamente recebido na minha conta, o valor, o destinatário e a referência. Declaro que esta transação não foi contabilizada antes.'}
            </label>
            {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={botao}>{ocupado?'Registrando...':'Confirmar'}</button>
              <button type="button" className={botao} onClick={()=>setAlvo(null)}>Cancelar</button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  )
}
