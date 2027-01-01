import { CheckCircle2, Circle } from 'lucide-react'
import { requisitosSenha, TAMANHO_MINIMO_SENHA } from '../lib/validarSenha'

interface RequisitosSenhaProps {
  senha: string
}

export default function RequisitosSenha({
  senha,
}: RequisitosSenhaProps) {
  const requisitos = requisitosSenha(senha)

  const itens = [
    {
      texto: `Pelo menos ${TAMANHO_MINIMO_SENHA} caracteres`,
      atendido: requisitos.comprimento,
    },
    {
      texto: 'Uma letra minúscula',
      atendido: requisitos.minuscula,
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
    total === itens.length
      ? 'bg-green-500'
      : total >= 2
        ? 'bg-amber-500'
        : 'bg-red-500'

  return (
    <div className="mt-3 space-y-4">

      {/* Indicador de requisitos */}

      <div className="flex gap-1.5" aria-hidden="true">
        {itens.map((_, indice) => (
          <div
            key={indice}
            className={`h-1.5 flex-1 rounded-full
              transition-colors duration-300 ${
                total > indice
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
          : `${total} de ${itens.length} requisitos atendidos`}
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

    </div>
  )
}