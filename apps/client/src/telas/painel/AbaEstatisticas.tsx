import {
  calcularArtilharia,
  campeonatoDo,
  COPA_ID,
  estatisticasDoCampeonato,
  NOME_COPA,
  rankingDeTecnicos,
  titulosPorClube,
  type EstadoJogo,
  type LinhaRanking,
  type Partida,
} from '@footboss/engine';
import { useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { numero } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';

/** Números do campeonato (artilharia, garçons, notas, cartões, goleadas) e o histórico de títulos. */
export function AbaEstatisticas() {
  const estado = useJogo((s) => s.estado)!;
  const meuId = useTecnico().clubeId;
  const [campId, setCampId] = useState(campeonatoDo(estado, meuId)?.id ?? estado.campeonatos[0]!.id);
  const competicoes = [
    ...estado.campeonatos.map((c) => ({ id: c.id, nome: c.nome.replace('Brasileirão ', '') })),
    ...(estado.copa ? [{ id: COPA_ID, nome: NOME_COPA }] : []),
  ];
  const st = estatisticasDoCampeonato(estado, campId);
  const artilharia = calcularArtilharia(
    estado.partidas.filter((p) => p.campeonatoId === campId),
    10,
  ).map((a) => ({ jogadorId: a.jogadorId, clubeId: a.clubeId, valor: a.gols, jogos: 0 }));
  const pct = (n: number) => (st.jogos ? `${Math.round((n / st.jogos) * 100)}%` : '—');

  return (
    <div className="aba-estatisticas">
      <nav className="filtros-fase">
        {competicoes.map((c) => (
          <button key={c.id} className={`botao pequeno ${c.id === campId ? 'ativa' : ''}`} onClick={() => setCampId(c.id)}>
            {c.nome}
          </button>
        ))}
      </nav>

      <div className="cartao">
        <h2>Resumo {estado.ano}</h2>
        <div className="resumo-numeros">
          <Numero rotulo="Jogos" valor={numero(st.jogos)} />
          <Numero rotulo="Gols" valor={numero(st.gols)} />
          <Numero rotulo="Média de gols" valor={st.mediaGols.toFixed(2)} />
          <Numero rotulo="Vitórias do mandante" valor={pct(st.vitoriasMandante)} />
          <Numero rotulo="Empates" valor={pct(st.empates)} />
          <Numero rotulo="Vitórias do visitante" valor={pct(st.vitoriasVisitante)} />
          <Numero rotulo="Público médio" valor={numero(Math.round(st.publicoMedio))} />
          <Numero
            rotulo="Maior público"
            valor={st.maiorPublico ? numero(st.maiorPublico.publico ?? 0) : '—'}
            detalhe={st.maiorPublico ? confronto(estado, st.maiorPublico) : undefined}
          />
        </div>
      </div>

      <div className="grade-estatisticas">
        <Ranking titulo="Artilharia" estado={estado} linhas={artilharia} meuId={meuId} formato={(v) => `${v}`} />
        <Ranking titulo="Assistências" estado={estado} linhas={st.assistencias} meuId={meuId} formato={(v) => `${v}`} />
        <Ranking titulo="Melhores notas" estado={estado} linhas={st.notas} meuId={meuId} formato={(v) => v.toFixed(2)} comJogos />
        <div className="cartao">
          <h2>Maiores goleadas</h2>
          <ul className="lista-simples">
            {st.goleadas.map((p) => (
              <li key={p.id}>{confronto(estado, p)}</li>
            ))}
            {st.goleadas.length === 0 && <li className="vazio">Nenhum jogo ainda.</li>}
          </ul>
        </div>
        <Ranking titulo="🟨 Cartões amarelos" estado={estado} linhas={st.amarelos} meuId={meuId} formato={(v) => `${v}`} />
        <Ranking titulo="🟥 Cartões vermelhos" estado={estado} linhas={st.vermelhos} meuId={meuId} formato={(v) => `${v}`} />
        <RankingTecnicos estado={estado} meuId={meuId} />
        <Historico estado={estado} campId={campId} />
      </div>
    </div>
  );
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="numero-resumo">
      <small>{rotulo}</small>
      <strong>{valor}</strong>
      {detalhe && <small className="detalhe">{detalhe}</small>}
    </div>
  );
}

function confronto(estado: EstadoJogo, p: Partida) {
  const m = estado.clubes[p.mandanteId]!;
  const v = estado.clubes[p.visitanteId]!;
  return `${m.nome} ${p.golsMandante} × ${p.golsVisitante} ${v.nome}`;
}

