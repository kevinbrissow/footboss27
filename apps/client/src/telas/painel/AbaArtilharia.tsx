import { calcularArtilharia, campeonatoDo } from '@footboss/engine';
import { Escudo } from '../../components/Escudo';
import { useJogo, useTecnico } from '../../store/jogo';

export function AbaArtilharia() {
  const meuId = useTecnico().clubeId;
  const estado = useJogo((s) => s.estado)!;
  const camp = campeonatoDo(estado, meuId)!;
  const artilheiros = calcularArtilharia(
    estado.partidas.filter((p) => p.campeonatoId === camp.id),
    20,
  );

  return (
    <div className="cartao">
      <h2>Artilharia · {camp.nome}</h2>
      <table className="tabela">
        <thead>
          <tr>
            <th>#</th>
            <th className="esq">Jogador</th>
            <th className="esq">Clube</th>
            <th>Gols</th>
          </tr>
        </thead>
        <tbody>
          {artilheiros.map((a, i) => {
            const c = estado.clubes[a.clubeId]!;
            return (
              <tr key={a.jogadorId} className={a.clubeId === meuId ? 'meu' : ''}>
                <td>{i + 1}</td>
                <td className="esq">{estado.jogadores[a.jogadorId]?.nome ?? '(aposentado)'}</td>
                <td className="esq clube-celula">
                  <Escudo clube={c} tamanho={22} /> {c.nome}
                </td>
                <td>
                  <strong>{a.gols}</strong>
                </td>
              </tr>
            );
          })}
          {artilheiros.length === 0 && (
            <tr>
              <td colSpan={4} className="vazio">
                Nenhum gol marcado ainda.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
