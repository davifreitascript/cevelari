import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Mail, Search, Send, RefreshCw, ShieldCheck, X, Check, Clock3 } from 'lucide-react'
import PainelSidebar from '../components/PainelSidebar'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import './AdminNotificacoes.css'

type Destinatario = { id: string; nome: string; email: string }
type Registro = { id: string; assunto: string; quantidade: number; estado: 'processando' | 'aceito' | 'rejeitado' | 'indeterminado'; criado_em: string }
type Consulta = { destinatarios: Destinatario[]; historico: Registro[]; restantes: number }
const estados = { processando: 'Em processamento', aceito: 'Aceito pelo Resend', rejeitado: 'Rejeitado', indeterminado: 'Verificar no Resend' }
const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bahia' })
const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim()

async function chamar<T>(body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke('notificar-formandos', { body })
  if (error) {
    const contexto = error.context
    if (contexto instanceof Response) {
      const json = await contexto.json().catch(() => null)
      if (typeof json?.erro === 'string') throw new Error(json.erro)
    }
    throw new Error('Falha de conexão. Consulte o histórico antes de reenviar.')
  }
  return data as T
}

function Notificacoes() {
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [assunto, setAssunto] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [falha, setFalha] = useState(false)
  const [incerto, setIncerto] = useState(false)
  const dialogo = useRef<HTMLDialogElement>(null)
  const emEnvio = useRef(false)
  const pedido = useRef<string | null>(null)
  const carga = useRef(0)

  const carregar = useCallback(async (signal?: AbortSignal) => {
    const atual = ++carga.current
    try {
      const dados = await chamar<Consulta>({ acao: 'listar' })
      if (signal?.aborted || atual !== carga.current) return
      setConsulta(dados)
      setSelecionados(anteriores => anteriores.filter(id => dados.destinatarios.some(d => d.id === id)))
    } catch (e) {
      if (signal?.aborted || atual !== carga.current) return
      setConsulta(null)
      setFalha(true)
      setFeedback(e instanceof Error ? e.message : 'Não foi possível carregar notificações.')
    } finally {
      if (!signal?.aborted && atual === carga.current) setCarregando(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => { void carregar(controller.signal) }, 0)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [carregar])

  const lista = consulta?.destinatarios ?? []
  const filtrados = lista.filter(d => normalizar(d.nome + ' ' + d.email).includes(normalizar(busca)))
  const limite = Math.min(20, consulta?.restantes ?? 0)
  const selecionadosDados = lista.filter(d => selecionados.includes(d.id))
  const podeEnviar = !!consulta && selecionados.length > 0 && selecionados.length <= limite && !!assunto.trim() && !!mensagem.trim() && !enviando && !incerto && !carregando

  function atualizar() {
    setCarregando(true)
    void carregar()
  }
  function alternar(id: string) {
    setSelecionados(s => s.includes(id) ? s.filter(x => x !== id) : s.length < limite ? [...s, id] : s)
  }
  function selecionarVisiveis() {
    setSelecionados(s => [...new Set([...s, ...filtrados.map(d => d.id)])].slice(0, limite))
  }
  function revisar() { if (podeEnviar) dialogo.current?.showModal() }
  async function enviar() {
    if (!podeEnviar || emEnvio.current) return
    emEnvio.current = true
    setEnviando(true)
    setFeedback('')
    setFalha(false)
    pedido.current ??= crypto.randomUUID()
    dialogo.current?.close()
    try {
      const { registro } = await chamar<{ registro: Registro }>({ acao: 'enviar', id: pedido.current, ids: selecionados, assunto, mensagem })
      if (registro.estado === 'aceito') {
        setFeedback(`${registro.quantidade} e-mail(s) aceito(s) pelo Resend. A entrega pode ser acompanhada no painel do provedor.`)
        setSelecionados([])
        setAssunto('')
        setMensagem('')
        pedido.current = null
      } else {
        setFalha(true)
        setIncerto(true)
        setFeedback(`Estado: ${estados[registro.estado]}. Confira o histórico e o Resend antes de iniciar outro envio.`)
      }
    } catch (e) {
      setFalha(true)
      setIncerto(true)
      setFeedback(e instanceof Error ? e.message : 'Resultado não confirmado. Consulte o histórico.')
    } finally {
      emEnvio.current = false
      setEnviando(false)
      await carregar()
    }
  }

  function novoEnvio() {
    if (!window.confirm('Você conferiu o histórico e o Resend? Um novo envio pode repetir mensagens já aceitas.')) return
    pedido.current = null
    setIncerto(false)
    setFeedback('')
  }

  return <div className="cv-notificacoes">
    <div className="cv-notif-heading">
      <div><h1>Notificações</h1><p>Envie comunicados por e-mail aos formandos cadastrados.</p></div>
      <button className="cv-notif-secondary" onClick={atualizar} disabled={carregando || enviando}><RefreshCw size={17} aria-hidden="true" /> Atualizar</button>
    </div>
    {feedback && <div role={falha ? 'alert' : 'status'} className={`cv-notif-feedback ${falha ? 'cv-notif-error' : ''}`}>{feedback}
      {incerto && <button type="button" className="cv-notif-secondary" onClick={novoEnvio} disabled={carregando || enviando}>Liberar novo envio</button>}
    </div>}
    {carregando && !consulta && <p role="status">Carregando destinatários…</p>}
    {!carregando && !consulta && <p>Não foi possível carregar os dados. Utilize Atualizar para tentar novamente.</p>}
    {consulta && <>
      <div className="cv-notif-resumo">
        <div><Mail size={20} aria-hidden="true"/><span>Formandos elegíveis<strong>{lista.length}</strong></span></div>
        <div><Check size={20} aria-hidden="true"/><span>Selecionados<strong>{selecionados.length}/{limite}</strong></span></div>
        <div><Clock3 size={20} aria-hidden="true"/><span>Disponíveis em 24 h<strong>{consulta.restantes}/50</strong></span></div>
      </div>
      <div className="cv-notif-grid">
        <section className="cv-notif-card">
          <div className="cv-notif-section-title"><h2>Destinatários</h2><span>{selecionados.length} selecionado(s)</span></div>
          <label className="cv-notif-search"><Search size={18} aria-hidden="true"/><input aria-label="Buscar formando" placeholder="Buscar por nome ou e-mail" value={busca} onChange={e => setBusca(e.target.value)} /></label>
          <div className="cv-notif-select-actions">
            <button type="button" disabled={!filtrados.length || selecionados.length >= limite || enviando || incerto || carregando} onClick={selecionarVisiveis}>Selecionar até {limite} resultados</button>
            <button type="button" disabled={!selecionados.length || enviando || incerto} onClick={() => setSelecionados([])}>Limpar</button>
          </div>
          <div className="cv-notif-list">
            {!filtrados.length ? <p>{lista.length ? 'Nenhum resultado encontrado.' : 'Nenhuma conta de formando com e-mail confirmado.'}</p> : filtrados.map(d => <label key={d.id} className="cv-notif-recipient">
              <input type="checkbox" checked={selecionados.includes(d.id)} onChange={() => alternar(d.id)} disabled={enviando || incerto || carregando || (!selecionados.includes(d.id) && selecionados.length >= limite)} />
              <span className="cv-notif-avatar" aria-hidden="true">{d.nome.trim().charAt(0).toUpperCase() || 'F'}</span>
              <span className="cv-notif-recipient-text"><strong>{d.nome}</strong><small>{d.email}</small></span>
            </label>)}
          </div>
          <p className="cv-notif-muted">Somente contas vinculadas, não arquivadas e com e-mail confirmado.</p>
        </section>
        <section className="cv-notif-card cv-notif-compose">
          <div className="cv-notif-section-title"><h2>Nova mensagem</h2><Mail size={18} aria-hidden="true"/></div>
          <div className="cv-notif-from"><span>De</span><strong>notificacoes@celevari.com.br</strong><span>Responder para</span><strong>suporte@celevari.com.br</strong></div>
          <form onSubmit={e => { e.preventDefault(); revisar() }}>
            <fieldset disabled={enviando || incerto} className="cv-notif-fields">
              <label>Assunto<input value={assunto} onChange={e => setAssunto(e.target.value)} placeholder="Ex.: Atualização importante da formatura" maxLength={120} required /><small>{assunto.length}/120</small></label>
              <label>Mensagem<textarea value={mensagem} onChange={e => setMensagem(e.target.value)} placeholder="Escreva o comunicado para os formandos…" rows={7} maxLength={3000} required /><small>{mensagem.length}/3000</small></label>
              <p className="cv-notif-muted"><ShieldCheck size={15} aria-hidden="true"/> Cada destinatário recebe um e-mail individual. Use apenas comunicados relacionados à plataforma.</p>
              <button type="submit" className="cv-notif-primary" disabled={!podeEnviar}><Send size={17} aria-hidden="true"/>{enviando ? 'Enviando…' : 'Revisar e enviar'}</button>
            </fieldset>
          </form>
        </section>
      </div>
      <section className="cv-notif-card">
        <div className="cv-notif-section-title"><h2>Histórico de envios</h2><span>Últimos 20</span></div>
        {consulta.historico.length === 0 ? <p className="cv-notif-muted">Nenhum comunicado enviado até o momento.</p> : <div className="cv-notif-history">{consulta.historico.map(reg => <div key={reg.id}><div><strong>{reg.assunto}</strong><small>{dataHora.format(new Date(reg.criado_em))} · {reg.quantidade} destinatário(s)</small></div><span className={`cv-notif-state cv-notif-${reg.estado}`}>{estados[reg.estado]}</span></div>)}</div>}
        <p className="cv-notif-muted">A aceitação do envio não comprova a entrega na caixa de entrada. Consulte o Resend para acompanhar o resultado.</p>
      </section>
    </>}
    <dialog ref={dialogo} className="cv-notif-dialog" aria-labelledby="cv-notif-confirm-title">
      <div className="cv-notif-dialog-head"><h2 id="cv-notif-confirm-title">Confirmar envio</h2><button type="button" aria-label="Fechar" onClick={() => dialogo.current?.close()}><X size={20}/></button></div>
      <p>Você enviará este comunicado individualmente para {selecionadosDados.length} formando(s).</p>
      <ul className="cv-notif-confirm-list">{selecionadosDados.map(d => <li key={d.id}>{d.nome} <small>{d.email}</small></li>)}</ul>
      <div className="cv-notif-preview"><strong>{assunto}</strong><p>{mensagem}</p></div>
      <div className="cv-notif-dialog-actions"><button type="button" className="cv-notif-secondary" onClick={() => dialogo.current?.close()}>Voltar</button><button type="button" className="cv-notif-primary" disabled={!podeEnviar} onClick={() => void enviar()}><Send size={17}/> Enviar agora</button></div>
    </dialog>
  </div>
}

export default function AdminNotificacoes() {
  const { session, signOut, mfaConfigurado, mfaVerificado } = useAuth()
  return <div className="flex min-h-screen flex-col bg-[#111] text-white md:flex-row">
    <PainelSidebar area="admin" onLogout={signOut} />
    <main className="min-w-0 flex-1 p-5 sm:p-8 lg:p-10">
      {mfaConfigurado && mfaVerificado
        ? <Notificacoes key={session?.user.id} />
        : <section className="cv-notificacoes cv-notif-card"><Bell size={24} aria-hidden="true"/><h1>Notificações</h1><p>Para enviar comunicados aos formandos, configure e verifique a autenticação em duas etapas.</p><Link className="cv-notif-primary" to={mfaConfigurado ? '/verificar-2fa' : '/configurar-2fa'}>Verificar segurança</Link></section>}
    </main>
  </div>
}
