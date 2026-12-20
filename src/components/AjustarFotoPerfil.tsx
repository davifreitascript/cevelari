import './CadastroFields.css'
import { useId, useRef, useState } from 'react'
import { Camera, Check, ImagePlus, Move, ZoomIn } from 'lucide-react'
import { useFotoPreview } from '../hooks/useFotoPreview'

import { ajusteInicial as padrao, enquadramento, type Ajuste } from '../lib/recorteFoto'

const limite = 5 * 1024 * 1024
const clamp = (valor: number) => Math.max(0, Math.min(100, valor))

function Editor({ src, inicial, onConfirmar, onCancelar, disabled }: {
  src: string
  inicial: Ajuste
  onConfirmar: (arquivo: File, ajuste: Ajuste) => void
  onCancelar: () => void
  disabled?: boolean
}) {
  const [ajuste, setAjuste] = useState(inicial)
  const [tamanho, setTamanho] = useState<{ w: number; h: number } | null>(null)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const img = useRef<HTMLImageElement>(null)
  const arraste = useRef<{ pointer: number; x: number; y: number; ajuste: Ajuste } | null>(null)
  const recorte = tamanho ? enquadramento(tamanho.w, tamanho.h, ajuste) : null
  const bloqueado = disabled || salvando

  async function aplicar() {
    if (!img.current || !recorte || bloqueado) return
    setSalvando(true)
    setErro('')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 800
      canvas.height = 1000
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img.current, recorte.x, recorte.y, recorte.w, recorte.h, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .9))
      if (!blob || blob.size === 0 || blob.size > limite) throw new Error()
      onConfirmar(new File([blob], 'foto-perfil.jpg', { type: 'image/jpeg' }), ajuste)
    } catch {
      setErro('Não foi possível ajustar a fotografia. Tente outra imagem.')
      setSalvando(false)
    }
  }

  return (
    <div className="cv-photo-editor">
      <div className="cv-photo-frame" aria-label="Prévia do recorte da foto"
        onPointerDown={e => {
          if (bloqueado || !recorte || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
          arraste.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, ajuste }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e => {
          const inicio = arraste.current
          if (!inicio || inicio.pointer !== e.pointerId || !recorte || !tamanho || bloqueado) return
          const caixa = e.currentTarget.getBoundingClientRect()
          const dx = (e.clientX - inicio.x) / caixa.width * recorte.w
          const dy = (e.clientY - inicio.y) / caixa.height * recorte.h
          setAjuste(atual => ({
            ...atual,
            x: tamanho.w > recorte.w ? clamp(inicio.ajuste.x - dx / (tamanho.w - recorte.w) * 100) : 50,
            y: tamanho.h > recorte.h ? clamp(inicio.ajuste.y - dy / (tamanho.h - recorte.h) * 100) : 50,
          }))
        }}
        onPointerUp={() => { arraste.current = null }}
        onPointerCancel={() => { arraste.current = null }}
        onLostPointerCapture={() => { arraste.current = null }}>
        <img ref={img} src={src} alt="Fotografia a ser ajustada" draggable={false}
          style={recorte && tamanho ? {
            width: `${tamanho.w / recorte.w * 100}%`,
            height: `${tamanho.h / recorte.h * 100}%`,
            left: `${-recorte.x / recorte.w * 100}%`,
            top: `${-recorte.y / recorte.h * 100}%`,
            visibility: 'visible',
          } : { visibility: 'hidden' }}
          onLoad={e => { setTamanho({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }); setErro('') }}
          onError={() => { setTamanho(null); setErro('A imagem não pode ser aberta. Escolha outro arquivo.') }} />
        {!tamanho && !erro && <span className="cv-photo-loading">Carregando imagem…</span>}
        {recorte && <span className="cv-photo-grid" aria-hidden="true" />}
      </div>
      <div className="cv-photo-controls">
        <p className="cv-photo-title"><Move size={17} aria-hidden="true" /> Enquadre sua foto</p>
        <p className="cv-photo-help">Arraste a imagem dentro da prévia ou utilize os controles para ajustar o recorte.</p>
        <fieldset disabled={bloqueado || !tamanho}>
          <label className="cv-photo-range">
            <span><ZoomIn size={16} aria-hidden="true" /> Zoom <strong>{Math.round(ajuste.zoom * 100)}%</strong></span>
            <input type="range" min={1} max={3} step={.05} value={ajuste.zoom}
              onChange={e => setAjuste(a => ({ ...a, zoom: Number(e.target.value) }))} />
          </label>
          <label className="cv-photo-range">
            <span>Posição horizontal</span>
            <input type="range" min={0} max={100} value={ajuste.x}
              disabled={!recorte || !tamanho || tamanho.w - recorte.w < .1}
              onChange={e => setAjuste(a => ({ ...a, x: Number(e.target.value) }))} />
          </label>
          <label className="cv-photo-range">
            <span>Posição vertical</span>
            <input type="range" min={0} max={100} value={ajuste.y}
              disabled={!recorte || !tamanho || tamanho.h - recorte.h < .1}
              onChange={e => setAjuste(a => ({ ...a, y: Number(e.target.value) }))} />
          </label>
          <button type="button" onClick={() => setAjuste(padrao)} className="cv-photo-reset">Restaurar enquadramento</button>
        </fieldset>
        {erro && <p role="alert" className="cv-photo-error">{erro}</p>}
        <div className="cv-photo-buttons">
          <button type="button" disabled={bloqueado || !tamanho} className="cv-photo-primary" onClick={() => void aplicar()}>
            <Check size={17} aria-hidden="true" /> {salvando ? 'Aplicando…' : 'Aplicar recorte'}
          </button>
          <button type="button" disabled={bloqueado} className="cv-photo-secondary" onClick={onCancelar}>Cancelar</button>
        </div>
      </div>
    </div>
  )
}

