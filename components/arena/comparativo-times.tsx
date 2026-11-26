'use client'

import { useEffect, useState } from 'react'
import { request } from './api'
import type { Statistics } from './estatisticas-time'

type Team = { id_time: number; nome: string; cidade?: string | null }

const metrics = [
  ['vitorias', 'Vitórias'],
  ['saldo', 'Saldo de gols/pontos'],
  ['aproveitamento', 'Aproveitamento'],
  ['partidas', 'Partidas encerradas com resultado'],
] as const

const percentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 })

function ComparisonTable({ teams }: { teams: [Team, Team] }) {
  const [statistics, setStatistics] = useState<Statistics[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [first, second] = teams

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([first.id_time, second.id_time].map(id =>
      request<Statistics>(`times/${id}/estatisticas`, { signal: controller.signal }),
    )).then(data => {
      if (!controller.signal.aborted) setStatistics(data)
    }).catch(err => {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar o comparativo.')
      }
    })
    return () => controller.abort()
  }, [first.id_time, second.id_time, attempt])

  if (error) return <div role="alert" className="mt-4 text-sm text-red-800">
    <p>{error}</p>
    <button type="button" className="arena-secondary mt-2" onClick={() => {
      setError('')
      setAttempt(value => value + 1)
    }}>Tentar novamente</button>
  </div>

  if (!statistics) return <p role="status" className="mt-4 text-sm">Carregando comparativo...</p>

  return <>
    <div className="mt-5 overflow-x-auto">
      <table className="w-full text-left text-sm" aria-labelledby="comparativo-times-title">
        <thead className="bg-[#f1f2eb]">
          <tr>
            <th scope="col" className="p-3">Estatística</th>
            <th scope="col" className="break-words p-3">{first.nome}</th>
            <th scope="col" className="break-words p-3">{second.nome}</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map(([key, label]) => <tr key={key} className="border-b border-[#e5e7dd]">
            <th scope="row" className="p-3 font-semibold">{label}</th>
            {statistics.map((team, index) => {
              const value = team[key]
              return <td key={teams[index].id_time} className="p-3 tabular-nums">
                {value == null ? '—' : key === 'aproveitamento' ? percentage.format(value / 100) : value}
              </td>
            })}
          </tr>)}
        </tbody>
      </table>
    </div>
    {statistics.some(team => team.aproveitamento == null) && (
      <p className="mt-3 text-sm text-[#747b70]">Aproveitamento indisponível quando o esporte está sem regra de pontuação válida.</p>
    )}
  </>
}

export function TeamComparison({ teams }: { teams: Team[] }) {
  const [firstId, setFirstId] = useState('')
  const [secondId, setSecondId] = useState('')
  const first = teams.find(team => String(team.id_time) === firstId)
  const second = teams.find(team => String(team.id_time) === secondId)

  return <section className="mt-8 border-t border-[#e5e7dd] pt-6" aria-labelledby="comparativo-times-title">
    <h3 id="comparativo-times-title" className="font-display text-2xl font-bold">Comparativo de times</h3>
    <p className="mt-2 text-sm text-[#747b70]">Compare as estatísticas globais de dois participantes, considerando os resultados de todos os campeonatos.</p>
    {teams.length < 2 ? (
      <p className="mt-4 text-sm">O campeonato precisa ter pelo menos dois times inscritos para permitir a comparação.</p>
    ) : (
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {([
          ['Primeiro time', first, second, setFirstId],
          ['Segundo time', second, first, setSecondId],
        ] as const).map(([label, selected, other, select]) => (
          <label key={label} className="grid gap-2 text-sm font-semibold">
            {label}
            <select className="arena-input" value={selected?.id_time ?? ''} onChange={event => select(event.target.value)}>
              <option value="">Selecione um time</option>
              {teams.map(team => (
                <option key={team.id_time} value={team.id_time} disabled={team.id_time === other?.id_time}>
                  {team.cidade ? `${team.nome} · ${team.cidade}` : team.nome}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    )}
    {first && second && first.id_time !== second.id_time && (
      <ComparisonTable key={`${first.id_time}-${second.id_time}`} teams={[first, second]} />
    )}
  </section>
}