function Ranking({
  titulo,
  estado,
  linhas,
  meuId,
  formato,
  comJogos,
}: {
  titulo: string;
  estado: EstadoJogo;
  linhas: LinhaRanking[];
  meuId: string;
  formato: (v: number) => string;
  comJogos?: boolean;
}) {
  return (
    <div className="cartao">
      <h2>{titulo}</h2>
      <table className="tabela compacta">
        <tbody>
          {linhas.map((l, i) => {
            const c = estado.clubes[l.clubeId];
            return (
              <tr key={l.jogadorId} className={l.clubeId === meuId ? 'meu' : ''}>
                <td>{i + 1}</td>
                <td className="esq">
                  <span className="clube-celula">
                    {c && <Escudo clube={c} tamanho={18} />} {estado.jogadores[l.jogadorId]?.nome ?? '—'}
                  </span>
                </td>
                {comJogos && <td className="suave">{l.jogos} j</td>}
                <td>
                  <strong>{formato(l.valor)}</strong>
                </td>
              </tr>
            );
          })}
          {linhas.length === 0 && (
            <tr>
              <td className="vazio">Sem dados ainda.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Historico({ estado, campId }: { estado: EstadoJogo; campId: string }) {
  const campeoes = estado.historico.filter((h) => h.campeonatoId === campId).reverse();
  const titulos = titulosPorClube(estado).filter((t) => t.campeonatoId === campId);
  return (
    <div className="cartao">
      <h2>História</h2>
      {campeoes.length === 0 ? (
        <p className="vazio">Os campeões aparecem aqui ao fim de cada temporada.</p>
      ) : (
        <>
          <h3>Campeões</h3>
          <ul className="lista-simples">
            {campeoes.map((h) => (
              <li key={h.ano}>
                <span className="clube-celula">
                  <strong>{h.ano}</strong> <Escudo clube={estado.clubes[h.campeaoId]!} tamanho={18} />{' '}
                  {estado.clubes[h.campeaoId]!.nome}
                </span>
              </li>
            ))}
          </ul>
          <h3>Mais títulos</h3>
          <ul className="lista-simples">
            {titulos.map((t) => (
              <li key={t.clubeId}>
                <span className="clube-celula">
                  <Escudo clube={estado.clubes[t.clubeId]!} tamanho={18} /> {estado.clubes[t.clubeId]!.nome}
                </span>{' '}
                <strong>
                  {t.anos.length} título{t.anos.length > 1 ? 's' : ''}
                </strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Ranking de técnicos: os 15 melhores e a posição dos técnicos humanos. */
function RankingTecnicos({ estado, meuId }: { estado: EstadoJogo; meuId: string }) {
  const lista = rankingDeTecnicos(estado);
  const humanos = new Set(estado.tecnicos.map((t) => t.nome));
  const mostrar = lista.map((r, i) => ({ r, pos: i + 1 })).filter(({ r, pos }) => pos <= 15 || humanos.has(r.nome));
  return (
    <div className="cartao">
      <h2>Ranking de técnicos</h2>
      <table className="tabela compacta">
        <tbody>
          {mostrar.map(({ r, pos }) => {
            const c = estado.clubes[r.clubeId];
            const empregado = c?.tecnico === r.nome;
            return (
              <tr key={r.nome} className={empregado && r.clubeId === meuId ? 'meu' : ''}>
                <td>{pos}</td>
                <td className="esq">
                  <span className="clube-celula">
                    {c && empregado && <Escudo clube={c} tamanho={18} />} {r.nome}
                    {humanos.has(r.nome) && ' 👤'}
                    {!empregado && <small className="suave"> (sem clube)</small>}
                  </span>
                </td>
                <td className="suave sem-quebra">
                  {r.vitorias}V {r.empates}E {r.derrotas}D{r.titulos > 0 ? ` · ${r.titulos}🏆` : ''}
                </td>
                <td>
                  <strong>{Math.round(r.pontos)}</strong>
                </td>
              </tr>
            );
          })}
          {mostrar.length === 0 && (
            <tr>
              <td className="vazio">Sem jogos ainda.</td>
            </tr>
          )}
        </tbody>
      </table>
      <small className="suave">
        Pontos por vitória e empate (pesados pela divisão) e pela campanha do ano. Define a confiança de quem chega a um clube
        novo.
      </small>
    </div>
  );
}
