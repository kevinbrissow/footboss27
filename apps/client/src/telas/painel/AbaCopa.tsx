import { agregado, calcularArtilharia, COPA_ID, type ConfrontoCopa, type EstadoJogo } from '@footboss/engine';
import { Trophy } from 'lucide-react';
import { useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { useJogo, useTecnico } from '../../store/jogo';

/** Copa do Brasil: chaveamento fase a fase, artilharia e campeões. */
export function AbaCopa() {
  const estado = useJogo((s) => s.estado)!;
  const meuId = useTecnico().clubeId;
  const copa = estado.copa;
  const atual = copa
    ? Math.max(
        0,
        copa.fases.findIndex((f) => f.confrontos.some((c) => !c.vencedorId)),
      )
    : 0;
  const [escolhida, setEscolhida] = useState<number | null>(null);

  if (!copa) {
    return (
      <div className="cartao">
        <h2>Copa do Brasil</h2>
        <p>A copa começa na próxima temporada.</p>
      </div>
    );
  }
  const f = escolhida ?? (copa.campeaoId ? copa.fases.length - 1 : atual);
  const fase = copa.fases[f]!;
  const minhaSituacao = situacao(estado, meuId);
  const artilheiros = calcularArtilharia(
    estado.partidas.filter((p) => p.campeonatoId === COPA_ID),
    10,
  );
  const campeoes = estado.historico.filter((h) => h.campeonatoId === COPA_ID).reverse();

  return (
    <div className="aba-copa">
      <div className="cartao chave-cartao">
        <h2 className="com-icone">
          <Trophy size={22} /> {copa.nome} {estado.ano}
        </h2>
        {copa.campeaoId ? (
          <p className="destaque-texto campeao-copa">
            <Escudo clube={estado.clubes[copa.campeaoId]!} tamanho={40} /> {estado.clubes[copa.campeaoId]!.nome} é o campeão!
          </p>
        ) : (
          <p className="copa-situacao">{minhaSituacao}</p>
        )}
        <nav className="filtros-fase">
          {copa.fases.map((x, i) => (
            <button
              key={x.nome}
              className={`botao pequeno ${i === f ? 'ativa' : ''}`}
              disabled={x.confrontos.length === 0}
              onClick={() => setEscolhida(i)}
            >
              {x.nome}
            </button>
          ))}
        </nav>
        <small className="fase-info">
          {fase.idaEVolta ? 'Ida e volta: o time de melhor campanha decide em casa.' : 'Jogo único na casa do time mais modesto.'}{' '}
          Empate no placar agregado vai para os pênaltis.
        </small>
        <ul className="chave-copa">
          {fase.confrontos.map((c, i) => (
            <Confronto key={i} estado={estado} c={c} meuId={meuId} />
          ))}
        </ul>
      </div>

      <div className="coluna">
        <div className="cartao">
          <h2>Artilharia da copa</h2>
          <table className="tabela">
            <tbody>
              {artilheiros.map((a, i) => (
                <tr key={a.jogadorId} className={a.clubeId === meuId ? 'meu' : ''}>
                  <td>{i + 1}</td>
                  <td className="esq">{estado.jogadores[a.jogadorId]?.nome ?? '—'}</td>
                  <td className="esq">
                    <span className="clube-celula">
                      <Escudo clube={estado.clubes[a.clubeId]!} tamanho={20} /> {estado.clubes[a.clubeId]!.nome}
                    </span>
                  </td>
                  <td>
                    <strong>{a.gols}</strong>
                  </td>
                </tr>
              ))}
              {artilheiros.length === 0 && (
                <tr>
                  <td className="vazio">Nenhum gol ainda.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="cartao">
          <h2>Campeões</h2>
          <ul className="campeoes">
            {campeoes.map((h) => (
              <li key={h.ano}>
                <Escudo clube={estado.clubes[h.campeaoId]!} tamanho={32} />
                <span>
                  <small>{h.ano}</small>
                  <strong>{estado.clubes[h.campeaoId]!.nome}</strong>
                </span>
              </li>
            ))}
            {campeoes.length === 0 && <li className="vazio">A primeira edição ainda está em andamento.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

function situacao(estado: EstadoJogo, clubeId: string): string {
  const copa = estado.copa!;
  for (let i = copa.fases.length - 1; i >= 0; i--) {
    const c = copa.fases[i]!.confrontos.find((x) => x.a === clubeId || x.b === clubeId);
    if (!c) continue;
    const nome = copa.fases[i]!.nome.toLowerCase();
    if (!c.vencedorId) return `Seu clube está na ${nome}.`;
    if (c.vencedorId !== clubeId) return `Seu clube foi eliminado na ${nome}.`;
    return `Seu clube passou da ${nome} e aguarda o próximo adversário.`;
  }
  return 'Seu clube não disputa a copa nesta temporada.';
}

function Confronto({ estado, c, meuId }: { estado: EstadoJogo; c: ConfrontoCopa; meuId: string }) {
  const jogos = c.partidas.map((id) => estado.partidas.find((p) => p.id === id)!);
  const jogados = jogos.filter((p) => p.golsMandante !== null);
  const [ga, gb] = agregado(estado, c);
  const penaltis = jogos.at(-1)?.penaltis;
  const lado = (id: string | null, gols: number) => {
    if (!id) return <span className="time vazio">classificado direto</span>;
    const clube = estado.clubes[id]!;
    return (
      <span className={`time ${c.vencedorId === id ? 'vencedor' : c.vencedorId ? 'eliminado' : ''}`}>
        <Escudo clube={clube} tamanho={24} />
        <span className="nome">{clube.nome}</span>
        {jogados.length > 0 && <strong>{gols}</strong>}
      </span>
    );
  };
  const meu = c.a === meuId || c.b === meuId;
  return (
    <li className={meu ? 'meu' : ''}>
      {lado(c.a, ga)}
      {lado(c.b, gb)}
      <small className="jogos-copa">
        {jogos.map((p, i) => (
          <span key={p.id}>
            {jogos.length > 1 ? (i === 0 ? 'Ida ' : 'Volta ') : ''}
            {p.golsMandante === null
              ? `${estado.clubes[p.mandanteId]!.sigla} × ${estado.clubes[p.visitanteId]!.sigla}`
              : `${estado.clubes[p.mandanteId]!.sigla} ${p.golsMandante}×${p.golsVisitante} ${estado.clubes[p.visitanteId]!.sigla}`}
          </span>
        ))}
        {penaltis && (
          <span>
            Pênaltis {penaltis[0]}×{penaltis[1]}
          </span>
        )}
      </small>
    </li>
  );
}
