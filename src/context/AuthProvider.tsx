import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const [moderador, setModerador] = useState<{uid:string;ativo:boolean}|null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [adminLoading, setAdminLoading] = useState(true)

  const [isFormando, setIsFormando] = useState(false)
  const [formandoId, setFormandoId] = useState<string | null>(null)
  const [formandoLoading, setFormandoLoading] = useState(true)
  const [adminVerificadoId, setAdminVerificadoId] =
    useState<string | null>(null)

  const [formandoVerificadoId, setFormandoVerificadoId] =
    useState<string | null>(null)

  const usuarioId = session?.user.id ?? null

  const accessToken = session?.access_token ?? null
  const moderadorAtivo = !!usuarioId && moderador?.uid === usuarioId && moderador.ativo

  const [mfaLoading, setMfaLoading] = useState(true)
  const [mfaConfigurado, setMfaConfigurado] = useState(false)
  const [mfaVerificado, setMfaVerificado] = useState(false)
  const [mfaErro, setMfaErro] = useState(false)

  const [mfaTokenVerificado, setMfaTokenVerificado] =
    useState<string | null>(null)

  const [mfaRevisao, setMfaRevisao] = useState(0)

  useEffect(() => {
    let mounted = true

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      if (error) {
        console.error('Erro ao recuperar sessão:', error.message)
      }

      setSession(data.session)
      setLoading(false)
    }

    loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    async function checkAdmin() {
      setIsAdmin(false)
      setAdminVerificadoId(null)

      if (!usuarioId) {
        setAdminLoading(false)
        return
      }

      setAdminLoading(true)

      const { data, error } = await supabase.rpc('is_admin')

      if (!active) return

      if (error) {
        console.error(
          'Erro ao verificar administrador:',
          error.message
        )
      }

      setIsAdmin(!error && data === true)
      setAdminVerificadoId(usuarioId)
      setAdminLoading(false)
    }

    checkAdmin()

    return () => {
      active = false
    }
  }, [usuarioId])

  useEffect(() => {
    let ativo=true
    if(!usuarioId)return
    const uid=usuarioId
    async function carregar(){
      try{const {data,error}=await supabase.rpc('is_moderador');if(ativo)setModerador({uid,ativo:!error&&data===true})}
      catch{if(ativo)setModerador({uid,ativo:false})}
    }
    void carregar()
    window.addEventListener('focus',carregar)
    const timer=window.setInterval(carregar,60000)
    return()=>{ativo=false;window.removeEventListener('focus',carregar);window.clearInterval(timer)}
  },[usuarioId,accessToken])

  useEffect(() => {
    let active = true

    async function checkFormando() {
      setIsFormando(false)
      setFormandoId(null)
      setFormandoVerificadoId(null)

      if (!usuarioId || moderadorAtivo) {
        setFormandoVerificadoId(usuarioId)
        setFormandoLoading(false)
        return
      }

      setFormandoLoading(true)

      try {
        const { data, error } = await supabase.rpc('meu_formando_id')

        if (!active) return

        if (error) {
          throw error
        }

        if (typeof data === 'string' && data) {
          setIsFormando(true)
          setFormandoId(data)
        }
      } catch (error) {
        if (!active) return

        console.error('Erro ao verificar formando:', error)

        setIsFormando(false)
        setFormandoId(null)
      } finally {
        if (active) {
          setFormandoVerificadoId(usuarioId)
          setFormandoLoading(false)
        }
      }
    }

    checkFormando()

    return () => {
      active = false
    }
  }, [usuarioId, moderadorAtivo])

  useEffect(() => {
    let active = true

    async function checkMfa() {
      setMfaConfigurado(false)
      setMfaVerificado(false)
      setMfaErro(false)
      setMfaTokenVerificado(null)

      if (!accessToken) {
        setMfaLoading(false)
        return
      }

      setMfaLoading(true)

      try {
        const { data, error } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

        if (!active) return

        if (error) {
          throw error
        }

        setMfaConfigurado(data.nextLevel === 'aal2')
        setMfaVerificado(data.currentLevel === 'aal2')
      } catch (error) {
        if (!active) return

        console.error('Erro ao verificar MFA:', error)

        setMfaErro(true)
        setMfaConfigurado(false)
        setMfaVerificado(false)
      } finally {
        if (active) {
          setMfaTokenVerificado(accessToken)
          setMfaLoading(false)
        }
      }
    }

    checkMfa()

    return () => {
      active = false
    }
  }, [accessToken, mfaRevisao])

  function atualizarMfa() {
    setMfaLoading(true)
    setMfaRevisao((anterior) => anterior + 1)
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      throw error
    }
  }

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
        queryParams: {
          prompt: 'select_account',
        },
      },
    })

    if (error) {
      throw error
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      throw error
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,

        isModerador: moderadorAtivo,
        moderadorLoading: loading || (!!usuarioId && moderador?.uid!==usuarioId),
        isAdmin:
          !!usuarioId &&
          adminVerificadoId === usuarioId &&
          isAdmin,

        adminLoading:
          loading ||
          adminLoading ||
          adminVerificadoId !== usuarioId,

        isFormando:
          !!usuarioId &&
          formandoVerificadoId === usuarioId &&
          !moderadorAtivo &&
          isFormando,

        formandoId:
          usuarioId && formandoVerificadoId === usuarioId && !moderadorAtivo
            ? formandoId
            : null,

        formandoLoading:
          loading ||
          formandoLoading ||
          formandoVerificadoId !== usuarioId,

        mfaLoading:
          loading ||
          mfaLoading ||
          mfaTokenVerificado !== accessToken,

        mfaConfigurado:
          !!accessToken &&
          mfaTokenVerificado === accessToken &&
          !mfaLoading &&
          !mfaErro &&
          mfaConfigurado,

        mfaVerificado:
          !!accessToken &&
          mfaTokenVerificado === accessToken &&
          !mfaLoading &&
          !mfaErro &&
          mfaVerificado,

        mfaErro:
          !!accessToken &&
          mfaTokenVerificado === accessToken &&
          mfaErro,

        atualizarMfa,

        signIn,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
