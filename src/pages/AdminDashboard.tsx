import ImagemProtegida from '../components/ImagemProtegida'
import { useEffect, useState } from 'react'
import NumeroPainel from '../components/NumeroPainel'
import '../styles/painel-motion.css'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Gift, GraduationCap, Headset, RefreshCw, UserCheck, UserRound } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, } from 'recharts'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import PainelSidebar from '../components/PainelSidebar'
import Skeleton from '../components/Skeleton'
import AdminRevisoesPix from '../components/AdminRevisoesPix'

type FormandoRecente = {
  id: string
  nome: string
  curso: string
  foto_url: string | null
  publicado: boolean
  created_at: string
}

type Mes = { mes: string; inicio: string; fim: string }
type CadastroMensal = { mes: string; cadastros: number }
type Indicadores = {
  total: number | null
  publicados: number | null
  presentes: number | null
  pendentes: number | null
  evolucao: CadastroMensal[] | null
  recentes: FormandoRecente[] | null
}

const dourado = '#c5a46d'
const painel = 'min-w-0 rounded-xl border border-white/10 bg-[#181818] p-4 sm:p-6'
const tooltip = {
  backgroundColor: '#232323',
  border: '1px solid #3c3c3c',
  borderRadius: 8,
  color: '#f5f5f5',
  fontSize: 13,
}
const formatoData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Bahia', day: '2-digit', month: 'short', year: 'numeric',
})

// Meses-calendário da Bahia, incluindo o mês atual.
// Intervalos semiabertos evitam contar a mesma data em dois meses.
function ultimosSeisMeses(agora = new Date()): Mes[] {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bahia', year: 'numeric', month: 'numeric',
  }).formatToParts(agora)
  const ano = Number(partes.find(p => p.type === 'year')?.value)
  const mes = Number(partes.find(p => p.type === 'month')?.value) - 1
  const rotulo = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC', month: 'short',
  })
  const inicioMes = (data: Date) => data.toISOString().slice(0, 10) + 'T00:00:00-03:00'
  return Array.from({ length: 6 }, (_, i) => {
    const inicio = new Date(Date.UTC(ano, mes - 5 + i, 1))
    const fim = new Date(Date.UTC(ano, mes - 4 + i, 1))
    return {
      mes: rotulo.format(inicio).replace('.', '') + '/' + String(inicio.getUTCFullYear()).slice(-2),
      inicio: inicioMes(inicio),
      fim: inicioMes(fim),
    }
  })
}

// Contagens exatas no banco, sem baixar registros ou depender do limite de listagem.
async function contar(consulta: PromiseLike<{ count: number | null; error: unknown }>) {
  try {
    const { count, error } = await consulta
    return error || count === null ? null : count
  } catch {
    return null
  }
}

async function buscarRecentes(signal: AbortSignal): Promise<FormandoRecente[] | null> {
  try {
    const { data, error } = await supabase
      .from('formandos')
      .select('id, nome, curso, foto_url, publicado, created_at')
      .is('arquivado_em', null)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(5)
      .abortSignal(signal)
    return error || !data ? null : data
  } catch {
    return null
  }
}

async function buscarIndicadores(signal: AbortSignal): Promise<Indicadores> {
  const meses = ultimosSeisMeses()
  const [total, publicados, presentes, pendentes, recentes, contagens] = await Promise.all([
    contar(supabase.from('formandos').select('id', { count: 'exact', head: true }).is('arquivado_em', null).abortSignal(signal)),
    contar(supabase.from('formandos').select('id', { count: 'exact', head: true }).is('arquivado_em', null).eq('publicado', true).abortSignal(signal)),
    contar(supabase.from('presentes').select('id,formandos!inner(id)', { count: 'exact', head: true }).is('formandos.arquivado_em', null).abortSignal(signal)),
    contar(supabase.from('atendimentos').select('id', { count: 'exact', head: true }).in('status', ['novo', 'em_atendimento']).abortSignal(signal)),
    buscarRecentes(signal),
    Promise.all(meses.map(({ inicio, fim }) =>
      contar(supabase.from('formandos').select('id', { count: 'exact', head: true })
        .is('arquivado_em', null).gte('created_at', inicio).lt('created_at', fim).abortSignal(signal)),
    )),
  ])

  return {
    total, publicados, presentes, pendentes, recentes,
    evolucao: contagens.some(v => v === null)
      ? null
      : meses.map(({ mes }, i) => ({ mes, cadastros: contagens[i]! })),
  }
}

