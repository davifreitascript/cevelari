import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Cookie, X } from 'lucide-react'
import { CHAVE_PRIVACIDADE, EVENTO_ABRIR_PRIVACIDADE, lerPreferenciasPrivacidade, salvarPreferenciasPrivacidade, removerPersonalizacao } from '../lib/privacidadePreferencias'
import '../styles/privacidade-preferencias.css'

export default function PreferenciasPrivacidade() {
  const [escolha, setEscolha] = useState(() => lerPreferenciasPrivacidade())
  const [personalizacao, setPersonalizacao] = useState(false)
  const [falha, setFalha] = useState(false)
  const [aberto, setAberto] = useState(false)
  const dialogo = useRef<HTMLDialogElement>(null)
  const banner = useRef<HTMLElement>(null)
  const origem = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (lerPreferenciasPrivacidade()?.personalizacao !== true) removerPersonalizacao()
    const abrir = () => {
      if (dialogo.current?.open) return
      origem.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setPersonalizacao(lerPreferenciasPrivacidade()?.personalizacao === true)
      setFalha(false)
      setAberto(true)
      dialogo.current?.showModal()
    }
    const sincronizar = (e: StorageEvent) => {
      if (e.key !== CHAVE_PRIVACIDADE && e.key !== null) return
      const atual = lerPreferenciasPrivacidade()
      setEscolha(atual)
      setPersonalizacao(atual?.personalizacao === true)
      if (atual?.personalizacao !== true) removerPersonalizacao()
    }
    window.addEventListener(EVENTO_ABRIR_PRIVACIDADE, abrir)
    window.addEventListener('storage', sincronizar)
    return () => {
      window.removeEventListener(EVENTO_ABRIR_PRIVACIDADE, abrir)
      window.removeEventListener('storage', sincronizar)
    }
  }, [])

  useEffect(() => {
    const elemento = banner.current
    if (!elemento) return
    const medir = () => document.documentElement.style.setProperty('--cv-privacidade-banner-height', elemento.getBoundingClientRect().height+'px')
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => {
      observador.disconnect()
      document.documentElement.style.removeProperty('--cv-privacidade-banner-height')
    }
  }, [escolha, aberto])

  function fechar() {
    dialogo.current?.close()
  }
  function aoFechar() {
    setAberto(false)
    if (origem.current?.isConnected) origem.current.focus()
    origem.current = null
  }
  function salvar(permitir: boolean) {
    const { preferencia, persistido } = salvarPreferenciasPrivacidade(permitir)
    if (!persistido) {
      setFalha(true)
      setPersonalizacao(false)
      return
    }
    setEscolha(preferencia)
    setFalha(false)
    fechar()
  }
  function continuarSemArmazenar() {
    const { preferencia } = salvarPreferenciasPrivacidade(false)
    setEscolha(preferencia)
    setFalha(false)
    fechar()
  }

  return createPortal(<>
    {!escolha && !aberto && <section ref={banner} className="cv-privacidade-banner" aria-label="Preferências de cookies">
      <div className="cv-privacidade-heading"><span className="cv-privacidade-icon"><Cookie size={23} aria-hidden="true"/></span><h2>Sua privacidade importa</h2></div>
      <p>Usamos cookies e armazenamento local para manter a Celevari funcionando e proteger sua conta. Você pode escolher se deseja salvar preferências de aparência neste navegador.</p>
      {falha && <p role="alert" className="cv-privacidade-aviso">Não foi possível salvar sua escolha neste navegador. Você pode continuar utilizando apenas o armazenamento essencial nesta visita.</p>}
      <div className="cv-privacidade-acoes">
        <button type="button" onClick={()=>salvar(false)}>Somente essenciais</button>
        <button type="button" onClick={()=>salvar(true)}>Aceitar todos</button>
      </div>
      <button type="button" className="cv-privacidade-gerenciar" onClick={()=>window.dispatchEvent(new Event(EVENTO_ABRIR_PRIVACIDADE))}>Gerenciar preferências</button>
      {falha && <button type="button" className="cv-privacidade-gerenciar" onClick={continuarSemArmazenar}>Continuar nesta visita</button>}
      <Link to="/politica-de-privacidade" className="cv-privacidade-link">Política de Privacidade</Link>
    </section>}
    <dialog ref={dialogo} className="cv-privacidade-dialog" aria-labelledby="cv-privacidade-titulo" onClose={aoFechar}>
      <header className="cv-privacidade-heading"><span className="cv-privacidade-icon"><Cookie size={24} aria-hidden="true"/></span><h2 id="cv-privacidade-titulo">Preferências de cookies</h2><button type="button" className="cv-privacidade-fechar" aria-label="Fechar preferências" onClick={fechar}><X size={21}/></button></header>
      <div className="cv-privacidade-conteudo">
        <p>Escolha o que pode ser salvo no seu navegador. Você poderá alterar sua decisão a qualquer momento.</p>
        <section className="cv-privacidade-categoria">
          <div><h3>Essenciais</h3><p>Autenticação, segurança, recuperação de operações, notificações lidas e registro da sua escolha.</p></div><span className="cv-privacidade-status">Sempre ativos</span>
        </section>
        <label className="cv-privacidade-categoria">
          <span><strong>Personalização</strong><span className="cv-privacidade-descricao">Lembrar tema e aparência do menu entre visitas. Sem permissão, os ajustes funcionam durante a navegação, mas não são persistidos.</span></span>
          <input type="checkbox" checked={personalizacao} onChange={e=>setPersonalizacao(e.target.checked)} aria-label="Permitir armazenamento de personalização"/>
        </label>
        <section className="cv-privacidade-categoria">
          <div><h3>Análise de utilização</h3><p>A Celevari não utiliza rastreadores opcionais de análise de navegação nesta versão.</p></div><span className="cv-privacidade-status">Não utilizada</span>
        </section>
        <p className="cv-privacidade-nota">Sua escolha fica neste dispositivo por até 180 dias. A recusa não impede o uso da conta, dos presentes ou da IA.</p>
        {falha && <p role="alert" className="cv-privacidade-aviso">O armazenamento está indisponível. As preferências opcionais permanecerão desativadas.</p>}
        <Link to="/politica-de-privacidade" className="cv-privacidade-link" onClick={fechar}>Política de Privacidade</Link>
      </div>
      <footer className="cv-privacidade-rodape">
        <div className="cv-privacidade-acoes"><button type="button" onClick={()=>salvar(false)}>Somente essenciais</button><button type="button" onClick={()=>salvar(true)}>Aceitar todos</button></div>
        <button type="button" className="cv-privacidade-salvar" onClick={()=>salvar(personalizacao)}>Salvar preferências</button>
        {falha && <button type="button" className="cv-privacidade-gerenciar" onClick={continuarSemArmazenar}>Continuar nesta visita</button>}
      </footer>
    </dialog>
  </>,document.body)
}
