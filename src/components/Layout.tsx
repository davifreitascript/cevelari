import { useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import ScrollProgress from './ScrollProgress'
import AvisoManutencao from './AvisoManutencao'
import '../styles/publico-motion.css'
import '../styles/home-theme.css'
import '../styles/institucional-theme.css'

const rotasInstitucionais = new Set([
  '/sobre', '/changelog', '/como-funciona', '/contato', '/termos-de-uso', '/politica-de-privacidade', '/presentes', '/turma',
])

function Layout() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  const isInstitucional = rotasInstitucionais.has(pathname.replace(/\/+$/, ''))
  const aviso = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const elemento = aviso.current
    if (!elemento) return
    function medir() {
      document.documentElement.style.setProperty('--cv-aviso-altura', `${elemento!.getBoundingClientRect().height}px`)
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => {
      observador.disconnect()
      document.documentElement.style.removeProperty('--cv-aviso-altura')
    }
  }, [])

  return (
    <div className={isHome ? "min-h-screen cv-home-layout" : isInstitucional ? "min-h-screen cv-institucional-layout" : "min-h-screen"}>
      <ScrollProgress />
      <div className="cv-public-header fixed inset-x-0 top-0 z-50">
        <div ref={aviso}><AvisoManutencao /></div>
        <Header />
      </div>

      <div data-cv-publico={isHome ? 'home' : 'interna'} className={`cv-public-content${isHome ? ' cv-public-home' : ''}`}>
        <Outlet />
      </div>

      <Footer />
    </div>
  )
}

export default Layout
