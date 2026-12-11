import { partidasDaRodada } from '@footboss/engine';
import { Check, Crown, RefreshCw, WifiOff } from 'lucide-react';
import { entrarSala, ultimaSala, useOnline } from '../online/rede';
import { useJogo } from '../store/jogo';
import { Escudo } from './Escudo';
import { AvisoMigracao, PrazoEscalacao } from './AvisosOnline';

/** Online: quem está na sala, quem já está pronto para a rodada e o que falta. */
export function BarraOnline() {
  const estado = useJogo((s) => s.estado)!;
  const sala = useJogo((s) => s.sala);
  const online = useJogo((s) => s.online)!;
  const { cancelarPronto, forcar } = useJogo();
  const { status, info } = useOnline();
  if (!sala) return null;
  const eu = online.meu;
  const pronto = sala.prontos.includes(eu);
  const faltam = sala.presentes.filter((i) => !sala.prontos.includes(i));
  const jogos = partidasDaRodada(estado, estado.rodadaAtual);
  const joga = (clubeId: string) => jogos.some((p) => p.mandanteId === clubeId || p.visitanteId === clubeId);
  const offline = (i: number) => !(sala.conectados ?? sala.presentes).includes(i);
  const nomes = (l: number[]) => l.map((i) => `${estado.tecnicos[i]?.nome}${offline(i) ? ' (desconectado)' : ''}`).join(', ');

  return (
    <div className="barra-online">
      <nav className="seletor-tecnicos" aria-label="Técnicos na sala">
        {estado.tecnicos.map((t, i) => {
          const conectado = (sala.conectados ?? sala.presentes).includes(i);
          const naSala = sala.presentes.includes(i);
          const ok = sala.prontos.includes(i);
          return (
            <span
              key={i}
              className={`tecnico-sala${i === eu ? ' ativa' : ''}${conectado ? '' : ' offline'}`}
              title={conectado ? (ok ? 'Pronto para a rodada' : 'Ainda mexendo no time') : 'Desconectado'}
            >
              <Escudo clube={estado.clubes[t.clubeId]!} tamanho={22} />
              {t.nome}
              {i === eu && <small>(você)</small>}
              {!naSala ? <small>sem dono</small> : conectado ? ok && <Check size={16} className="ok" /> : <WifiOff size={14} />}
              {!t.demissao && !joga(t.clubeId) && <small>folga</small>}
            </span>
          );
        })}
        <PrazoEscalacao />
        {info && (
          <span className="codigo-sala-mini" title="Código da sala">
            {online.anfitriao && <Crown size={14} />} Sala {info.codigo}
          </span>
        )}
      </nav>
      <AvisoMigracao />
      {status === 'caiu' && (
        <div className="aviso-online erro">
          <WifiOff size={18} /> A conexão caiu.
          {!online.anfitriao && ultimaSala() && (
            <button
              className="botao pequeno"
              onClick={() => {
                const u = ultimaSala()!;
                entrarSala(u.nome, u.codigo);
              }}
            >
              <RefreshCw size={16} /> Reconectar
            </button>
          )}
        </div>
      )}
      {pronto && (
        <div className="aviso-online">
          <Check size={18} /> Você está pronto. {faltam.length ? `Esperando: ${nomes(faltam)}.` : 'Começando…'}
          <button className="botao pequeno" onClick={cancelarPronto}>
            Mexer no time
          </button>
          {online.anfitriao && faltam.length > 0 && (
            <button className="botao pequeno perigo" onClick={forcar} title="Quem não confirmou joga com a escalação salva">
              Começar sem esperar
            </button>
          )}
        </div>
      )}
      {!pronto && sala.prontos.length > 0 && (
        <div className="aviso-online">
          {nomes(sala.prontos)} já {sala.prontos.length > 1 ? 'estão prontos' : 'está pronto'}: clique em JOGAR RODADA quando
          terminar.
        </div>
      )}
    </div>
  );
}
