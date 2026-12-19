import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const key = 'celevari.tema'
const root = document.documentElement

function readTheme() {
  try { return localStorage.getItem(key) === 'light' }
  catch { return false }
}

function apply(light: boolean) {
  root.dataset.theme = light ? 'light' : 'dark'
}

apply(readTheme())

export default function ThemeToggle() {
  const [light, setLight] = useState(root.dataset.theme === 'light')
  useEffect(() => {
    function sync() {
      const value = readTheme()
      apply(value)
      setLight(value)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const label = light ? 'Usar tema escuro' : 'Usar tema claro'
  return (
    <button type="button" aria-label={label} title={label}
      className="cv-theme ml-auto mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-[#c5a46d] transition-colors hover:bg-[#c5a46d]/10 focus-visible:outline-2 focus-visible:outline-[#a1844f]"
      onClick={() => {
        apply(!light)
        setLight(!light)
        try { localStorage.setItem(key, light ? 'dark' : 'light') }
        catch { /* Preferência válida apenas nesta página. */ }
      }}>
      {light ? <Moon size={19} aria-hidden /> : <Sun size={19} aria-hidden />}
    </button>
  )
}
