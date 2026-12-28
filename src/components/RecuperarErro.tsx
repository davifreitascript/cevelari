import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { falhou: boolean }

export default class RecuperarErro extends Component<Props, State> {
  state: State = { falhou: false }

  static getDerivedStateFromError(): State {
    return { falhou: true }
  }

  componentDidCatch() {
    console.error('Não foi possível carregar esta página.')
  }

  render() {
    if (!this.state.falhou) return this.props.children

    return (
      <main className="flex min-h-screen items-center justify-center bg-[#111111] p-6 text-center text-white">
        <div role="alert" className="max-w-md space-y-4">
          <h1 className="font-serif text-2xl text-[#c5a46d]">Não foi possível abrir a página</h1>
          <p className="text-sm text-gray-300">Verifique sua conexão e tente novamente.</p>
          <button type="button" onClick={() => window.location.reload()} className="rounded-md bg-[#c5a46d] px-5 py-3 text-sm font-semibold text-[#111111]">
            Tentar novamente
          </button>
          <p><a className="text-sm text-[#c5a46d] underline" href="/">Voltar ao site</a></p>
        </div>
      </main>
    )
  }
}