export default function AjustarFotoPerfil({ onFoto, onEditando, disabled }: {
  onFoto: (arquivo: File | null) => void
  onEditando: (editando: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  const fonte = useFotoPreview()
  const final = useFotoPreview()
  const [original, setOriginal] = useState<{ arquivo: File; ajuste: Ajuste } | null>(null)
  const [inicial, setInicial] = useState(padrao)
  const [erro, setErro] = useState('')

  function abrir(arquivo: File, ajuste: Ajuste) {
    setInicial(ajuste)
    fonte.selecionar(arquivo)
    onEditando(true)
    setErro('')
  }

  function fechar() {
    fonte.selecionar(null)
    onEditando(false)
  }

  return (
    <section className="cv-photo" aria-labelledby={id + '-titulo'}>
      <h3 id={id + '-titulo'} className="cv-photo-title">Foto de perfil</h3>
      <p className="cv-photo-help">Escolha uma imagem e ajuste o enquadramento para o seu perfil público.</p>
      {fonte.arquivo && fonte.preview ? (
        <Editor key={fonte.preview} src={fonte.preview} inicial={inicial} disabled={disabled} onCancelar={fechar}
          onConfirmar={(arquivo, ajuste) => {
            if (!fonte.arquivo) return
            setOriginal({ arquivo: fonte.arquivo, ajuste })
            final.selecionar(arquivo)
            onFoto(arquivo)
            fechar()
          }} />
      ) : (
        <div className="cv-photo-upload">
          {final.preview
            ? <img className="cv-photo-thumbnail" src={final.preview} alt="Foto de perfil ajustada" />
            : <div className="cv-photo-placeholder"><Camera size={27} strokeWidth={1.5} aria-hidden="true" /></div>}
          <div>
            <strong>{final.preview ? 'Foto pronta' : 'Adicione sua fotografia'}</strong>
            <p className="cv-photo-help">JPG, PNG ou WebP · até 5 MB</p>
            <div className="cv-photo-buttons">
              <label className={'cv-photo-primary cv-photo-file' + (disabled ? ' cv-photo-disabled' : '')}>
                <ImagePlus size={17} aria-hidden="true" />
                {final.preview ? 'Trocar foto' : 'Escolher foto'}
                <input type="file" disabled={disabled} accept="image/jpeg,image/png,image/webp"
                  onChange={e => {
                    const arquivo = e.target.files?.[0]
                    e.target.value = ''
                    if (!arquivo) return
                    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
                      setErro('Utilize uma imagem JPG, PNG ou WebP.')
                      return
                    }
                    if (arquivo.size === 0 || arquivo.size > limite) {
                      setErro('A imagem deve ter até 5 MB e não pode estar vazia.')
                      return
                    }
                    abrir(arquivo, padrao)
                  }} />
              </label>
              {original && <button type="button" className="cv-photo-secondary" disabled={disabled} onClick={() => abrir(original.arquivo, original.ajuste)}>Ajustar foto</button>}
            </div>
          </div>
        </div>
      )}
      {erro && <p role="alert" className="cv-photo-error">{erro}</p>}
    </section>
  )
}
