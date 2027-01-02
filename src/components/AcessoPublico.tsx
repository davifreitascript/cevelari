import { abrirPreferenciasPrivacidade } from '../lib/privacidadePreferencias'
import { Link } from 'react-router-dom'
import MonogramaCelevari from './MonogramaCelevari'
import ThemeToggle from './ThemeToggle'
import { HOME_DESCRIPTION } from '../lib/seo'
import '../pages/Login.css'
import '../styles/home-theme.css'

export default function AcessoPublico({ retorno }: { retorno: string }) {
  return <main className="cv-login cv-home-access">
    <header className="cv-login-header">
      <span aria-hidden="true" />
      <span className="cv-login-brand"><span className="cv-marca"><MonogramaCelevari className="cv-login-monograma" /><span className="cv-login-wordmark">Celevari<span>.</span></span></span></span>
      <ThemeToggle />
    </header>
    <div className="cv-login-stage">
      <section className="cv-login-card" aria-labelledby="acesso-publico">
        <div className="cv-login-intro">
          <h1 id="acesso-publico">Celevari</h1>
          <p>{HOME_DESCRIPTION}</p>
        </div>
        <div className="cv-login-content">
          <div className="cv-login-form">
            <Link to={'/login?retorno=' + encodeURIComponent(retorno)} className="cv-login-submit">Acessar minha conta</Link>
            <Link to="/criar-conta" className="cv-login-secondary">Criar conta</Link>
          </div>
          <p className="cv-login-register"><Link to="/termos-de-uso" className="cv-login-link">Termos de Uso</Link> · <Link to="/politica-de-privacidade" className="cv-login-link">Política de Privacidade</Link> · <button type="button" className="cv-login-link" onClick={abrirPreferenciasPrivacidade}>Preferências de cookies</button></p>
        </div>
      </section>
    </div>
  </main>
}
