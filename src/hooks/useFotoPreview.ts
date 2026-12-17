import { useEffect, useRef, useState } from 'react'

export function useFotoPreview() {
  const urlAtual = useRef('')
  const [selecao, setSelecao] = useState<{ arquivo: File | null; preview: string }>({
    arquivo: null,
    preview: '',
  })

  function selecionar(arquivo: File | null) {
    const anterior = urlAtual.current
    const preview = arquivo ? URL.createObjectURL(arquivo) : ''
    urlAtual.current = preview
    if (anterior) URL.revokeObjectURL(anterior)
    setSelecao({ arquivo, preview })
  }

  useEffect(() => () => {
    if (urlAtual.current) URL.revokeObjectURL(urlAtual.current)
    urlAtual.current = ''
  }, [])

  return { ...selecao, selecionar }
}