function FotoFormando({ formando }: { formando: FormandoRecente }) {
  const [falhou, setFalhou] = useState(false)
  return formando.foto_url && !falhou ? (
    <ImagemProtegida src={formando.foto_url} alt="" width={44} height={44}
      loading="lazy" decoding="async" referrerPolicy="no-referrer"
      onError={() => setFalhou(true)}
      className="h-11 w-11 shrink-0 rounded-full border border-white/10 object-cover" />
  ) : (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#c5a46d]">
      <UserRound size={20} strokeWidth={1.5} aria-hidden="true" />
    </div>
  )
}

function EstadoGrafico({ texto }: { texto: string }) {
  return <p className="flex min-h-56 items-center justify-center px-3 text-center text-sm text-gray-400">{texto}</p>
}

export default function AdminDashboard() {
  const { session } = useAuth()
  return <Dashboard key={session?.user.id ?? 'sem-sessao'} />
}

function Dashboard() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [dados, setDados] = useState<Indicadores | null>(null)
  const [loading, setLoading] = useState(true)
  const [erroCarregamento, setErroCarregamento] = useState(false)
  const [erroLogout, setErroLogout] = useState('')
  const [revisao, setRevisao] = useState(0)

  useEffect(() => {
    let vigente = true
    const controller = new AbortController()

    void buscarIndicadores(controller.signal).then(resultado => {
      if (vigente) setDados(resultado)
    }).catch(() => {
      if (vigente) setErroCarregamento(true)
    }).finally(() => {
      if (vigente) setLoading(false)
    })

    return () => {
      vigente = false
      controller.abort()
    }
  }, [revisao])

  function atualizar() {
    setLoading(true)
    setErroCarregamento(false)
    setDados(null)
    setRevisao(v => v + 1)
  }

  async function handleLogout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      setErroLogout('Não foi possível encerrar a sessão.')
    }
  }

  const cards = [
    { titulo: 'Formandos', valor: dados?.total, icone: GraduationCap, cor: 'text-[#c5a46d]' },
    { titulo: 'Perfis publicados', valor: dados?.publicados, icone: UserCheck, cor: 'text-[#c5a46d]' },
    { titulo: 'Presentes', valor: dados?.presentes, icone: Gift, cor: 'text-[#c5a46d]' },
    { titulo: 'Atendimentos pendentes', valor: dados?.pendentes, icone: Headset, cor: 'text-[#c5a46d]' },
  ]
  const total = dados?.total ?? null
  const publicados = dados?.publicados ?? null
  // Se houve uma alteração entre as duas consultas, não mostrar uma proporção incoerente.
  const ocultos = total !== null && publicados !== null && publicados <= total ? total - publicados : null
  const percentual = total !== null && total > 0 && publicados !== null && ocultos !== null
    ? Math.round(publicados / total * 100)
    : null
  const perfis = publicados !== null && ocultos !== null
    ? [{ name: 'Publicados', value: publicados, fill: dourado },
       { name: 'Não publicados', value: ocultos, fill: '#484848' }].filter(p => p.value > 0)
    : []
  const falhaParcial = dados !== null && (
    Object.values(dados).some(v => v === null) || ocultos === null
  )

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="admin" onLogout={handleLogout} />
      <main className="cv-painel flex-1 min-w-0 p-4 sm:p-6 md:p-8 xl:p-10">
        <div className="mx-auto max-w-[1600px] space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Visão geral</h1>
              <p className="hidden md:block mt-2 text-sm text-gray-400">Acompanhe os principais indicadores da sua plataforma.</p>
            </div>
            <button type="button" aria-label="Atualizar" data-refresh="" onClick={atualizar} disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm text-gray-300 transition hover:border-[#c5a46d]/60 hover:text-[#c5a46d] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d]">
              <RefreshCw size={16} aria-hidden="true" className={loading ? 'motion-safe:animate-spin' : ''} />
              <span className="hidden md:inline">{loading ? 'Atualizando...' : 'Atualizar'}</span>
            </button>
          </header>

          {erroLogout && <p role="alert" className="text-sm text-red-400">{erroLogout}</p>}
          {(erroCarregamento || falhaParcial) && (
            <p role="alert" className="rounded-lg border border-amber-400/25 bg-amber-400/5 p-4 text-sm text-amber-200">
              Alguns indicadores estão indisponíveis. Use Atualizar para tentar novamente.
            </p>
          )}

          <section aria-label="Resumo da plataforma" aria-busy={loading} className="cv-metric-grid">
            {cards.map(({ titulo, valor, icone: Icon, cor }) => (
              <div key={titulo} className="cv-metric-cell">
                <Icon size={22} strokeWidth={1.7} className={cor + ' max-md:absolute max-md:right-3 max-md:bottom-4 max-md:size-4'} aria-hidden="true" />
                <p className="text-xs leading-4 text-stone-300 md:mt-4 md:text-sm">{titulo}</p>
                <div className="mt-1 flex min-h-7 items-center pr-5 md:min-h-9 md:pr-0">
                  {loading ? <>
                    <span className="sr-only">Carregando {titulo}</span>
                    <Skeleton className="h-8 w-16 bg-[#363636]!" />
                  </> : <p className="text-2xl leading-7 font-semibold tabular-nums tracking-tight md:text-3xl">{valor == null ? '—' : <NumeroPainel valor={valor} animar={revisao === 0} />}</p>}
                </div>
              </div>
            ))}
          </section>

          <AdminRevisoesPix />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <section aria-labelledby="titulo-evolucao" aria-busy={loading} className={painel}>
              <h2 id="titulo-evolucao" className="text-lg font-semibold">Novos formandos</h2>
              <p className="mt-1 text-sm text-gray-400">Últimos seis meses</p>
              {loading ? <Skeleton className="mt-6 h-64 w-full rounded-lg bg-[#292929]!" />
                : !dados?.evolucao ? <EstadoGrafico texto="Não foi possível carregar a evolução dos cadastros." />
                : <>
                    <div className="mt-6 h-64 w-full min-w-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dados.evolucao} margin={{ top: 8, right: 8, left: 0, bottom: 8 }} accessibilityLayer>
                          <CartesianGrid stroke="#333333" strokeDasharray="3 4" vertical={false} />
                          <XAxis dataKey="mes" tick={{ fill: '#a1a1aa', fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={4} />
                          <YAxis allowDecimals={false} domain={[0, 'auto']} width={34} tick={{ fill: '#a1a1aa', fontSize: 12 }} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={tooltip} itemStyle={{ color: dourado }} labelStyle={{ color: '#f5f5f5' }} cursor={{ fill: '#ffffff07' }} />
                          <Bar dataKey="cadastros" name="Cadastros" fill={dourado} radius={[5, 5, 0, 0]} maxBarSize={40} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {dados.evolucao.every(m => m.cadastros === 0) && <p className="mt-2 text-center text-sm text-gray-400">Nenhum cadastro neste período.</p>}
                    <ul className="sr-only">{dados.evolucao.map(m => <li key={m.mes}>{m.mes}: {m.cadastros} cadastros</li>)}</ul>
                  </>}
            </section>

            <section aria-labelledby="titulo-publicacao" aria-busy={loading} className={painel}>
              <h2 id="titulo-publicacao" className="text-lg font-semibold">Situação dos perfis</h2>
              <p className="mt-1 text-sm text-gray-400">Publicação no site</p>
              {loading ? <div className="flex min-h-64 items-center justify-center"><Skeleton className="h-40 w-40 rounded-full bg-[#292929]!" /></div>
                : ocultos === null ? <EstadoGrafico texto="A situação dos perfis está indisponível. Atualize os dados." />
                : total === 0 ? <EstadoGrafico texto="Nenhum formando cadastrado." />
                : <>
                    <div className="relative mx-auto mt-3 h-48 w-full max-w-[260px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart accessibilityLayer>
                          <Pie data={perfis} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="90%" stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false} />
                          <Tooltip contentStyle={tooltip} itemStyle={{ color: '#f5f5f5' }} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <p className="text-3xl font-semibold tabular-nums">{percentual}%</p>
                        <p className="text-xs text-gray-400">Publicados</p>
                      </div>
                    </div>
                    <dl className="mt-2 space-y-3 text-sm">
                      <div className="flex items-center gap-3">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#c5a46d]" aria-hidden="true" />
                        <dt className="flex-1 text-gray-300">Publicados</dt><dd className="font-medium tabular-nums">{publicados}</dd>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#484848]" aria-hidden="true" />
                        <dt className="flex-1 text-gray-300">Não publicados</dt><dd className="font-medium tabular-nums">{ocultos}</dd>
                      </div>
                    </dl>
                  </>}
            </section>
          </div>

          <section aria-labelledby="titulo-recentes" aria-busy={loading} className={painel}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="titulo-recentes" className="text-lg font-semibold">Formandos recentes</h2>
              <Link to="/admin/formandos" className="inline-flex items-center gap-1.5 text-sm text-[#c5a46d] hover:underline focus-visible:outline-2 focus-visible:outline-[#c5a46d]">
                Ver todos <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            {loading ? <div className="mt-4 divide-y divide-white/10">
              {[0, 1, 2].map(i => <div key={i} className="flex items-center gap-3 py-4">
                <Skeleton className="h-11 w-11 shrink-0 rounded-full bg-[#303030]!" />
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2 max-w-48 bg-[#303030]!" /><Skeleton className="h-3 w-1/3 bg-[#303030]!" /></div>
              </div>)}
            </div> : !dados?.recentes ? <p className="py-10 text-center text-sm text-gray-400">Não foi possível carregar os formandos recentes.</p>
              : dados.recentes.length === 0 ? <p className="py-10 text-center text-sm text-gray-400">Nenhum formando cadastrado até o momento.</p>
              : <ul className="mt-4 divide-y divide-white/10">
                  {dados.recentes.map(formando => (
                    <li key={formando.id} className="flex min-w-0 items-center gap-3 py-4 sm:gap-4">
                      <FotoFormando key={formando.foto_url ?? 'sem-foto'} formando={formando} />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-medium">{formando.nome}</p>
                        <p className="mt-1 break-words text-xs text-gray-400">{formando.curso}</p>
                        <p className="mt-1 text-xs text-gray-500 sm:hidden">{formatoData.format(new Date(formando.created_at))}</p>
                      </div>
                      <time dateTime={formando.created_at} className="hidden shrink-0 text-xs text-gray-400 sm:block">{formatoData.format(new Date(formando.created_at))}</time>
                      <span className={`shrink-0 text-xs font-medium ${formando.publicado ? 'text-[#c5a46d]' : 'text-gray-400'}`}>
                        {formando.publicado ? 'Publicado' : 'Oculto'}
                      </span>
                    </li>
                  ))}
                </ul>}
          </section>
        </div>
      </main>
    </div>
  )
}
