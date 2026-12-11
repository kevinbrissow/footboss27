import { dinheiroCurto, nomeDaData, type EstadoJogo, type Mensagem } from '@footboss/engine';
import {
  AlertCircle,
  CalendarDays,
  DoorOpen,
  FileSignature,
  Gavel,
  Handshake,
  HeartPulse,
  Info,
  Shirt,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { FichaJogador } from '../../components/FichaJogador';
import { useJogo, useTecnico } from '../../store/jogo';

/** De quem é (ou sobre o que é) a mensagem: dá o ícone e o rótulo na lista. */
export function categoriaDa(m: Mensagem): { nome: string; Icone: LucideIcon; cor: string } {
  const a = m.assunto.toLowerCase();
  if (m.convite) return { nome: 'Convite', Icone: FileSignature, cor: '#facc15' };
  if (m.oferta) return { nome: 'Mercado', Icone: Handshake, cor: '#60a5fa' };
  if (m.multa) return { nome: 'Disciplina', Icone: Gavel, cor: '#f87171' };
  if (m.evento) return { nome: 'Vestiário', Icone: AlertCircle, cor: '#fb923c' };
  if (a.includes('janela')) return { nome: 'Mercado', Icone: DoorOpen, cor: '#60a5fa' };
  if (a.includes('machuc') || a.includes('lesão') || a.includes('virose') || a.includes('médic'))
    return { nome: 'Departamento médico', Icone: HeartPulse, cor: '#ef4444' };
  if (a.includes('camisa')) return { nome: 'Marketing', Icone: Shirt, cor: '#c084fc' };
  if (/^(vitória|derrota|empate)/.test(a) || a.includes('rodada')) return { nome: 'Campeonato', Icone: Trophy, cor: '#facc15' };
  if (a.includes('título') || a.includes('campeão') || a.includes('premia'))
    return { nome: 'Campeonato', Icone: Trophy, cor: '#facc15' };
  if (a.includes('contrato') || a.includes('patrocín')) return { nome: 'Diretoria', Icone: CalendarDays, cor: '#4ade80' };
  return { nome: 'Diretoria', Icone: Info, cor: '#4ade80' };
}

export const quandoDa = (estado: EstadoJogo, m: Mensagem) =>
  `${m.rodada > 0 ? (m.ano === estado.ano ? nomeDaData(estado, m.rodada) : `${m.rodada}ª data`) : 'Pré-temporada'} · ${m.ano}`;

const RESPOSTA: Record<string, string> = {
  aceita: 'Aceita.',
  recusada: 'Recusada.',
  contraproposta: 'Você pediu mais: veja a resposta nas mensagens.',
  multado: 'Jogador multado.',
  perdoado: 'Jogador perdoado.',
  expirada: 'Proposta expirada.',
};

/** Uma mensagem aberta: texto e os botões de decisão (proposta, multa, acontecimento, convite). */
export function CorpoMensagem({ m, onFicha }: { m: Mensagem; onFicha: (id: string) => void }) {
  const estado = useJogo((s) => s.estado)!;
  const executar = useJogo((s) => s.executar);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const expirada = m.oferta && (m.ano !== estado.ano || m.oferta.validaAte < estado.rodadaAtual);
  const respostaDe = (r: string) =>
    RESPOSTA[r] ?? (m.evento ? `Decisão: ${m.evento.opcoes.find((o) => o.id === r)?.nome ?? r}.` : r);

  return (
    <>
      <h3>{m.assunto}</h3>
      <p className="texto-mensagem">{m.texto}</p>
      {m.oferta && (
        <div className="acoes-mensagem">
          <Escudo clube={estado.clubes[m.oferta.clubeId]!} tamanho={40} />
          <div className="resumo-oferta">
            <strong>
              {m.oferta.tipo === 'emprestimo' ? 'Empréstimo' : 'Compra'} · {dinheiroCurto(m.oferta.valor)}
            </strong>
            <button className="link" onClick={() => onFicha(m.oferta!.jogadorId)}>
              Ver ficha de {estado.jogadores[m.oferta.jogadorId]?.nome}
            </button>
          </div>
          {m.respondida ? (
            <strong>{respostaDe(m.respondida)}</strong>
          ) : expirada ? (
            <strong>Proposta expirada.</strong>
          ) : (
            <div className="botoes-mensagem">
              <button className="botao primario" onClick={() => void executar('responderOferta', m.id, true).then(setAviso)}>
                {m.oferta.tipo === 'emprestimo' ? 'Emprestar' : 'Vender'}
              </button>
              {!m.oferta.contra && m.oferta.deTecnico === undefined && (
                <button className="botao" onClick={() => void executar('contraproposta', m.id).then(setAviso)}>
                  Pedir mais
                </button>
              )}
              <button className="botao perigo" onClick={() => void executar('responderOferta', m.id, false).then(setAviso)}>
                Recusar
              </button>
            </div>
          )}
        </div>
      )}
      {m.multa && (
        <div className="acoes-mensagem">
          <button className="link" onClick={() => onFicha(m.multa!.jogadorId)}>
            Ver ficha de {estado.jogadores[m.multa.jogadorId]?.nome}
          </button>
          {m.respondida ? (
            <strong>{respostaDe(m.respondida)}</strong>
          ) : (
            <div className="botoes-mensagem">
              <button className="botao perigo" onClick={() => void executar('responderMulta', m.id, true).then(setAviso)}>
                Multar em {dinheiroCurto(m.multa.valor)}
              </button>
              <button className="botao" onClick={() => void executar('responderMulta', m.id, false).then(setAviso)}>
                Perdoar
              </button>
            </div>
          )}
        </div>
      )}
      {m.evento && (
        <div className="acoes-mensagem">
          <button className="link" onClick={() => onFicha(m.evento!.jogadorId)}>
            Ver ficha de {estado.jogadores[m.evento.jogadorId]?.nome}
          </button>
          {m.respondida ? (
            <strong>{respostaDe(m.respondida)}</strong>
          ) : m.evento.opcoes.length > 0 ? (
            <div className="botoes-mensagem">
              {m.evento.opcoes.map((o, i) => (
                <button
                  key={o.id}
                  className={`botao ${i === 0 ? 'primario' : ''}`}
                  onClick={() => void executar('responderEvento', m.id, o.id).then(setAviso)}
                >
                  {o.nome}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}
      {m.convite && (
        <div className="acoes-mensagem">
          <Escudo clube={estado.clubes[m.convite.clubeId]!} tamanho={40} />
          <div className="resumo-oferta">
            <strong>{estado.clubes[m.convite.clubeId]?.nome}</strong>
            <small>Chega com 100% de torcida e diretoria</small>
          </div>
          {m.respondida ? (
            <strong>{m.respondida === 'aceita' ? 'Convite aceito.' : 'Convite recusado.'}</strong>
          ) : m.ano !== estado.ano || m.convite.validaAte < estado.rodadaAtual ? (
            <strong>Convite expirado.</strong>
          ) : (
            <div className="botoes-mensagem">
              <button className="botao primario" onClick={() => void executar('responderConvite', m.id, true).then(setAviso)}>
                Aceitar e mudar de clube
              </button>
              <button className="botao" onClick={() => void executar('responderConvite', m.id, false).then(setAviso)}>
                Ficar no clube
              </button>
            </div>
          )}
        </div>
      )}
      {aviso && <p className={`aviso-bloco ${aviso.ok ? 'sucesso' : ''}`}>{aviso.texto}</p>}
    </>
  );
}

/** Central de mensagens do técnico da vez (aberta por cima da tela principal). */
export function AbaMensagens({ inicial, onFechar }: { inicial?: number; onFechar?: () => void }) {
  const estado = useJogo((s) => s.estado)!;
  const executar = useJogo((s) => s.executar);
  const { indice } = useTecnico();
  const minhas = (estado.mensagens ?? []).filter((m) => m.tecnico === indice).reverse();
  const [selecionada, setSelecionada] = useState<number | null>(inicial ?? minhas[0]?.id ?? null);
  const [ficha, setFicha] = useState<string | null>(null);
  const m = minhas.find((x) => x.id === selecionada);

  const abrir = (id: number) => {
    setSelecionada(id);
    if (!minhas.find((x) => x.id === id)?.lida) void executar('marcarLidas', [id]);
  };
  const naoLidas = minhas.filter((x) => !x.lida);
  const lerTodas = () =>
    void executar(
      'marcarLidas',
      naoLidas.map((x) => x.id),
    );

  return (
    <div className="cartao mensagens">
      <div className="titulo-mensagens">
        <h2>Central de mensagens</h2>
        <button className="botao pequeno" onClick={lerTodas} disabled={naoLidas.length === 0}>
          {naoLidas.length > 0 ? `Marcar todas como lidas (${naoLidas.length})` : 'Todas lidas ✓'}
        </button>
        {onFechar && (
          <button className="botao icone" title="Fechar" onClick={onFechar}>
            <X size={20} />
          </button>
        )}
      </div>
      <div className="mensagens-grade">
        <ul className="lista-mensagens">
          {minhas.map((x) => {
            const { Icone, cor } = categoriaDa(x);
            return (
              <li
                key={x.id}
                className={`${x.id === selecionada ? 'ativa' : ''} ${x.lida ? '' : 'nao-lida'}`}
                onClick={() => abrir(x.id)}
              >
                <small>
                  <Icone size={13} color={cor} /> {quandoDa(estado, x)}
                </small>
                <span>{x.assunto}</span>
              </li>
            );
          })}
          {minhas.length === 0 && <li className="vazio">Nenhuma mensagem.</li>}
        </ul>
        <div className="corpo-mensagem">
          {m ? <CorpoMensagem key={m.id} m={m} onFicha={setFicha} /> : <p className="vazio">Selecione uma mensagem.</p>}
        </div>
      </div>
      {ficha && <FichaJogador jogadorId={ficha} onFechar={() => setFicha(null)} />}
    </div>
  );
}
