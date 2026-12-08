import {
  disponivel,
  elencoDo,
  escalarAutomatico,
  FORMACOES,
  forcaDoTime,
  rendimento,
  type Formacao,
  type Jogador,
} from '@footboss/engine';
import { Wand2 } from 'lucide-react';
import { useState } from 'react';
import { dinheiro } from '../../lib/formato';
import { useJogo } from '../../store/jogo';

const ORDEM_POSICAO = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];

export function AbaElenco() {
  const estado = useJogo((s) => s.estado)!;
  const escalar = useJogo((s) => s.escalar);
  const [slotSelecionado, setSlotSelecionado] = useState<number | null>(null);

  const elenco = elencoDo(estado, estado.clubeUsuarioId).sort(
    (a, b) => ORDEM_POSICAO.indexOf(a.posicao) - ORDEM_POSICAO.indexOf(b.posicao) || b.forca - a.forca,
  );
  const esc = estado.escalacoes[estado.clubeUsuarioId]!;
  const posicoes = FORMACOES[esc.formacao];
  const forca = forcaDoTime(esc, estado.jogadores);
  const titulares = new Set(esc.titulares);

  const trocarFormacao = (formacao: Formacao) => escalar(escalarAutomatico(elenco, formacao));

  /** Coloca o jogador no slot selecionado (trocando de lugar se ele já for titular). */
  const escolher = (j: Jogador) => {
    if (slotSelecionado === null) return;
    const nova = [...esc.titulares];
    const atual = nova.indexOf(j.id);
    if (atual >= 0) nova[atual] = nova[slotSelecionado]!;
    nova[slotSelecionado] = j.id;
    escalar({ ...esc, titulares: nova });
    setSlotSelecionado(null);
  };

  return (
    <div className="grade-elenco">
      <div className="cartao">
        <h2>Escalação</h2>
        <div className="linha-controles">
          <select className="campo" value={esc.formacao} onChange={(e) => trocarFormacao(e.target.value as Formacao)}>
            {(Object.keys(FORMACOES) as Formacao[]).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <button className="botao" onClick={() => trocarFormacao(esc.formacao)}>
            <Wand2 size={18} /> Melhor time
          </button>
        </div>
        <div className="indicadores">
          <span>
            Ataque <strong>{forca.ataque.toFixed(0)}</strong>
          </span>
          <span>
            Defesa <strong>{forca.defesa.toFixed(0)}</strong>
          </span>
        </div>
        <ol className="titulares">
          {posicoes.map((pos, i) => {
            const j = estado.jogadores[esc.titulares[i] ?? ''];
            return (
              <li
                key={i}
                className={slotSelecionado === i ? 'selecionado' : ''}
                onClick={() => setSlotSelecionado(slotSelecionado === i ? null : i)}
              >
                <span className="pos">{pos}</span>
                <span className="nome">{j?.nome ?? '—'}</span>
                {j && <span className="forca">{Math.round(rendimento(j, pos))}</span>}
              </li>
            );
          })}
        </ol>
        <p className="dica">
          {slotSelecionado === null
            ? 'Clique numa posição e depois num jogador do elenco para trocar.'
            : `Escolha quem joga de ${posicoes[slotSelecionado]}.`}
        </p>
      </div>

      <div className="cartao">
        <h2>Elenco ({elenco.length})</h2>
        <table className="tabela clicavel">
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
                onClick={() => escolher(j)}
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
