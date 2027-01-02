import PreferenciasPrivacidade from './components/PreferenciasPrivacidade'
import MonogramaCelevari from './components/MonogramaCelevari'
import { lazy, Suspense, useLayoutEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import SiteRoute from './components/SiteRoute'
import ModeradorRoute from './components/ModeradorRoute'
import FormandoRoute from './components/FormandoRoute'
import { useAuth } from './context/AuthContext'
import { applySeo } from './lib/seo'

const CelevariAI = lazy(() => import('./components/CelevariAI'))
const AdminCelevariAI = lazy(() => import('./pages/AdminCelevariAI'))
const ConfigurarMfa = lazy(() => import('./pages/ConfigurarMfa'))
const VerificarMfa = lazy(() => import('./pages/VerificarMfa'))
const PainelSeguranca = lazy(() => import('./pages/PainelSeguranca'))
const AdminAtendimentos = lazy(() => import('./pages/AdminAtendimentos'))
const AdminPagamentos = lazy(() => import('./pages/AdminPagamentos'))
const AdminNotificacoes = lazy(() => import('./pages/AdminNotificacoes'))
const ComoFunciona = lazy(() => import('./pages/ComoFunciona'))
const Sobre = lazy(() => import('./pages/Sobre'))
const Changelog = lazy(() => import('./pages/Changelog'))
const Contato = lazy(() => import('./pages/Contato'))
const TermosDeUso = lazy(() => import('./pages/TermosDeUso'))
const PoliticaDePrivacidade = lazy(() => import('./pages/PoliticaDePrivacidade'))
const Conteudo = lazy(() => import('./pages/Conteudo'))
const Turma = lazy(() => import('./pages/Turma'))
const PerfilAdmin = lazy(() => import('./pages/PerfilAdmin'))
const Equipe = lazy(() => import('./pages/Equipe'))
const AdminModeradores = lazy(() => import('./pages/AdminModeradores'))
const AdminModeracao = lazy(() => import('./pages/AdminModeracao'))
const AdminPerfil = lazy(() => import('./pages/AdminPerfil'))
const PerfilFormando = lazy(() => import('./pages/PerfilFormando'))
const Formandos = lazy(() => import('./pages/Formandos'))
const Galeria = lazy(() => import('./pages/Galeria'))
const Presentes = lazy(() => import('./pages/Presentes'))
const CadastroFormando = lazy(() => import('./pages/CadastroFormando'))
const CadastroPublico = lazy(() => import('./pages/CadastroPublico'))
const AdminSolicitacoesCadastro = lazy(() => import('./pages/AdminSolicitacoesCadastro'))
const DefinirSenha = lazy(() => import('./pages/DefinirSenha'))
const EsqueciSenha = lazy(() => import('./pages/EsqueciSenha'))
const RedefinirSenha = lazy(() => import('./pages/RedefinirSenha'))
const FormandoDashboard = lazy(() => import('./pages/FormandoDashboard'))
const FormandoPresentes = lazy(() => import('./pages/FormandoPresentes'))
const FormandoPix = lazy(() => import('./pages/FormandoPix'))
const NotFound = lazy(() => import('./pages/NotFound'))
const ContaVisitante = lazy(() => import('./pages/ContaVisitante'))
const Login = lazy(() => import('./pages/Login'))
const AdminLinksCadastro = lazy(() => import('./pages/AdminLinksCadastro'))
const AdminManutencao = lazy(() => import('./pages/AdminManutencao'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const AdminFormandos = lazy(() => import('./pages/AdminFormandos'))

function App() {
  const { pathname } = useLocation()
  const { session } = useAuth()
  const authenticated = !!session
  useLayoutEffect(() => {
    applySeo(pathname, authenticated)
  }, [pathname, authenticated])
  return (
    <Suspense fallback={<div role="status" className="flex min-h-screen flex-col gap-3 items-center justify-center bg-[#171614] text-sm text-[#c6a66a]"><MonogramaCelevari className="cv-loading-monograma" />Carregando…</div>}>
      <Routes>

        {/* Conteúdo exclusivo de contas verificadas */}
        <Route element={<SiteRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/turma" element={<Turma />} />
          <Route path="/formandos" element={<Formandos />} />
          <Route path="/formandos/:id" element={<PerfilFormando />} />
          <Route path="/equipe" element={<Equipe />} />
          <Route path="/equipe/:id" element={<PerfilAdmin />} />
          <Route path="/galeria" element={<Galeria />} />
          <Route path="/presentes" element={<Presentes />} />
          <Route path="/sobre" element={<Sobre />} />
          <Route path="/changelog" element={<Changelog />} />
          <Route path="/como-funciona" element={<ComoFunciona />} />
          <Route path="/contato" element={<Contato />} />
          <Route path="/conta" element={<ContaVisitante />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        </Route>

        {/* Documentos legais e convite: acessíveis antes do cadastro */}
        <Route element={<Layout />}>
          <Route path="/cadastro-formando/:token" element={<CadastroFormando />} />
          <Route path="/termos-de-uso" element={<TermosDeUso />} />
          <Route path="/politica-de-privacidade" element={<PoliticaDePrivacidade />} />
        </Route>

        {/* Configuração de 2FA */}
        <Route>
          <Route path="/configurar-2fa" element={<ConfigurarMfa />} />
          <Route path="/verificar-2fa" element={<VerificarMfa />} />
        </Route>

        {/* Definição de senha */}
        <Route
          path="/definir-senha"
          element={<DefinirSenha />}
        />

        {/* Recuperação de senha */}
        <Route
          path="/esqueci-senha"
          element={<EsqueciSenha />}
        />

        <Route
          path="/redefinir-senha"
          element={<RedefinirSenha />}
        />

        {/* Login unificado */}
        <Route path="/login" element={<Login />} />
        <Route path="/criar-conta" element={<CadastroPublico />} />
        <Route path="/cadastro-formando" element={<CadastroPublico formando />} />

        {/* Compatibilidade com as rotas antigas */}
        <Route
          path="/admin/login"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/formando/login"
          element={<Navigate to="/login" replace />}
        />

        {/* Área administrativa protegida */}
        <Route element={<ProtectedRoute />}>
          <Route path="/admin/ia" element={<AdminCelevariAI />} />
          <Route path="/admin/conteudo" element={<Conteudo />} />
          <Route path="/admin/manutencao" element={<AdminManutencao />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/perfil" element={<AdminPerfil />} />
          <Route path="/admin/moderacao" element={<AdminModeracao />} />
          <Route path="/admin/moderadores" element={<AdminModeradores />} />
          <Route path="/admin/links-cadastro" element={<AdminLinksCadastro />} />
          <Route path="/admin/formandos" element={<AdminFormandos />} />
          <Route path="/admin/solicitacoes-cadastro" element={<AdminSolicitacoesCadastro />} />
          <Route path="/admin/atendimentos" element={<AdminAtendimentos />} />
          <Route path="/admin/pagamentos" element={<AdminPagamentos />} />
          <Route path="/admin/notificacoes" element={<AdminNotificacoes />} />
          <Route
            path="/admin/seguranca"
            element={<PainelSeguranca area="admin" />}
          />
        </Route>

        <Route element={<ModeradorRoute/>}>
          <Route path="/moderador" element={<AdminModeracao moderador/>}/>
          <Route path="/moderador/perfil" element={<AdminPerfil moderador/>}/>
          <Route path="/moderador/seguranca" element={<PainelSeguranca area="moderador" />} />
        </Route>
        {/* Área individual protegida */}
        <Route element={<FormandoRoute />}>
          <Route path="/formando/painel" element={<FormandoDashboard />} />
          <Route path="/formando/presentes" element={<FormandoPresentes />} />
          <Route path="/formando/pix" element={<FormandoPix />} />
          <Route
            path="/formando/seguranca"
            element={<PainelSeguranca area="formando" />}
          />
        </Route>


      </Routes>
      <Suspense fallback={null}><CelevariAI /></Suspense>
      <PreferenciasPrivacidade />
    </Suspense>
  )
}

export default App
