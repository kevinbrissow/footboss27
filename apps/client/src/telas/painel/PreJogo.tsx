import { PrazoEscalacao } from '../../components/AvisosOnline';
import {
  campeonatoDo,
  classificacaoDe,
  nomeDaData,
  textoDaData,
  completarEscalacao,
  elencoDo,
  escalacaoValida,
  forcaDoTime,
  type EstadoJogo,
  type Partida,
  camisaContra,
  coresParecidas,
  uniformesDo,
  gramadoDaPartida,
} from '@footboss/engine';
import { Play, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AvisoDescanso } from '../../components/AvisoDescanso';
import { EditorEscalacao } from '../../components/EditorEscalacao';
import { Camisa } from '../../components/Camisa';
import { Escudo } from '../../components/Escudo';
import { useJogo, useTecnico } from '../../store/jogo';

/** Antes de cada rodada: escala o time no campinho e confirma. */
export function PreJogo({ estado, partida, onFechar }: { estado: EstadoJogo; partida?: Partida; onFechar: () => void }) {
  const confirmarEscalacao = useJogo((s) => s.confirmarEscalacao);
  const fila = useJogo((s) => s.filaEscalacao);
  const online = useJogo((s) => !!s.online);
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
  const meuUniforme = uniformesDo(estado.clubes[meuId]!)[esc.camisa ?? 0]!;
  // O adversário em casa usa a 1ª camisa; fora, a que não se confunde com a sua.
  const camisaAdv = !adv ? 0 : emCasa ? camisaContra(adv, meuUniforme) : 0;
  const advUniforme = adv ? uniformesDo(adv)[camisaAdv]! : undefined;
  const confunde = !!advUniforme && coresParecidas(meuUniforme.cor1, advUniforme.cor1);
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
              {nomeDaData(estado, estado.rodadaAtual)} · {textoDaData(estado, estado.rodadaAtual)} ·{' '}
              {emCasa ? 'em casa' : 'fora de casa'}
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
              <Camisa clube={adv} indice={camisaAdv} tamanho={40} />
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
        <AvisoDescanso estado={estado} clubeId={meuId} data={estado.rodadaAtual} />
        {online && <PrazoEscalacao />}

        <EditorEscalacao
          estado={estado}
          clubeId={meuId}
          esc={esc}
          onChange={setEsc}
          gramado={partida ? gramadoDaPartida(estado, partida) : undefined}
        />

        <footer className="acoes acoes-fixas">
          {/* O espaço do aviso existe sempre: assim os botões não mudam de lugar. */}
          <span className="aviso-fixo">
            {!valida ? (
              <span className="aviso">Complete os 11 titulares com jogadores disponíveis.</span>
            ) : confunde ? (
              <span className="aviso">A camisa escolhida se confunde com a do {adv?.nome}: que tal usar outra?</span>
            ) : null}
          </span>
          <button className="botao" onClick={onFechar}>
            Cancelar
          </button>
          <button className="botao primario grande" disabled={!valida || jogando} onClick={jogar}>
            <Play size={22} />{' '}
            {online ? 'CONFIRMAR E FICAR PRONTO' : ultimo ? 'CONFIRMAR E JOGAR' : 'CONFIRMAR · PRÓXIMO TÉCNICO'}
          </button>
        </footer>
      </div>
    </div>
  );
}
