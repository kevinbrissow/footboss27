import {
  campeonatoDo,
  classificacaoDe,
  partidasDaRodada,
  temporadaEncerrada,
  type EstadoJogo,
  type Partida,
} from '@footboss/engine';
import { FastForward, Play, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { numero } from '../../lib/formato';
import { useJogo } from '../../store/jogo';
import { Calendario } from './Calendario';
import { Noticias } from './Noticias';
import { PreJogo } from './PreJogo';

export function AbaRodada() {
  const estado = useJogo((s) => s.estado)!;
  const { jogarRodada, encerrarTemporada } = useJogo();
  const [simulando, setSimulando] = useState(false);
  const [escalando, setEscalando] = useState(false);
  const meuId = estado.clubeUsuarioId;
  const camp = campeonatoDo(estado, meuId)!;
  const encerrada = temporadaEncerrada(estado);

  const proxima = partidasDaRodada(estado, estado.rodadaAtual, camp.id).find(
    (p) => p.mandanteId === meuId || p.visitanteId === meuId,
  );
  const ultimaRodada = estado.rodadaAtual - 1;
  const resultados = ultimaRodada > 0 ? partidasDaRodada(estado, ultimaRodada, camp.id) : [];
  const meuJogo = resultados.find((p) => p.mandanteId === meuId || p.visitanteId === meuId);

  const simularTudo = async () => {
    setSimulando(true);
    // Uma rodada por frame, para a interface não travar.
    // Para se o técnico for demitido no caminho.
    while (!temporadaEncerrada(useJogo.getState().estado!) && !useJogo.getState().estado!.demissao) {
      await jogarRodada();
      await new Promise((r) => requestAnimationFrame(r));
    }
    setSimulando(false);
  };

  if (encerrada) {
    return (
      <div className="pilha">
        <FimDeTemporada estado={estado} onProxima={encerrarTemporada} />
        <div className="grade-2">
          <Calendario estado={estado} />
          <Noticias estado={estado} />
        </div>
      </div>
    );
  }

  return (
    <div className="pilha">
      <div className="grade-2">
        <div className="cartao">
          <h2>Próximo jogo · rodada {estado.rodadaAtual}</h2>
          {proxima ? <Confronto estado={estado} partida={proxima} /> : <p>Seu clube folga nesta rodada.</p>}
          <div className="acoes">
            <button className="botao primario grande" disabled={simulando} onClick={() => (proxima ? setEscalando(true) : void jogarRodada())}>
              <Play size={22} /> JOGAR RODADA
            </button>
            <button className="botao" disabled={simulando} onClick={() => void simularTudo()}>
              <FastForward size={20} /> {simulando ? 'Simulando…' : 'Simular até o fim'}
            </button>
          </div>
        </div>

        <div className="cartao">
          <h2>{ultimaRodada > 0 ? `Resultados · rodada ${ultimaRodada}` : 'Resultados'}</h2>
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
      <div className="grade-2">
        <Calendario estado={estado} />
        <Noticias estado={estado} />
      </div>
      {escalando && <PreJogo estado={estado} partida={proxima} onFechar={() => setEscalando(false)} />}
    </div>
  );
}

function Confronto({ estado, partida }: { estado: EstadoJogo; partida: Partida }) {
  const m = estado.clubes[partida.mandanteId]!;
  const v = estado.clubes[partida.visitanteId]!;
  const tabela = classificacaoDe(estado, partida.campeonatoId);
  const momento = (id: string) => {
    const i = tabela.findIndex((l) => l.clubeId === id);
    return { posicao: i + 1, linha: tabela[i] };
  };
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
        {m.estadio} · capacidade {numero(m.capacidade)}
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
    </div>
  );
}

const ICONE = { gol: '⚽', amarelo: '🟨', vermelho: '🟥', lesao: '✚', substituicao: '🔄' } as const;

function Sumula({ estado, partida }: { estado: EstadoJogo; partida: Partida }) {
  return (
    <div className="sumula">
      <Placar estado={estado} partida={partida} />
      <small>Público: {numero(partida.publico ?? 0)}</small>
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
  const camp = campeonatoDo(estado, estado.clubeUsuarioId)!;
  const tabela = classificacaoDe(estado, camp.id);
  const posicao = tabela.findIndex((l) => l.clubeId === estado.clubeUsuarioId) + 1;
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
        {estado.campeonatos.map((c) => {
          const campeao = estado.clubes[classificacaoDe(estado, c.id)[0]!.clubeId]!;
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
      <button className="botao primario grande" onClick={() => void onProxima()}>
        INICIAR TEMPORADA {estado.ano + 1}
      </button>
    </div>
  );
}
