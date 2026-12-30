import { useEffect, useState } from 'react'
import { ArrowLeft, Search, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { categoriasChangelog, historicoChangelog } from '../data/changelog'
import type { CategoriaChangelog } from '../data/changelog'
import './Changelog.css'

type Filtro = 'Todas' | CategoriaChangelog

const filtros: Filtro[] = ['Todas', ...categoriasChangelog]
const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

function formatDate(date: string) {
  return dateFormatter.format(new Date(date + 'T12:00:00Z'))
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
}

export default function Changelog() {
  const [filtro, setFiltro] = useState<Filtro>('Todas')
  const [consulta, setConsulta] = useState('')

  useEffect(() => {
    const tituloAnterior = document.title
    document.title = 'Changelog | Celevari'
    return () => { document.title = tituloAnterior }
  }, [])

  const termo = normalize(consulta)
  const grupos = historicoChangelog
    .map(grupo => ({
      ...grupo,
      items: grupo.items.filter(item =>
        (filtro === 'Todas' || item.category === filtro) &&
        (!termo || normalize([item.category, item.title, item.description, formatDate(grupo.date), grupo.version ?? ''].join(' ')).includes(termo))
      ),
    }))
    .filter(grupo => grupo.items.length > 0)

  const total = grupos.reduce((sum, grupo) => sum + grupo.items.length, 0)
  const temFiltro = filtro !== 'Todas' || termo.length > 0

  function limpar() {
    setFiltro('Todas')
    setConsulta('')
  }

  return (
    <main className="cv-changelog">
      <div className="cv-changelog__container">
        <header className="cv-changelog__intro">
          <Link to="/" className="cv-changelog__back"><ArrowLeft size={16} aria-hidden="true" /> Voltar ao início</Link>
          <h1>Changelog</h1>
          <p>Acompanhe as novidades, melhorias e correções da Celevari, da primeira versão às atualizações mais recentes.</p>
        </header>

        <section aria-label="Filtros do histórico" className="cv-changelog__tools">
          <div className="cv-changelog__search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="Pesquisar atualizações"
              placeholder="Pesquisar atualizações..."
              value={consulta}
              onChange={event => setConsulta(event.target.value)}
            />
            {consulta && (
              <button type="button" onClick={() => setConsulta('')} aria-label="Limpar pesquisa" data-tooltip="Limpar pesquisa">
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="cv-changelog__filters" aria-label="Filtrar por categoria">
            {filtros.map(item => (
              <button
                key={item}
                type="button"
                aria-pressed={filtro === item}
                onClick={() => setFiltro(item)}
              >{item}</button>
            ))}
          </div>
        </section>

        <div className="cv-changelog__result">
          <p role="status" aria-live="polite">{total} {total === 1 ? 'atualização' : 'atualizações'}{temFiltro ? ' encontradas' : ' no histórico'}</p>
          {temFiltro && <button type="button" onClick={limpar}>Limpar filtros</button>}
        </div>

        {grupos.length > 0 ? (
          <div className="cv-changelog__timeline">
            {grupos.map(grupo => (
              <section className="cv-changelog__release" key={grupo.date} aria-labelledby={'changelog-' + grupo.date}>
                <div className="cv-changelog__date">
                  <h2 id={'changelog-' + grupo.date}><time dateTime={grupo.date}>{formatDate(grupo.date)}</time></h2>
                  {grupo.version && <span className="cv-changelog__version">Versão {grupo.version}</span>}
                </div>
                <ul className="cv-changelog__changes">
                  {grupo.items.map(item => (
                    <li key={item.title} className="cv-changelog__change">
                      <span className="cv-changelog__category" data-category={item.category}>{item.category}</span>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <section className="cv-changelog__empty" aria-label="Nenhum resultado">
            <Search size={28} aria-hidden="true" />
            <h2>Nenhuma atualização encontrada</h2>
            <p>Experimente outro termo ou escolha uma categoria diferente.</p>
            <button type="button" onClick={limpar}>Mostrar todas as atualizações</button>
          </section>
        )}
      </div>
    </main>
  )
}
