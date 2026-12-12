
import { Routes, Route } from 'react-router-dom'

import Layout from './components/Layout'

import Home from './pages/Home'
import Turma from './pages/Turma'
import Formandos from './pages/Formandos'
import Galeria from './pages/Galeria'
import Presentes from './pages/Presentes'
import CadastroFormando from './pages/CadastroFormando'
import AdminLogin from './pages/AdminLogin'
import DefinirSenha from './pages/DefinirSenha'
import EsqueciSenha from './pages/EsqueciSenha'
import RedefinirSenha from './pages/RedefinirSenha'
import FormandoLogin from './pages/FormandoLogin'
import FormandoDashboard from './pages/FormandoDashboard'
import FormandoPresentes from './pages/FormandoPresentes'

import ProtectedRoute from './components/ProtectedRoute'
import FormandoRoute from './components/FormandoRoute'

import AdminDashboard from './pages/AdminDashboard'
import AdminFormandos from './pages/AdminFormandos'

function App() {
  return (
    <Routes>

      {/* Páginas públicas */}
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/turma" element={<Turma />} />
        <Route path="/formandos" element={<Formandos />} />
        <Route path="/galeria" element={<Galeria />} />
        <Route path="/presentes" element={<Presentes />} />
        <Route path="/cadastro-formando/:token" element={<CadastroFormando />} />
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

      {/* Login administrativo */}
      <Route
        path="/admin/login"
        element={<AdminLogin />}
      />

      {/* Área administrativa protegida */}
      <Route element={<ProtectedRoute />}>
        <Route
          path="/admin"
          element={<AdminDashboard />}
        />
        <Route
          path="/admin/formandos"
          element={<AdminFormandos />}
        />
      </Route>

      {/* Login dos formandos */}
      <Route
        path="/formando/login"
        element={<FormandoLogin />}
      />

      {/* Área individual protegida */}
      <Route element={<FormandoRoute />}>
        <Route
          path="/formando/painel"
          element={<FormandoDashboard />}
        />
        <Route
          path="/formando/presentes"
          element={<FormandoPresentes />}
        />
      </Route>

    </Routes>
  )
}

export default App