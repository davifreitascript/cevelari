import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { contaVerificada } from '../lib/acessoSite'
import { supabase } from '../lib/supabase'
import { VERSAO_LEGAL } from '../lib/legal'
import MonogramaCelevari from './MonogramaCelevari'
import AcessoPublico from './AcessoPublico'
import '../pages/Login.css'

type Verificacao = { id: string; acesso: boolean | null; erro: boolean }

export default function SiteRoute() {
  const { session, loading, signOut } = useAuth()
  const { pathname, search, hash } = useLocation()
  const id = contaVerificada(session) ? session?.user.id ?? '' : ''
  const [verificacao, setVerificacao] = useState<Verificacao | null>(null)
  const [revisao, setRevisao] = useState(0)
  const atual = verificacao?.id === id ? verificacao : null

  useEffect(() => {
    if (!id) return
    let ativo = true
    async function verificar() {
      try {
        const { data, error } = await supabase.rpc('acesso_site_verificado')
        if (ativo) setVerificacao({ id, acesso: error ? null : data === true, erro: !!error })
      } catch {
        if (ativo) setVerificacao({ id, acesso: null, erro: true })
      }
    }
    void verificar()
    return () => { ativo = false }
  }, [id, revisao])

  if (loading) return <div role="status" className="min-h-screen grid place-items-center">Verificando acesso…</div>
  if (!session && pathname === '/') return <AcessoPublico retorno={pathname + search + hash} />
  if (!id) return <Navigate to={'/login?retorno=' + encodeURIComponent(pathname + search + hash)} replace />
  if (!atual) return <div role="status" className="min-h-screen grid place-items-center">Verificando cadastro…</div>
  if (atual.erro) return <div className="min-h-screen grid place-items-center p-6 text-center">
    <div><p role="alert">Não foi possível verificar o acesso à Celevari.</p>
      <button type="button" className="underline mt-4" onClick={() => { setVerificacao(null); setRevisao(v => v + 1) }}>Tentar novamente</button>
    </div>
  </div>
  if (atual.acesso !== true) return <AceiteVisitante key={id} id={id} email={session?.user.email ?? ''} onConcluido={() => { setVerificacao(null); setRevisao(v => v + 1) }} onSair={signOut} />
  return <Outlet />
}

function AceiteVisitante({ id, email, onConcluido, onSair }: { id: string; email: string; onConcluido: () => void; onSair: () => Promise<void> }) {
  const [aceite, setAceite] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  async function confirmar(event: FormEvent) {
    event.preventDefault()
    if (!aceite || ocupado) return
    setOcupado(true); setErro('')
    try {
      const { error } = await supabase.from('aceites_legais_visitantes').insert({ user_id: id })
      if (error && error.code !== '23505') throw error
      onConcluido()
    } catch { setErro('Não foi possível registrar o aceite. Tente novamente.'); setOcupado(false) }
  }
  async function sair() {
    if (ocupado) return
    setOcupado(true)
    try { await onSair() }
    catch { setErro('Não foi possível sair. Tente novamente.'); setOcupado(false) }
  }
  return <main className="cv-login cv-signup">
    <header className="cv-login-header"><span aria-hidden="true" />
      <span className="cv-login-brand"><span className="cv-marca"><MonogramaCelevari className="cv-login-monograma" /><span className="cv-login-wordmark">Celevari<span>.</span></span></span></span>
      <span aria-hidden="true" /></header>
    <div className="cv-login-stage"><section className="cv-login-card" aria-labelledby="aceite-heading">
      <div className="cv-login-intro"><h1 id="aceite-heading">Conclua seu cadastro</h1><p>Seu e-mail foi verificado. Falta apenas confirmar a leitura dos documentos.</p></div>
      <div className="cv-login-content"><form onSubmit={confirmar} className="cv-login-form">
        <p className="cv-signup-hint break-all">{email}</p>
        <label className="cv-signup-consent"><input type="checkbox" required checked={aceite} disabled={ocupado} onChange={e => setAceite(e.target.checked)} className="mt-1 accent-[#a1844f]" />
          <span>Li e aceito os <Link to="/termos-de-uso" target="_blank" rel="noopener noreferrer" className="cv-login-link underline">Termos de Uso</Link> e declaro ciência da <Link to="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="cv-login-link underline">Política de Privacidade</Link> (versão {VERSAO_LEGAL}).</span>
        </label>
        {erro && <p role="alert" className="cv-login-error">{erro}</p>}
        <button type="submit" disabled={!aceite || ocupado} className="cv-login-submit">{ocupado ? 'Aguarde…' : 'Acessar a Celevari'}</button>
        <button type="button" disabled={ocupado} onClick={sair} className="cv-login-link underline">Sair da conta</button>
      </form></div>
    </section></div>
  </main>
}
