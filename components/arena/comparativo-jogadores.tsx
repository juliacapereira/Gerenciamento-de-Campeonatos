'use client'

// US28 - Comparativo de jogadores.
// Página /jogadores/comparar: o usuário escolhe dois atletas e vê as principais
// métricas lado a lado (tabela com barras). Usa os dados da US24:
// GET /api/jogadores/:id/estatisticas (não precisa de rota nova no backend).

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, Scale } from 'lucide-react'
import { Footer, Header } from './arena-home'
import { request } from './api'
import type { Estatisticas, Numeros } from './estatisticas'

type JogadorLista = { id_jogador: number; nome: string; posicao?: string | null }

type Metrica = {
  chave: string
  rotulo: string
  // 'maior' = quem tem mais é melhor; 'menor' = quem tem menos é melhor
  melhor: 'maior' | 'menor'
  valor: (n: Numeros) => number
  formatar?: (v: number) => string
}

const decimal = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const METRICAS: Metrica[] = [
  { chave: 'gols', rotulo: 'Gols / pontos', melhor: 'maior', valor: n => n.gols },
  { chave: 'partidas', rotulo: 'Partidas jogadas', melhor: 'maior', valor: n => n.partidas },
  {
    chave: 'media',
    rotulo: 'Gols / pontos por partida',
    melhor: 'maior',
    valor: n => (n.partidas > 0 ? n.gols / n.partidas : 0),
    formatar: decimal,
  },
  { chave: 'amarelos', rotulo: 'Cartões amarelos', melhor: 'menor', valor: n => n.cartoes_amarelos },
  { chave: 'vermelhos', rotulo: 'Cartões vermelhos', melhor: 'menor', valor: n => n.cartoes_vermelhos },
]

function Tabela({ a, b }: { a: Estatisticas; b: Estatisticas }) {
  const lados = [a, b]

  return (
    <div className="mt-6 overflow-x-auto rounded-xl border border-[#e5e7dd] bg-white">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Comparativo entre {a.jogador.nome} e {b.jogador.nome}
        </caption>
        <thead className="bg-[#f1f2eb]">
          <tr>
            <th scope="col" className="p-3">Estatística</th>
            {lados.map(l => (
              <th key={l.jogador.id_jogador} scope="col" className="break-words p-3">
                <Link href={`/jogadores/${l.jogador.id_jogador}`} className="underline-offset-2 hover:underline">
                  {l.jogador.nome}
                </Link>
                {l.jogador.posicao && (
                  <span className="block text-xs font-normal text-[#747b70]">{l.jogador.posicao}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {METRICAS.map(m => {
            const valores = lados.map(l => m.valor(l.total))
            const max = Math.max(...valores, 0)
            const empate = valores[0] === valores[1]
            const vencedor = empate
              ? -1
              : m.melhor === 'maior'
                ? valores[0] > valores[1] ? 0 : 1
                : valores[0] < valores[1] ? 0 : 1

            return (
              <tr key={m.chave} className="border-t border-[#e5e7dd]">
                <th scope="row" className="p-3 font-semibold">{m.rotulo}</th>
                {valores.map((v, i) => (
                  <td key={lados[i].jogador.id_jogador} className="p-3 align-middle tabular-nums">
                    <div className="flex items-center gap-2">
                      <span className={i === vencedor ? 'font-extrabold text-[#2f5d1f]' : ''}>
                        {m.formatar ? m.formatar(v) : v}
                      </span>
                      {i === vencedor && (
                        <span className="rounded-full bg-[#e6f4c3] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2f5d1f]">
                          melhor
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-[#eceee4]" aria-hidden="true">
                      <div
                        className={`h-full rounded-full ${i === vencedor ? 'bg-[#829b43]' : 'bg-[#b9c0aa]'}`}
                        style={{ width: max > 0 ? `${Math.round((v / max) * 100)}%` : '0%' }}
                      />
                    </div>
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Resultado({ idA, idB }: { idA: string; idB: string }) {
  const [dados, setDados] = useState<[Estatisticas, Estatisticas] | null>(null)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let cancelado = false
    setDados(null)
    setErro('')

    Promise.all([
      request<Estatisticas>(`jogadores/${idA}/estatisticas`),
      request<Estatisticas>(`jogadores/${idB}/estatisticas`),
    ])
      .then(([a, b]) => { if (!cancelado) setDados([a, b]) })
      .catch(e => {
        if (!cancelado) setErro(e instanceof Error ? e.message : 'Erro ao carregar o comparativo.')
      })

    return () => { cancelado = true }
  }, [idA, idB, tentativa])

  if (erro) {
    return (
      <div role="alert" className="arena-empty mt-6">
        <p>{erro}</p>
        <button type="button" className="arena-secondary mt-3" onClick={() => setTentativa(v => v + 1)}>
          Tentar novamente
        </button>
      </div>
    )
  }

  if (!dados) return <p role="status" className="arena-empty mt-6">Carregando comparativo...</p>

  return (
    <>
      <Tabela a={dados[0]} b={dados[1]} />
      <p className="mt-3 text-xs text-[#747b70]">
        Números somados de todos os campeonatos, já com as correções feitas pelo administrador.
        As partidas jogadas são estimadas pelo sistema (ainda não há escalação por jogo).
      </p>
    </>
  )
}

export function PlayerComparison() {
  const [jogadores, setJogadores] = useState<JogadorLista[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [idA, setIdA] = useState('')
  const [idB, setIdB] = useState('')

  useEffect(() => {
    request<JogadorLista[]>('jogadores')
      .then(setJogadores)
      .catch(e => setErro(e instanceof Error ? e.message : 'Erro ao carregar jogadores.'))
      .finally(() => setCarregando(false))
  }, [])

  return (
    <>
      <Header />
      <main className="section-wrap min-h-[70vh] py-10 sm:py-14">
        <Link href="/jogadores" className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-[#556050]">
          <ArrowLeft className="size-4" />
          Voltar para jogadores
        </Link>

        <div className="mb-6 flex items-center gap-3">
          <Scale aria-hidden="true" className="size-8 text-[#829b43]" />
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">Comparar jogadores</h1>
            <p className="mt-1 text-sm text-[#747b70]">
              Escolha dois atletas para ver quem tem o melhor desempenho.
            </p>
          </div>
        </div>

        {carregando ? (
          <p role="status" className="arena-empty">Carregando jogadores...</p>
        ) : erro ? (
          <p role="alert" className="arena-empty">{erro}</p>
        ) : jogadores.length < 2 ? (
          <p className="arena-empty">É preciso ter pelo menos dois jogadores cadastrados para comparar.</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ['Primeiro jogador', idA, idB, setIdA],
                ['Segundo jogador', idB, idA, setIdB],
              ] as const).map(([rotulo, valor, outro, definir]) => (
                <label key={rotulo} className="grid gap-2 text-sm font-semibold">
                  {rotulo}
                  <select className="arena-input" value={valor} onChange={e => definir(e.target.value)}>
                    <option value="">Selecione um jogador</option>
                    {jogadores.map(j => (
                      <option key={j.id_jogador} value={j.id_jogador} disabled={String(j.id_jogador) === outro}>
                        {j.posicao ? `${j.nome} · ${j.posicao}` : j.nome}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            {idA && idB && idA !== idB ? (
              <Resultado key={`${idA}-${idB}`} idA={idA} idB={idB} />
            ) : (
              <p className="arena-empty mt-6">Selecione os dois jogadores para ver a comparação.</p>
            )}
          </>
        )}
      </main>
      <Footer />
    </>
  )
}