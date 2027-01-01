import ExcluirConta from '../components/ExcluirConta'
import SeloVerificado from '../components/SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import SocialFormando from '../components/SocialFormando'
import { useEffect,useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {supabase} from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSolicitacaoCadastro } from '../hooks/useSolicitacaoCadastro'

export default function ContaVisitante() {
  const { session, signOut, isAdmin, isModerador, moderadorLoading, isFormando, adminLoading, formandoLoading } = useAuth()
  const selos=useSelosVerificados([],true)
  const navigate = useNavigate()
  const inscricao = useSolicitacaoCadastro(!isAdmin && !isModerador && !isFormando && !adminLoading && !moderadorLoading && !formandoLoading ? session?.user.id ?? null : null)
  const [avisos,setAvisos]=useState<{id:string;motivo:string;criado_em:string}[]>([])
  useEffect(()=>{let ativo=true;void (async()=>{try{const {data,error}=await supabase.rpc('minhas_advertencias');if(ativo&&!error)setAvisos(data??[])}catch{/* indisponível */}})();return()=>{ativo=false}},[session?.user.id])
  const [saindo, setSaindo] = useState(false)
  const [erro, setErro] = useState('')
  async function sair() {
    setSaindo(true)
    try { await signOut(); navigate('/login', { replace: true }) }
    catch { setErro('Não foi possível sair. Tente novamente.'); setSaindo(false) }
  }
  return <main className="mx-auto max-w-xl px-6 py-16 text-white">
    <h1 className="font-serif text-3xl">Minha conta<SeloVerificado nivel={selos.proprio}/></h1>
    <section className="mt-6 space-y-4 rounded-xl border border-[#c5a46d]/30 p-6">
      <p className="text-sm text-gray-400">E-mail verificado</p>
      <p className="break-all font-medium">{session?.user.email}</p>
      {adminLoading || moderadorLoading || formandoLoading ? <p role="status">Verificando acesso…</p> : isAdmin || isModerador || isFormando ? (
        <>
          <Link className="block underline" to={isAdmin ? '/admin' : isModerador ? '/moderador' : '/formando/painel'}>Acessar meu painel</Link>
          <Link className="block underline" to={isAdmin ? '/admin/seguranca' : isModerador ? '/moderador/seguranca' : '/formando/seguranca'}>Segurança da conta</Link>
        </>
      ) : <>
        <p>Você tem acesso à Celevari como visitante.</p>
        <SocialFormando formandoId={null}/>
        <Link className="block underline" to="/cadastro-formando">{inscricao.status === 'pendente' ? 'Acompanhar solicitação de formando' : 'Solicitação de acesso como formando'}</Link>
      </>}
      {avisos.length>0&&<section className="border border-red-500/40 rounded-lg p-3"><h2 className="font-semibold">Advertências</h2>{avisos.map(a=><p key={a.id} className="text-sm">{a.motivo} · {new Date(a.criado_em).toLocaleDateString('pt-BR')}</p>)}</section>}
      <Link className="block underline" to="/">Voltar ao site</Link>
      <button type="button" disabled={saindo} onClick={sair} className="rounded-lg border border-[#c5a46d]/50 px-4 py-2 disabled:opacity-50">{saindo ? 'Saindo…' : 'Sair da conta'}</button>
      {erro && <p role="alert">{erro}</p>}
    </section>
    <div className="mt-5"><ExcluirConta/></div>
  </main>
}
