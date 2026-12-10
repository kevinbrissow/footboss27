import {
  campeonatoDo,
  classificacaoDe,
  COPA_ID,
  momentoDaData,
  nomeDaData,
  textoDaData,
  partidasDaRodada,
  temporadaEncerrada,
  type EstadoJogo,
  type Partida,
} from '@footboss/engine';
import { FastForward, Play, Trophy } from 'lucide-react';
import { useState } from 'react';
import { AvisoDescanso } from '../../components/AvisoDescanso';
import { Escudo } from '../../components/Escudo';
import { NumerosDoJogo } from '../../components/NumerosDoJogo';
import { numero } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';
import { Calendario } from './Calendario';
import { Noticias } from './Noticias';

export function AbaRodada() {
  const estado = useJogo((s) => s.estado)!;
  const { jogarRodada, encerrarTemporada, comecarRodada } = useJogo();
  const [simulando, setSimulando] = useState(false);
  const [qtdSimular, setQtdSimular] = useState(3);
  const online = useJogo((s) => s.online);
  const pronto = useJogo((s) => !!s.online && !!s.sala?.prontos.includes(s.online.meu));
  const meuId = useTecnico().clubeId;
  const camp = campeonatoDo(estado, meuId)!;
  const encerrada = temporadaEncerrada(estado);

  const doMeu = (p: Partida) => p.mandanteId === meuId || p.visitanteId === meuId;
  const proxima = partidasDaRodada(estado, estado.rodadaAtual).find(doMeu);
  const ehCopa = momentoDaData(estado, estado.rodadaAtual).tipo === 'copa';
  const ultimaRodada = estado.rodadaAtual - 1;
  const daUltima = ultimaRodada > 0 ? partidasDaRodada(estado, ultimaRodada) : [];
  const meuJogo = daUltima.find(doMeu);
  const grupo = meuJogo?.campeonatoId ?? (daUltima.some((p) => p.campeonatoId === camp.id) ? camp.id : COPA_ID);
  const resultados = daUltima.filter((p) => p.campeonatoId === grupo);

  /** Simula `qtd` rodadas do campeonato (as datas de copa no meio também são jogadas); 0 = até o fim. */
  const simular = async (qtd: number) => {
    setSimulando(true);
    // Uma data por frame, para a interface não travar.
    // Para se o técnico for demitido no caminho.
    const atual = () => useJogo.getState().estado!;
    const empregados = () => atual().tecnicos.filter((t) => !t.demissao).length;
    const antes = empregados();
    let rodadas = 0;
    while (!temporadaEncerrada(atual()) && empregados() === antes && (qtd === 0 || rodadas < qtd)) {
      if (momentoDaData(atual(), atual().rodadaAtual).tipo !== 'copa') rodadas++;
      await jogarRodada();
      await new Promise((r) => requestAnimationFrame(r));
    }
    setSimulando(false);
  };

  if (encerrada) {
    return (
      <div className="aba-rodada">
        <div className="coluna">
          <FimDeTemporada estado={estado} onProxima={encerrarTemporada} />
        </div>
        <Calendario estado={estado} />
        <Noticias estado={estado} />
      </div>
    );
  }

  return (
    <div className="aba-rodada">
      <div className="coluna">
        <div className="cartao proximo-jogo">
          <h2>
            Próximo jogo · {nomeDaData(estado, estado.rodadaAtual)}
            <small className="data-jogo"> · {textoDaData(estado, estado.rodadaAtual)}</small>
          </h2>
          {proxima ? (
            <>
              <Confronto estado={estado} partida={proxima} />
              <AvisoDescanso estado={estado} clubeId={meuId} data={estado.rodadaAtual} />
            </>
          ) : (
            <p>{ehCopa ? 'Seu clube não joga nesta data da Copa do Brasil.' : 'Seu clube folga nesta rodada.'}</p>
          )}
          <div className="acoes">
            <button className="botao primario grande" disabled={simulando || pronto} onClick={() => void comecarRodada()}>
              <Play size={22} />{' '}
              {pronto ? 'PRONTO ✓ ESPERANDO OS OUTROS' : ehCopa ? (proxima ? 'JOGAR PELA COPA' : 'AVANÇAR DATA') : 'JOGAR RODADA'}
            </button>
            {!online && (
              <div className="simular">
                <select value={qtdSimular} disabled={simulando} onChange={(e) => setQtdSimular(Number(e.target.value))}>
                  {[1, 2, 3, 5, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'rodada' : 'rodadas'}
                    </option>
                  ))}
                  <option value={0}>Até o fim</option>
                </select>
                <button className="botao" disabled={simulando} onClick={() => void simular(qtdSimular)}>
                  <FastForward size={20} /> {simulando ? 'Simulando…' : 'Simular'}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="cartao resultados">
          <h2>{resultados.length ? `Resultados · ${nomeDaData(estado, ultimaRodada)}` : 'Resultados'}</h2>
          {meuJogo && <Sumula estado={estado} partida={meuJogo} />}
          <ul className="lista-jogos">
            {resultados.map((p) => (
              <li key={p.id} className={p === meuJogo ? 'destaque' : ''}>
                <Placar estado={estado} partida={p} />
              </li>
            ))}
            {resultados.length === 0 && <li className="vazio">Nenhum jogo disputado ainda.</li>}
          </ul>
        </div>
      </div>
      <Calendario estado={estado} />
      <Noticias estado={estado} />
    </div>
  );
}

