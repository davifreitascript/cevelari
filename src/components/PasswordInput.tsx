import { useState, type ComponentProps } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type PasswordInputProps = Omit<
  ComponentProps<'input'>,
  'type'
>

export default function PasswordInput({
  className = '',
  disabled,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        disabled={disabled}
        className={`w-full bg-[#222222] border border-gray-700 text-white pl-4 pr-12 py-3 outline-none focus:border-[#c5a46d] transition ${className}`}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
        data-tooltip={visible ? 'Ocultar senha' : 'Mostrar senha'}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#c5a46d] transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {visible ? (
          <EyeOff size={19} strokeWidth={1.5} />
        ) : (
          <Eye size={19} strokeWidth={1.5} />
        )}
      </button>
    </div>
  )
}