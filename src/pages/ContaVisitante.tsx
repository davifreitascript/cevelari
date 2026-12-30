import SeloVerificado from '../components/SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import SocialFormando from '../components/SocialFormando'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSolicitacaoCadastro } from '../hooks/useSolicitacaoCadastro'

export default function ContaVisitante() {
  const { session, signOut, isAdmin, isFormando, adminLoading, formandoLoading } = useAuth()
  const selos=useSelosVerificados([],true)
  const navigate = useNavigate()
  const inscricao = useSolicitacaoCadastro(!isAdmin && !isFormando ? session?.user.id ?? null : null)
  const [saindo, setSaindo] = useState(false)
  const [erro, setErro] = useState('')
  async function sair() {
    setSaindo(true)
    try { await signOut(); navigate('/login', { replace: true }) }
    catch { setErro('Não foi possível sair. Tente novamente.'); setSaindo(false) }
  }
  return <main className="mx-auto max-w-xl px-6 py-16">
    <h1 className="font-serif text-3xl">Minha conta<SeloVerificado nivel={selos.proprio}/></h1>
    <section className="mt-6 space-y-4 rounded-xl border border-[#c5a46d]/30 p-6">
      <p className="text-sm opacity-70">E-mail verificado</p>
      <p className="break-all font-medium">{session?.user.email}</p>
      {adminLoading || formandoLoading ? <p role="status">Verificando acesso…</p> : isAdmin || isFormando ? (
        <Link className="block underline" to={isAdmin ? '/admin' : '/formando/painel'}>Acessar meu painel</Link>
      ) : <>
        <p>Você tem acesso à Celevari como visitante.</p>
        <SocialFormando formandoId={null}/>
        <Link className="block underline" to="/cadastro-formando">{inscricao.status === 'pendente' ? 'Acompanhar solicitação de formando' : 'Solicitação de acesso como formando'}</Link>
      </>}
      <Link className="block underline" to="/">Voltar ao site</Link>
      <button type="button" disabled={saindo} onClick={sair} className="rounded-lg border border-[#c5a46d]/50 px-4 py-2 disabled:opacity-50">{saindo ? 'Saindo…' : 'Sair da conta'}</button>
      {erro && <p role="alert">{erro}</p>}
    </section>
  </main>
}
