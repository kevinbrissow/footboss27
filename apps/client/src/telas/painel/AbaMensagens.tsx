import { marcarLida, nomeDaData, responderOferta } from '@footboss/engine';
import { useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { FichaJogador } from '../../components/FichaJogador';
import { useJogo, useTecnico } from '../../store/jogo';

/** Central de mensagens do técnico da vez. */
export function AbaMensagens() {
  const estado = useJogo((s) => s.estado)!;
  const executar = useJogo((s) => s.executar);
  const { indice } = useTecnico();
  const minhas = (estado.mensagens ?? []).filter((m) => m.tecnico === indice).reverse();
  const [selecionada, setSelecionada] = useState<number | null>(minhas[0]?.id ?? null);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const m = minhas.find((x) => x.id === selecionada);

  const abrir = (id: number) => {
    setSelecionada(id);
    setAviso(null);
    if (!minhas.find((x) => x.id === id)?.lida) void executar((e) => marcarLida(e, id));
  };
  const expirada = m?.oferta && (m.ano !== estado.ano || m.oferta.validaAte < estado.rodadaAtual);

  return (
    <div className="cartao mensagens">
      <h2>Central de mensagens</h2>
      <div className="mensagens-grade">
        <ul className="lista-mensagens">
          {minhas.map((x) => (
            <li
              key={x.id}
              className={`${x.id === selecionada ? 'ativa' : ''} ${x.lida ? '' : 'nao-lida'}`}
              onClick={() => abrir(x.id)}
            >
              <small>
                {x.rodada > 0 ? (x.ano === estado.ano ? nomeDaData(estado, x.rodada) : `${x.rodada}ª data`) : 'Pré-temporada'} ·{' '}
                {x.ano}
              </small>
              <span>
                {x.oferta && !x.respondida && '💰 '}
                {x.assunto}
              </span>
            </li>
          ))}
          {minhas.length === 0 && <li className="vazio">Nenhuma mensagem.</li>}
        </ul>
        <div className="corpo-mensagem">
          {m ? (
            <>
              <h3>{m.assunto}</h3>
              <p>{m.texto}</p>
              {m.oferta && (
                <div className="oferta">
                  <Escudo clube={estado.clubes[m.oferta.clubeId]!} tamanho={40} />
                  <button className="link" onClick={() => setFicha(m.oferta!.jogadorId)}>
                    Ver ficha de {estado.jogadores[m.oferta.jogadorId]?.nome}
                  </button>
                  {m.respondida ? (
                    <strong>Proposta {m.respondida}.</strong>
                  ) : expirada ? (
                    <strong>Proposta expirada.</strong>
                  ) : (
                    <>
                      <button
                        className="botao primario"
                        onClick={() => void executar((e) => responderOferta(e, m.id, true)).then(setAviso)}
                      >
                        Aceitar
                      </button>
                      <button
                        className="botao perigo"
                        onClick={() => void executar((e) => responderOferta(e, m.id, false)).then(setAviso)}
                      >
                        Recusar
                      </button>
                    </>
                  )}
                </div>
              )}
              {aviso && <p className={`aviso-bloco ${aviso.ok ? 'sucesso' : ''}`}>{aviso.texto}</p>}
            </>
          ) : (
            <p className="vazio">Selecione uma mensagem.</p>
          )}
        </div>
      </div>
      {ficha && <FichaJogador jogadorId={ficha} onFechar={() => setFicha(null)} />}
    </div>
  );
}
