import { EditorEscalacao } from '../../components/EditorEscalacao';
import { useJogo, useTecnico } from '../../store/jogo';

export function AbaTatica() {
  const meuId = useTecnico().clubeId;
  const estado = useJogo((s) => s.estado)!;
  const escalar = useJogo((s) => s.escalar);
  return (
    <div className="cartao">
      <h2>Escalação e tática</h2>
      <EditorEscalacao estado={estado} clubeId={meuId} esc={estado.escalacoes[meuId]!} onChange={escalar} />
    </div>
  );
}
