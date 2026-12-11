import { COPA_ID, NOME_COPA, titulosPorClube, type EstadoJogo } from '@footboss/engine';
import { Trophy, X } from 'lucide-react';
import { useEffect } from 'react';
import { Escudo } from './Escudo';
import { Taca } from './Taca';

/** Nome e nível de uma competição pelo id (ligas de outras temporadas podem ter mudado de clubes, não de id). */
function competicao(estado: EstadoJogo, id: string) {
  if (id === COPA_ID) return { nome: NOME_COPA, nivel: 0 };
  const c = estado.campeonatos.find((x) => x.id === id);
  return { nome: c?.nome ?? id, nivel: c?.nivel ?? 1 };
}

/** Quantos troféus o clube tem (para o botão da sala). */
export const totalTrofeus = (estado: EstadoJogo, clubeId: string) =>
  titulosPorClube(estado)
    .filter((t) => t.clubeId === clubeId)
    .reduce((s, t) => s + t.anos.length, 0);

/** Sala de troféus: cada competição vencida na estante, com a quantidade e os anos. */
export function GaleriaTrofeus({ estado, clubeId, onFechar }: { estado: EstadoJogo; clubeId: string; onFechar: () => void }) {
  const clube = estado.clubes[clubeId]!;
  const ordem = (nivel: number) => (nivel === 0 ? 1.5 : nivel);
  const titulos = titulosPorClube(estado)
    .filter((t) => t.clubeId === clubeId)
    .map((t) => ({ ...t, ...competicao(estado, t.campeonatoId) }))
    .sort((a, b) => ordem(a.nivel) - ordem(b.nivel));
  const total = titulos.reduce((s, t) => s + t.anos.length, 0);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onFechar]);

  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label="Sala de troféus"
      onClick={(e) => e.target === e.currentTarget && onFechar()}
    >
      <div className="modal-caixa galeria-trofeus" style={{ ['--c1' as string]: clube.cores[0] }}>
        <header className="pre-jogo-topo">
          <Escudo clube={clube} tamanho={56} />
          <div>
            <small>Sala de troféus</small>
            <h2>{clube.nome}</h2>
          </div>
          <div className="forca-grande" title="Títulos">
            <Trophy size={30} /> {total}
          </div>
          <button className="botao icone" title="Fechar (Esc)" onClick={onFechar}>
            <X size={20} />
          </button>
        </header>
        {titulos.length ? (
          <div className="estante">
            {titulos.map((t) => (
              <figure key={t.campeonatoId} className="prateleira">
                <div className="taca-na-estante">
                  <Taca campeonatoId={t.campeonatoId} nivel={t.nivel} tamanho={170} />
                  {t.anos.length > 1 && <span className="vezes-titulo">{t.anos.length}×</span>}
                </div>
                <figcaption>
                  <strong>{t.nome}</strong>
                  <small>{[...t.anos].sort((a, b) => a - b).join(' · ')}</small>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="estante vazia">
            <Trophy size={64} />
            <p>Nenhum troféu ainda. A estante está esperando o primeiro título!</p>
          </div>
        )}
      </div>
    </div>
  );
}
