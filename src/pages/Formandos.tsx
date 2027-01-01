import { useAvatarConta } from '../context/AvatarContaContext'
import SeloVerificado from '../components/SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, GraduationCap, SearchX, Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import ImagemProtegida from '../components/ImagemProtegida'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import { avatarOficial, type FormandoBase } from '../lib/perfilFormando'
import { filtrarFormandos, recortarPagina } from '../lib/diretorioFormandos'
import '../styles/diretorio-formandos.css'

type ResumoPerfil = { formando_id: string; avatar_path: string | null; bio: string | null }
const LOTE_DIRETORIO = 200

export default function Formandos() {
  const conta=useAvatarConta()
  const [formandos, setFormandos] = useState<FormandoBase[]>([])
  const [detalhes, setDetalhes] = useState<{ chave: string; itens: Record<string,ResumoPerfil>; falha: boolean } | null>(null)
  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [loading, setLoading] = useState(true)
  const [erro,setErro] = useState('')
  const listaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let ativo = true
    async function carregar() {
      try {
        // Busca o diretório inteiro em lotes, sem depender do limite padrão da API.
        const todos: FormandoBase[] = []
        for (let inicio=0; ativo; inicio+=LOTE_DIRETORIO) {
          const { data, error } = await supabase.rpc('listar_formandos_diretorio')
            .order('nome', { ascending:true }).order('id', { ascending:true })
            .range(inicio, inicio+LOTE_DIRETORIO-1)
          if (error) throw error
          if (!ativo) return
          const lote: FormandoBase[] = data ?? []
          todos.push(...lote)
          if (lote.length < LOTE_DIRETORIO) break
        }
        if (ativo) setFormandos(todos)
      } catch { if (ativo) setErro('Não foi possível carregar os formandos. Tente novamente.') }
      finally { if (ativo) setLoading(false) }
    }
    void carregar()
    return () => { ativo = false }
  }, [])

  const filtrados = useMemo(() => filtrarFormandos(formandos,busca), [formandos,busca])
  const { itens: visiveis, atual, totalPaginas, inicio, fim } = useMemo(() => recortarPagina(filtrados,pagina),[filtrados,pagina])
  const ids = useMemo(() => visiveis.map(f=>f.id),[visiveis])
  const selos=useSelosVerificados(ids)
  const chave = ids.join(',')
  useEffect(() => {
    if (!ids.length) return
    let ativo = true
    async function carregarResumos() {
      try {
        const { data, error } = await supabase.from('perfis_formandos').select('formando_id,avatar_path,bio').in('formando_id',ids)
        if (ativo) setDetalhes({chave,itens:Object.fromEntries((data??[]).map(p=>[p.formando_id,p])),falha:Boolean(error)})
      } catch { if (ativo) setDetalhes({chave,itens:{},falha:true}) }
    }
    void carregarResumos()
    return () => { ativo=false }
  },[ids,chave])

  const resumos = detalhes?.chave===chave ? detalhes : null
  function mudarBusca(valor:string) { setBusca(valor); setPagina(1) }
  function mudarPagina(n:number) {
    setPagina(n)
    listaRef.current?.scrollIntoView({block:'start',behavior:'auto'})
  }

  return <main className="cv-diretorio min-h-screen">
    <section className="cv-diretorio-conteudo">
      <header className="cv-diretorio-header">
        <div><h1>Nossos formandos</h1><p aria-live="polite">{loading ? 'Carregando turma…' : erro ? 'Lista indisponível' : filtrados.length === 1 ? '1 formando encontrado' : filtrados.length + ' formandos encontrados'}</p><Link to="/equipe" className="cv-diretorio-equipe">Equipe Celevari</Link></div>
        <div className="cv-diretorio-pesquisa"><Search size={19} aria-hidden="true"/><input aria-label="Buscar por nome, usuário ou curso" type="search" value={busca} onChange={e=>mudarBusca(e.target.value)} placeholder="Buscar nome, @usuário ou curso"/></div>
      </header>
      <div ref={listaRef} className="cv-diretorio-resultados">
        {loading || (!erro && visiveis.length>0 && !resumos) ? <div role="status" aria-label="Carregando formandos" className="cv-diretorio-lista">{Array.from({length:loading?6:visiveis.length},(_,i)=><Skeleton key={i} className="h-[82px] w-full"/>)}</div> : erro ? <p role="alert" className="py-12 text-center text-red-800">{erro}</p> : filtrados.length===0 ? (
          formandos.length===0 ? <EmptyState icon={GraduationCap} titulo="Nossa turma está chegando" descricao="Em breve, você poderá conhecer os formandos desta história."/> : <EmptyState icon={SearchX} titulo="Nenhum formando encontrado" descricao="Experimente buscar por outro nome ou curso." acao={{texto:'Limpar pesquisa',onClick:()=>mudarBusca('')}}/>
        ) : <>
          {resumos?.falha && <p role="status" className="cv-diretorio-aviso">As personalizações estão temporariamente indisponíveis.</p>}
          <ul className="cv-diretorio-lista" aria-label="Formandos">
            {visiveis.map(f=>{
              const perfil=resumos?.itens[f.id]
              const avatar=conta.perfilId===f.id?conta.foto:resumos?.falha?null:avatarOficial(perfil?.avatar_path,f.id,f.foto_url)
              const bio=perfil?.bio??f.mensagem
              return <li className="cv-diretorio-item" key={f.id}>
                <div className="cv-diretorio-avatar">{avatar?<ImagemProtegida tamanho={192} src={avatar} alt="" loading="lazy" decoding="async"/>:<span aria-hidden="true">{f.nome.trim().charAt(0).toUpperCase()}</span>}</div>
                <div className="cv-diretorio-identidade">
                  <h2>{f.nome}<SeloVerificado nivel={selos[f.id]}/></h2>{f.username&&<p className="cv-diretorio-username">@{f.username}</p>}
                  <p className="cv-diretorio-curso"><GraduationCap size={15} aria-hidden="true"/><span>{f.curso}</span></p>
                  {bio?.trim()&&<p className="cv-diretorio-bio">{bio}</p>}
                </div>
                <Link to={'/formandos/' + f.id} className="cv-diretorio-acessar" aria-label={'Acessar perfil de ' + f.nome}>Acessar</Link>
              </li>
            })}
          </ul>
          {totalPaginas>1&&<nav className="cv-diretorio-paginacao" aria-label="Paginação dos formandos">
            <p aria-live="polite">{inicio+1}–{fim} de {filtrados.length}</p>
            <div className="cv-diretorio-paginacao-acoes">
              <button type="button" disabled={atual===1} onClick={()=>mudarPagina(atual-1)} aria-label="Página anterior"><ChevronLeft size={18}/></button>
              <span aria-label={'Página '+atual+' de '+totalPaginas}>{atual} / {totalPaginas}</span>
              <button type="button" disabled={atual===totalPaginas} onClick={()=>mudarPagina(atual+1)} aria-label="Próxima página"><ChevronRight size={18}/></button>
            </div>
          </nav>}
        </>}
      </div>
    </section>
  </main>
}