function Confronto({ estado, partida }: { estado: EstadoJogo; partida: Partida }) {
  const m = estado.clubes[partida.mandanteId]!;
  const v = estado.clubes[partida.visitanteId]!;
  const momento = (id: string) => {
    const tabela = classificacaoDe(estado, campeonatoDo(estado, id)!.id);
    const i = tabela.findIndex((l) => l.clubeId === id);
    return { posicao: i + 1, linha: tabela[i] };
  };
  const vantagem = partida.copa?.jogo === 2 ? idaDe(estado, partida) : undefined;
  return (
    <div className="confronto">
      {[m, v].map((c, k) => {
        const { posicao, linha } = momento(c.id);
        return (
          <div key={c.id} style={{ gridColumn: k === 0 ? 1 : 3 }}>
            <Escudo clube={c} tamanho={96} />
            <strong>{c.nome}</strong>
            <span className="momento">
              {linha && linha.jogos > 0 ? `${posicao}º lugar · ${linha.pontos} pts` : 'Estreia na temporada'}
            </span>
            {linha && linha.ultimos.length > 0 && (
              <span className="ultimos">
                {linha.ultimos.map((r, i) => (
                  <span key={i} className={`r-${r}`}>
                    {r}
                  </span>
                ))}
              </span>
            )}
            <span className="momento tecnico">Téc. {c.tecnico}</span>
          </div>
        );
      })}
      <span className="x">×</span>
      <small>
        {partida.copa && <strong>{nomeDaData(estado, partida.rodada)} · </strong>}
        {m.estadio} · capacidade {numero(m.capacidade)}
        {vantagem && (
          <>
            {' '}
            · Ida: {vantagem.golsVisitante} × {vantagem.golsMandante}
          </>
        )}
        {partida.copa &&
          !vantagem &&
          partida.copa.jogo === 1 &&
          !estado.copa?.fases[partida.copa.fase]?.idaEVolta &&
          ' · Jogo único: empate leva aos pênaltis'}
      </small>
    </div>
  );
}

