import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Moon, Sun } from 'lucide-react'

const key = 'celevari.tema'
const root = document.documentElement

function readTheme() {
  try { return localStorage.getItem(key) !== 'dark' }
  catch { return true }
}

function apply(light: boolean) {
  root.dataset.theme = light ? 'light' : 'dark'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f7f6f3' : '#171614')
}

apply(readTheme())

function reveal(button: HTMLButtonElement, update: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }

  const box = button.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  root.style.setProperty('--theme-origin', x + 'px ' + y + 'px')
  root.style.setProperty('--theme-radius', Math.ceil(radius) + 'px')
  root.classList.add('cv-reveal')
  const transition = document.startViewTransition(() => flushSync(update))
  void transition.finished.finally(() => {
    root.classList.remove('cv-reveal')
    root.style.removeProperty('--theme-origin')
    root.style.removeProperty('--theme-radius')
  })
}

export default function ThemeToggle({ sidebar = false }: { sidebar?: boolean } = {}) {
  const [light, setLight] = useState(root.dataset.theme === 'light')
  useEffect(() => {
    function sync() {
      const value = readTheme()
      apply(value)
      setLight(value)
    }
    const syncLocal = () => setLight(root.dataset.theme === 'light')
    window.addEventListener('storage', sync)
    window.addEventListener('celevari:tema', syncLocal)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('celevari:tema', syncLocal)
    }
  }, [])
  const label = light ? 'Usar tema escuro' : 'Usar tema claro'
  return (
    <button type="button" aria-label={label} data-tooltip={label}
      className={sidebar ? "cv-theme cv-sidebar-item cv-sidebar-theme" : "cv-theme ml-auto mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-[#c5a46d] transition-colors hover:bg-[#c5a46d]/10 focus-visible:outline-2 focus-visible:outline-[#a1844f]"}
      onClick={event => reveal(event.currentTarget, () => {
        apply(!light)
        setLight(!light)
        window.dispatchEvent(new Event('celevari:tema'))
        try { localStorage.setItem(key, light ? 'dark' : 'light') }
        catch { /* Preferência válida apenas nesta página. */ }
      })}>
      {light ? <Moon size={19} aria-hidden /> : <Sun size={19} aria-hidden />}
      {sidebar && <span>{light ? "Tema escuro" : "Tema claro"}</span>}
    </button>
  )
}
