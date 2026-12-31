import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from './PainelSidebar'

export default function ModeradorSidebar() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  return <PainelSidebar area="moderador" onLogout={async () => {
    await signOut()
    navigate('/login', { replace: true })
  }}/>
}
