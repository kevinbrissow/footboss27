import {
  campeonatoDo,
  COPA_ID,
  descansoAntesDe,
  idFaseFinal,
  nomeDaData,
  nomeDoJogo,
  textoDaData,
  type EstadoJogo,
} from '@footboss/engine';
import { CalendarDays } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Escudo } from '../../components/Escudo';
import { useTecnico } from '../../store/jogo';

/** Todos os jogos do clube do usuário na temporada, com resultado ou "a jogar". */
export function Calendario({ estado }: { estado: EstadoJogo }) {
  const meuId = useTecnico().clubeId;
  const camp = campeonatoDo(estado, meuId);
  const lista = useRef<HTMLOListElement>(null);
  const jogos = estado.partidas
    .filter(
      (p) =>
        (p.campeonatoId === camp?.id || p.campeonatoId === COPA_ID || (camp && p.campeonatoId === idFaseFinal(camp.id))) &&
        (p.mandanteId === meuId || p.visitanteId === meuId),
    )
    .sort((a, b) => a.rodada - b.rodada);

  // Mantém a próxima rodada visível (rolando só a lista, não a página).
  useEffect(() => {
    const el = lista.current;
    const atual = el?.querySelector<HTMLElement>('.atual');
    if (el && atual) el.scrollTop = atual.offsetTop - el.offsetTop - el.clientHeight / 2 + atual.clientHeight / 2;
  }, [estado.rodadaAtual]);

  return (
    <div className="cartao">
      <h2 className="com-icone">
        <CalendarDays size={22} /> Calendário {estado.ano}
      </h2>
      <ol className="calendario" ref={lista}>
        {jogos.map((p) => {
          const emCasa = p.mandanteId === meuId;
          const adv = estado.clubes[emCasa ? p.visitanteId : p.mandanteId]!;
          const jogado = p.golsMandante !== null;
          const pro = emCasa ? p.golsMandante : p.golsVisitante;
          const contra = emCasa ? p.golsVisitante : p.golsMandante;
          const r = !jogado ? null : pro! > contra! ? 'V' : pro === contra ? 'E' : 'D';
          const descanso = descansoAntesDe(estado, meuId, p.rodada);
          const corrido = descanso !== undefined && descanso <= 4;
          return (
            <li key={p.id} className={p.rodada === estado.rodadaAtual ? 'atual' : jogado ? 'jogado' : ''}>
              {p.fase ? (
                <span className="cal-rodada copa" title={nomeDoJogo(estado, p)}>
                  {p.fase.tipo === 'playoff' ? 'PO' : p.fase.tipo === 'final' ? 'F' : '2F'}
                </span>
              ) : p.campeonatoId === COPA_ID ? (
                <span className="cal-rodada copa" title={nomeDaData(estado, p.rodada)}>
                  CB
                </span>
              ) : (
                <span className="cal-rodada">{p.rodadaCamp ?? p.rodada}ª</span>
              )}
              <span
                className={`cal-data${corrido ? ' corrido' : ''}`}
                title={corrido ? `Só ${descanso} dias depois do jogo anterior: o time chega cansado` : undefined}
              >
                {textoDaData(estado, p.rodada)}
              </span>
              <span className={`cal-mando ${emCasa ? 'casa' : 'fora'}`} title={emCasa ? 'Em casa' : 'Fora de casa'}>
                {emCasa ? 'C' : 'F'}
              </span>
              <Escudo clube={adv} tamanho={22} />
              <span className="cal-adv">{adv.nome}</span>
              {r ? (
                <>
                  <span className="cal-placar">
                    {pro} × {contra}
                    {p.penaltis && (
                      <small>
                        {' '}
                        ({emCasa ? p.penaltis[0] : p.penaltis[1]}–{emCasa ? p.penaltis[1] : p.penaltis[0]} pên.)
                      </small>
                    )}
                  </span>
                  <span className={`cal-res r-${r}`}>{r}</span>
                </>
              ) : (
                <span className="cal-pendente">{p.rodada === estado.rodadaAtual ? 'próximo' : '—'}</span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