function Placar({ estado, partida }: { estado: EstadoJogo; partida: Partida }) {
  const m = estado.clubes[partida.mandanteId]!;
  const v = estado.clubes[partida.visitanteId]!;
  return (
    <div className="placar">
      <span className="nome direita">{m.nome}</span>
      <Escudo clube={m} tamanho={24} />
      <strong>
        {partida.golsMandante} × {partida.golsVisitante}
      </strong>
      <Escudo clube={v} tamanho={24} />
      <span className="nome">{v.nome}</span>
      {partida.penaltis && (
        <small className="extra-placar">
          pên. {partida.penaltis[0]} × {partida.penaltis[1]}
        </small>
      )}
    </div>
  );
}

/** Jogo de ida de um confronto de copa. */
function idaDe(estado: EstadoJogo, volta: Partida): Partida | undefined {
  const c = estado.copa?.fases[volta.copa!.fase]?.confrontos.find((x) => x.partidas.includes(volta.id));
  const ida = c && estado.partidas.find((p) => p.id === c.partidas[0]);
  return ida && ida.golsMandante !== null ? ida : undefined;
}

const ICONE = { gol: '⚽', amarelo: '🟨', vermelho: '🟥', lesao: '✚', substituicao: '🔄' } as const;

function Sumula({ estado, partida }: { estado: EstadoJogo; partida: Partida }) {
  return (
    <div className="sumula">
      <Placar estado={estado} partida={partida} />
      <small>Público: {numero(partida.publico ?? 0)}</small>
      {partida.stats && <NumerosDoJogo mandante={partida.stats[0]} visitante={partida.stats[1]} />}
      <ul>
        {partida.eventos.map((e, i) => (
          <li key={i} className={e.clubeId === partida.mandanteId ? 'casa' : 'fora'}>
            <span>
              {e.minuto}'{e.acrescimo ? `+${e.acrescimo}` : ''}
            </span>{' '}
            {ICONE[e.tipo]} {estado.jogadores[e.jogadorId]?.nome ?? '—'}
            {e.tipo === 'substituicao' && e.outroJogadorId && (
              <small className="saiu"> (sai {estado.jogadores[e.outroJogadorId]?.nome})</small>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FimDeTemporada({ estado, onProxima }: { estado: EstadoJogo; onProxima: () => Promise<void> }) {
  const meuId = useTecnico().clubeId;
  const online = useJogo((s) => s.online);
  const camp = campeonatoDo(estado, meuId)!;
  const tabela = classificacaoDe(estado, camp.id);
  const posicao = tabela.findIndex((l) => l.clubeId === meuId) + 1;
  const sobe = posicao <= camp.acessos;
  const cai = posicao > tabela.length - camp.rebaixamentos;

  return (
    <div className="cartao fim-temporada">
      <Trophy size={64} />
      <h2>Fim da temporada {estado.ano}</h2>
      <p className="destaque-texto">
        Seu clube terminou em <strong>{posicao}º lugar</strong>
        {posicao === 1 && ' — CAMPEÃO!'}
        {sobe && posicao !== 1 && ' — ACESSO garantido!'}
        {cai && ' — rebaixado.'}
      </p>
      <ul className="campeoes">
        {[
          ...estado.campeonatos.map((c) => ({ id: c.id, nome: c.nome, campeaoId: classificacaoDe(estado, c.id)[0]!.clubeId })),
          ...(estado.copa?.campeaoId ? [{ id: COPA_ID, nome: estado.copa.nome, campeaoId: estado.copa.campeaoId }] : []),
        ].map((c) => {
          const campeao = estado.clubes[c.campeaoId]!;
          return (
            <li key={c.id}>
              <Escudo clube={campeao} tamanho={40} />
              <span>
                <small>{c.nome}</small>
                <strong>{campeao.nome}</strong>
              </span>
            </li>
          );
        })}
      </ul>
      {online && !online.anfitriao ? (
        <p className="vazio">Aguardando o anfitrião iniciar a temporada {estado.ano + 1}.</p>
      ) : (
        <button className="botao primario grande" onClick={() => void onProxima()}>
          INICIAR TEMPORADA {estado.ano + 1}
        </button>
      )}
    </div>
  );
}
