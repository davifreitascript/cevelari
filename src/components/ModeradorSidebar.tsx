import {NavLink,Link,useNavigate} from 'react-router-dom'
import {ShieldCheck,UserRound,House,LogOut} from 'lucide-react'
import {useAuth} from '../context/AuthContext'
export default function ModeradorSidebar(){
 const {signOut,isFormando}=useAuth(),navigate=useNavigate()
 return <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[#a1844f]/30 p-4 space-y-4"><Link to="/" className="flex items-center gap-2 text-xl font-semibold"><ShieldCheck className="text-red-500"/> Celevari</Link><p className="text-sm opacity-75">Área de moderação</p><nav className="flex flex-wrap md:flex-col gap-2" aria-label="Menu de moderação"><NavLink end to="/moderador" className="cf-botao"><ShieldCheck size={18}/> Moderação</NavLink><NavLink to="/moderador/perfil" className="cf-botao"><UserRound size={18}/> Meu perfil</NavLink><Link to="/conta" className="cf-botao">Minha conta</Link>{isFormando&&<Link to="/formando/painel" className="cf-botao">Área do formando</Link>}<Link to="/" className="cf-botao"><House size={18}/> Site</Link><button type="button" className="cf-botao" onClick={()=>void signOut().then(()=>navigate('/login',{replace:true}))}><LogOut size={18}/> Sair</button></nav></aside>
}
