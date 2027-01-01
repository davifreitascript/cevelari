import { createContext, useContext } from 'react'
export interface AvatarConta {
  perfilId: string | null
  nome: string | null
  foto: string | null
  path: string | null
  capaPath: string | null
  posicaoCapa: number
  pronto: boolean
}
export const avatarVazio: AvatarConta = {perfilId:null,nome:null,foto:null,path:null,capaPath:null,posicaoCapa:50,pronto:false}
export const AvatarContaContext = createContext<AvatarConta & { atualizar: (confirmado?: {perfilId:string;path:string|null;capaPath:string|null;posicaoCapa:number}) => void }>({...avatarVazio, atualizar:()=>{}})
export function useAvatarConta() { return useContext(AvatarContaContext) }
