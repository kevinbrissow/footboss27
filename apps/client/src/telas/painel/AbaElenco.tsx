import { disponivel, elencoDo } from '@footboss/engine';
import { EditorEscalacao } from '../../components/EditorEscalacao';
import { dinheiro } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';

const ORDEM_POSICAO = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];

export function AbaElenco() {
  const meuId = useTecnico().clubeId;
  const estado = useJogo((s) => s.estado)!;
  const escalar = useJogo((s) => s.escalar);

  const elenco = elencoDo(estado, meuId).sort(
    (a, b) => ORDEM_POSICAO.indexOf(a.posicao) - ORDEM_POSICAO.indexOf(b.posicao) || b.forca - a.forca,
  );
  const esc = estado.escalacoes[meuId]!;
  const titulares = new Set(esc.titulares);

  return (
    <div className="pilha">
      <div className="cartao">
        <h2>Escalação e tática</h2>
        <EditorEscalacao estado={estado} clubeId={meuId} esc={esc} onChange={escalar} />
      </div>

      <div className="cartao">
        <h2>Elenco ({elenco.length})</h2>
        <table className="tabela">
          <thead>
            <tr>
              <th>Nº</th>
              <th>Pos</th>
              <th className="esq">Nome</th>
              <th>Idade</th>
              <th>Força</th>
              <th>Pot.</th>
              <th className="dir">Valor</th>
              <th className="dir">Salário</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {elenco.map((j) => (
              <tr
                key={j.id}
                className={`${titulares.has(j.id) ? 'titular' : ''} ${!disponivel(j) ? 'indisponivel' : ''}`}
              >
                <td>{j.numero}</td>
                <td>
                  <span className="pos">{j.posicao}</span>
                </td>
                <td className="esq">
                  {j.nome}
                  {j.nacionalidade !== 'Brasil' && <small className="pais"> {j.nacionalidade}</small>}
                </td>
                <td>{estado.ano - j.nascimento}</td>
                <td>
                  <strong>{j.forca}</strong>
                </td>
                <td>{j.potencial}</td>
                <td className="dir">{dinheiro(j.valor)}</td>
                <td className="dir">{dinheiro(j.salario)}</td>
                <td>
                  {j.lesao > 0 && <span title={`Lesionado por ${j.lesao} rodada(s)`}>✚ {j.lesao}</span>}
                  {j.suspensao > 0 && <span title="Suspenso">🟥</span>}
                  {j.amarelos > 0 && <span title={`${j.amarelos} amarelo(s)`}>🟨{j.amarelos}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
