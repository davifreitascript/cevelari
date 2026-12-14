import { CheckCircle2, Circle } from 'lucide-react'
import { requisitosSenha } from '../lib/validarSenha'

interface RequisitosSenhaProps {
  senha: string
}

export default function RequisitosSenha({
  senha,
}: RequisitosSenhaProps) {
  const requisitos = requisitosSenha(senha)

  const itens = [
    {
      texto: 'Pelo menos 8 caracteres',
      atendido: requisitos.comprimento,
    },
    {
      texto: 'Uma letra maiúscula',
      atendido: requisitos.maiuscula,
    },
    {
      texto: 'Um número',
      atendido: requisitos.numero,
    },
    {
      texto: 'Um caractere especial',
      atendido: requisitos.especial,
    },
  ]

  const total = itens.filter(
    (item) => item.atendido
  ).length

  const valida = total === itens.length

  const corBarra =
    total === 4
      ? 'bg-green-500'
      : total >= 2
        ? 'bg-amber-500'
        : 'bg-red-500'

  return (
    <div className="mt-3 space-y-4">

      {/* Indicador de requisitos */}

      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((nivel) => (
          <div
            key={nivel}
            className={`h-1.5 flex-1 rounded-full
              transition-colors duration-300 ${
                total >= nivel
                  ? corBarra
                  : 'bg-gray-400/20'
              }`}
          />
        ))}
      </div>

      <p
        aria-live="polite"
        className={`text-xs ${
          valida
            ? 'text-green-500'
            : 'text-gray-500'
        }`}
      >
        {valida
          ? 'Todos os requisitos atendidos'
          : `${total} de 4 requisitos atendidos`}
      </p>

      {/* Requisitos obrigatórios */}

      <ul className="space-y-2">
        {itens.map((item) => {
          const Icone = item.atendido
            ? CheckCircle2
            : Circle

          return (
            <li
              key={item.texto}
              className={`flex items-center gap-2
                text-xs transition-colors duration-300 ${
                  item.atendido
                    ? 'text-green-500'
                    : 'text-gray-500'
                }`}
            >
              <Icone size={15} aria-hidden="true" />

              <span className="sr-only">
                {item.atendido
                  ? 'Atendido: '
                  : 'Pendente: '}
              </span>

              {item.texto}
            </li>
          )
        })}
      </ul>

      {/* Recomendação adicional */}

      <div className="border-t border-gray-400/20 pt-3">
        <p
          className={`text-xs leading-relaxed ${
            requisitos.comprimentoRecomendado
              ? 'text-green-500'
              : 'text-gray-500'
          }`}
        >
          {requisitos.comprimentoRecomendado
            ? 'Comprimento recomendado atingido.'
            : 'Para maior segurança, recomendamos uma senha com 12 caracteres ou mais.'}
        </p>
      </div>

    </div>
  )
}