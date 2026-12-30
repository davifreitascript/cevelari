import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap, SearchX, Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import CartaoPerfilFormando from '../components/CartaoPerfilFormando'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import { camposPerfil, type FormandoBase, type Personalizacao } from '../lib/perfilFormando'

export default function Formandos() {
  const [formandos, setFormandos] = useState<FormandoBase[]>([])
  const [perfis, setPerfis] = useState<Record<string,Personalizacao>>({})
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(true)
  const [erro,setErro] = useState('')
  const [aviso,setAviso] = useState('')
  useEffect(() => {
    let ativo = true
    async function carregar() {
      try {
        const { data, error } = await supabase.rpc('listar_formandos_publicos').order('nome', { ascending:true })
        if (error) throw error
        const { data: personalizacoes, error: falha } = await supabase.from('perfis_formandos').select(camposPerfil)
        if (!ativo) return
        setFormandos(data ?? [])
        if (falha) setAviso('As personalizações estão temporariamente indisponíveis.')
        else setPerfis(Object.fromEntries((personalizacoes ?? []).map(p => [p.formando_id,p])))
      } catch { if (ativo) setErro('Não foi possível carregar os formandos. Tente novamente.') }
      finally { if (ativo) setLoading(false) }
    }
    void carregar()
    return () => { ativo = false }
  }, [])
  const filtrados = useMemo(() => formandos.filter(f => (f.nome + ' ' + f.curso).toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))), [formandos,busca])
  return <main className="min-h-screen bg-[#f5f1e9]">
    <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <header className="mb-9 flex flex-wrap items-end justify-between gap-5">
        <div><h1 className="text-4xl sm:text-5xl text-[#201d19]">Nossos formandos</h1><p className="mt-3 text-[#686157] text-sm">{loading ? 'Carregando turma…' : erro ? 'Lista indisponível' : filtrados.length + ' formandos encontrados'}</p></div>
        <div className="relative w-full sm:max-w-xs"><Search size={18} className="absolute left-4 top-3.5 text-[#686157]" aria-hidden="true"/><input aria-label="Buscar por nome ou curso" type="search" value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Buscar nome ou curso" className="w-full border border-[#d8d0c2] bg-white py-3 pl-11 pr-4 text-sm text-[#201d19]"/></div>
      </header>
      {aviso && <p role="status" className="mb-4 text-sm text-[#686157]">{aviso}</p>}
      {loading ? <div role="status" aria-label="Carregando formandos" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({length:6},(_,i)=><Skeleton key={i} className="h-52 w-full"/>)}</div> : erro ? <p role="alert" className="py-12 text-center text-red-800">{erro}</p> : <>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtrados.map(f => <Link key={f.id} to={'/formandos/' + f.id} className="cf-link" aria-label={'Ver perfil de ' + f.nome}><CartaoPerfilFormando formando={f} perfil={perfis[f.id]} compacto /></Link>)}
        </div>
        {formandos.length===0 ? <EmptyState icon={GraduationCap} titulo="Nossa turma está chegando" descricao="Em breve, você poderá conhecer os formandos desta história."/> : filtrados.length===0 ? <EmptyState icon={SearchX} titulo="Nenhum formando encontrado" descricao="Experimente buscar por outro nome ou curso." acao={{texto:'Limpar pesquisa',onClick:()=>setBusca('')}}/> : null}
      </>}
    </section>
  </main>
}
