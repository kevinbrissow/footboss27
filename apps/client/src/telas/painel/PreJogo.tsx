import {
  campeonatoDo,
  classificacaoDe,
  nomeDaData,
  completarEscalacao,
  elencoDo,
  escalacaoValida,
  forcaDoTime,
  type EstadoJogo,
  type Partida,
} from '@footboss/engine';
import { Play, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EditorEscalacao } from '../../components/EditorEscalacao';
import { Escudo } from '../../components/Escudo';
import { useJogo, useTecnico } from '../../store/jogo';

/** Antes de cada rodada: escala o time no campinho e confirma. */
export function PreJogo({ estado, partida, onFechar }: { estado: EstadoJogo; partida?: Partida; onFechar: () => void }) {
  const confirmarEscalacao = useJogo((s) => s.confirmarEscalacao);
  const fila = useJogo((s) => s.filaEscalacao);
  const { tecnico, clubeId: meuId } = useTecnico();
  const varios = estado.tecnicos.length > 1;
  const ultimo = (fila?.length ?? 1) <= 1;
  const elenco = elencoDo(estado, meuId);
  const atual = estado.escalacoes[meuId]!;
  // Quem se machucou ou foi suspenso já sai da escalação proposta.
  const [esc, setEsc] = useState(() => (escalacaoValida(atual, elenco) ? atual : completarEscalacao(atual, elenco)));
  const [jogando, setJogando] = useState(false);
  const valida = escalacaoValida(esc, elenco);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);

  const advId = partida ? (partida.mandanteId === meuId ? partida.visitanteId : partida.mandanteId) : undefined;
  const adv = advId ? estado.clubes[advId] : undefined;
  const escAdv = advId ? estado.escalacoes[advId] : undefined;
  const forcaAdv = escAdv ? forcaDoTime(escAdv, estado.jogadores) : undefined;
  const campAdv = advId ? campeonatoDo(estado, advId) : undefined;
  const tabela = campAdv ? classificacaoDe(estado, campAdv.id) : [];
  const posAdv = tabela.findIndex((l) => l.clubeId === advId) + 1;
  const emCasa = partida?.mandanteId === meuId;
  const classico = !!advId && (estado.clubes[meuId]?.rivais?.includes(advId) ?? false);

  const jogar = () => {
    setJogando(true);
    confirmarEscalacao(esc);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Escalação para a rodada">
      <div className="modal-caixa pre-jogo">
        <header className="pre-jogo-topo">
          <div>
            <small>
              {nomeDaData(estado, estado.rodadaAtual)} · {emCasa ? 'em casa' : 'fora de casa'}
            </small>
            <h2>
              {varios
                ? `${tecnico.nome}, escale ${estado.clubes[meuId]!.feminino ? 'a' : 'o'} ${estado.clubes[meuId]!.nome}`
                : 'Escale o seu time'}
            </h2>
          </div>
          {adv && (
            <div className="adversario">
              <Escudo clube={adv} tamanho={48} />
              <div>
                <strong>
                  {adv.nome} {classico && <span className="tag-classico">CLÁSSICO</span>}
                </strong>
                <small>
                  {posAdv > 0 && tabela[posAdv - 1]!.jogos > 0
                    ? `${posAdv}º lugar${campAdv && campAdv.id !== campeonatoDo(estado, meuId)?.id ? ` na ${campAdv.nome.replace('Brasileirão ', '')}` : ''} · `
                    : ''}
                  {escAdv?.formacao} · Ataque {forcaAdv?.ataque.toFixed(0)} · Defesa {forcaAdv?.defesa.toFixed(0)}
                </small>
              </div>
            </div>
          )}
          <button className="botao icone" title="Fechar (Esc)" onClick={onFechar}>
            <X size={20} />
          </button>
        </header>

        <EditorEscalacao estado={estado} clubeId={meuId} esc={esc} onChange={setEsc} />

        <footer className="acoes">
          {!valida && <span className="aviso">Complete os 11 titulares com jogadores disponíveis.</span>}
          <button className="botao" onClick={onFechar}>
            Cancelar
          </button>
          <button className="botao primario grande" disabled={!valida || jogando} onClick={jogar}>
            <Play size={22} /> {ultimo ? 'CONFIRMAR E JOGAR' : 'CONFIRMAR · PRÓXIMO TÉCNICO'}
          </button>
        </footer>
      </div>
    </div>
  );
}
