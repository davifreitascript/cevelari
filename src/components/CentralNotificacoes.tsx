import { useEffect, useId, useRef, useState } from 'react'
import { Bell, BellOff, CheckCheck, ChevronRight, Clock3, Gift, RefreshCw, Sparkles, UserRound, UserPlus, Wrench, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useCentralNotificacoes } from '../context/CentralNotificacoesContext'
import { useAuth } from '../context/AuthContext'
import type { TipoNotificacao } from '../lib/centralNotificacoes'
import '../styles/central-notificacoes.css'

const icones = { novidade: Sparkles, manutencao: Wrench, conta: UserRound, pix: Gift, admin: Clock3, social: UserPlus }
const categorias: Record<TipoNotificacao, string> = { novidade: 'Novidades', manutencao: 'Manutenção', conta: 'Conta', pix: 'Pix', admin: 'Administração', social: 'Seguidores' }
const formato = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Bahia' })
function dataLegivel(data?: string) {
  if (!data) return ''
  const valor = new Date(data.length === 10 ? data + 'T12:00:00-03:00' : data)
  return Number.isFinite(valor.getTime()) ? formato.format(valor) : ''
}

export default function CentralNotificacoes({ sidebar = false, compacto = false }: { sidebar?: boolean; compacto?: boolean }) {
  const { lista, lidas, marcar, atualizar, carregando, falha } = useCentralNotificacoes()
  const { session } = useAuth()
  const { key } = useLocation()
  const [aberto, setAberto] = useState(false)
  const [somenteNovas, setSomenteNovas] = useState(false)
  const dialogo = useRef<HTMLDialogElement>(null)
  const gatilho = useRef<HTMLButtonElement>(null)
  const id = useId()
  const novas = lista.filter(n => !lidas.includes(n.id))
  const visiveis = somenteNovas ? novas : lista

  function fechar() { dialogo.current?.close() }
  function abrir() {
    const elemento = dialogo.current
    const botao = gatilho.current
    if (!elemento || !botao || elemento.open) return
    const caixa = botao.getBoundingClientRect()
    const largura = Math.min(392, window.innerWidth - 24)
    const espacoAbaixo = window.innerHeight - caixa.bottom - 20
    const espacoAcima = caixa.top - 20
    const acima = sidebar && espacoAcima > espacoAbaixo
    const centralizado = Math.max(espacoAcima, espacoAbaixo) < 250
    const esquerda = sidebar && compacto ? caixa.right + 12 : caixa.right - largura
    elemento.style.setProperty('--central-x', Math.max(12, Math.min(esquerda, window.innerWidth - largura - 12)) + 'px')
    elemento.style.setProperty('--central-y', Math.max(12, acima ? caixa.top - 8 : caixa.bottom + 8) + 'px')
    elemento.style.setProperty('--central-disponivel', Math.max(120, acima ? caixa.top - 20 : window.innerHeight - caixa.bottom - 20) + 'px')
    elemento.dataset.acima = String(acima)
    elemento.dataset.centralizado = String(centralizado)
    setSomenteNovas(false)
    elemento.showModal()
    setAberto(true)
    atualizar()
  }

  useEffect(() => {
    const elemento = dialogo.current
    const redimensionar = () => elemento?.close()
    window.addEventListener('resize', redimensionar)
    return () => {
      window.removeEventListener('resize', redimensionar)
      elemento?.close()
    }
  }, [key, session?.user.id])

  return <>
    <button ref={gatilho} type="button" className={sidebar ? 'cv-central-trigger cv-sidebar-item' : 'cv-central-trigger cv-central-icon'}
      aria-label={novas.length ? `Notificações, ${novas.length} não lidas` : 'Notificações'} data-tooltip="Notificações"
      aria-haspopup="dialog" aria-controls={id} aria-expanded={aberto} onClick={abrir}>
      <span className="cv-central-bell"><Bell size={19} strokeWidth={1.8} aria-hidden="true" />
        {novas.length > 0 && <i className="cv-central-dot" aria-hidden="true">{sidebar && !compacto ? '' : novas.length > 9 ? '9+' : novas.length}</i>}
      </span>
      {sidebar && !compacto && <span>Notificações</span>}
    </button>
    <dialog ref={dialogo} id={id} className="cv-central-dialog" aria-labelledby={id + '-titulo'}
      onClose={() => { setAberto(false) }} onClick={e => { if (e.target === e.currentTarget) fechar() }}>
      <div className="cv-central-content">
        <div className="cv-central-heading">
          <div><h2 id={id + '-titulo'}>Notificações</h2>
            <p>{novas.length ? `${novas.length} não lida(s)` : 'Você está em dia'}</p></div>
          <button type="button" aria-label="Fechar notificações" data-tooltip="Fechar" onClick={fechar} className="cv-central-icon"><X size={19} /></button>
        </div>
        <div className="cv-central-toolbar">
          <div className="cv-central-filtros" aria-label="Filtrar notificações">
            <button type="button" aria-pressed={!somenteNovas} onClick={() => setSomenteNovas(false)}>Todas</button>
            <button type="button" aria-pressed={somenteNovas} onClick={() => setSomenteNovas(true)}>Não lidas</button>
          </div>
          <button type="button" className="cv-central-icon" aria-label="Marcar todas como lidas" data-tooltip="Marcar todas como lidas"
            disabled={!novas.length} onClick={() => marcar(novas.map(n => n.id))}><CheckCheck size={19} aria-hidden="true" /></button>
        </div>
        <div className="cv-central-lista" aria-busy={carregando}>
          {falha && <div className="cv-central-falha" role="status">Alguns avisos estão indisponíveis.
            <button type="button" className="cv-central-icon" onClick={atualizar} aria-label="Tentar atualizar" data-tooltip="Atualizar"><RefreshCw size={16} /></button></div>}
          {carregando && <p className="cv-central-status" role="status">Atualizando avisos…</p>}
          {visiveis.length ? <ul>
            {visiveis.map(n => {
              const Icone = icones[n.tipo]
              const nova = !lidas.includes(n.id)
              const conteudo = <><span className="cv-central-item-icone"><Icone size={18} strokeWidth={1.8} aria-hidden="true" /></span>
                <span className="cv-central-item-texto">
                  <span className="cv-central-meta">{categorias[n.tipo]}{n.data && ` · ${dataLegivel(n.data)}`}</span>
                  <strong>{n.titulo}</strong><span>{n.descricao}</span>
                </span>
                {n.destino ? <ChevronRight className="cv-central-chevron" size={16} aria-hidden="true" /> : nova && <span className="cv-central-unread" aria-hidden="true" />}</>
              return <li key={n.id} data-nova={nova}>
                {n.destino ? <Link className="cv-central-item" to={n.destino} onClick={() => { marcar([n.id]); fechar() }} aria-label={nova ? `Não lida: ${n.titulo}` : undefined}>{conteudo}</Link>
                  : <button type="button" className="cv-central-item" onClick={() => marcar([n.id])} aria-label={nova ? `Marcar como lida: ${n.titulo}` : n.titulo}>{conteudo}</button>}
              </li>
            })}
          </ul> : !carregando && <div className="cv-central-vazio"><BellOff size={24} aria-hidden="true" /><strong>Nenhuma notificação {somenteNovas ? 'não lida' : ''}</strong></div>}
        </div>
        <Link className="cv-central-footer" to="/changelog" onClick={fechar}>Ver histórico de atualizações <ChevronRight size={15} aria-hidden="true" /></Link>
      </div>
    </dialog>
  </>
}
