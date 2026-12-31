import {Navigate,Outlet} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
export default function ModeradorRoute(){
 const {session,loading,isModerador,moderadorLoading,mfaLoading,mfaConfigurado,mfaVerificado,mfaErro}=useAuth()
 if(loading||moderadorLoading||mfaLoading)return <p role="status" className="p-8">Verificando acesso…</p>
 if(!session||!isModerador)return <Navigate to="/conta" replace/>
 if(mfaErro)return <p role="alert" className="p-8">Não foi possível verificar a segurança da sessão.</p>
 if(!mfaConfigurado)return <Navigate to="/configurar-2fa" replace/>
 if(!mfaVerificado)return <Navigate to="/verificar-2fa" replace/>
 return <Outlet/>
}
