import { titulosParaCelebrar, type EstadoJogo } from '@footboss/engine';
import { useEffect, useMemo, useState } from 'react';
import { useJogo } from '../store/jogo';
import { Escudo } from './Escudo';
import { Taca } from './Taca';

const ORDINAL = (n: number) => `${n}º`;

/** Animação de campeão na tela principal: taça, escudo, campanha e histórico do vencedor. */
export function Celebracao({ estado }: { estado: EstadoJogo }) {
  const executar = useJogo((s) => s.executar);
  const online = useJogo((s) => s.online);
  const celebrarLocal = useJogo((s) => s.celebrarLocal);
  const locais = useJogo((s) => s.celebradosLocal);
  const titulos = useMemo(() => titulosParaCelebrar(estado).filter((x) => !locais.includes(x.chave)), [estado, locais]);
  const [i, setI] = useState(0);
  const t = titulos[i];

  // Online, cada um fecha a sua comemoração sem fechar a dos outros.
  const fechar = () => {
    const chaves = titulos.map((x) => x.chave);
    if (online) celebrarLocal(chaves);
    else void executar('marcarCelebrados', chaves);
  };
  const proximo = () => (i + 1 < titulos.length ? setI(i + 1) : fechar());

  useEffect(() => {
    if (!t) return;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') fechar();
      if (ev.key === 'Enter' || ev.key === 'ArrowRight') proximo();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const confete = useMemo(() => {
    if (!t) return [];
    const [c1, c2] = estado.clubes[t.campeaoId]!.cores;
    const cores = [c1, c2, '#facc15', '#ffffff', c1, '#fde68a'];
    return Array.from({ length: 90 }, (_, k) => ({
      left: (k * 37) % 100,
      atraso: ((k * 53) % 40) / 10,
      duracao: 3.2 + ((k * 29) % 30) / 10,
      cor: cores[k % cores.length],
      giro: (k * 71) % 360,
      largura: 6 + (k % 4) * 2,
    }));
  }, [t, estado.clubes]);

  if (!t) return null;
  const clube = estado.clubes[t.campeaoId]!;
  const vice = t.viceId ? estado.clubes[t.viceId] : undefined;
  const [c1, c2] = clube.cores;
  const c = t.campanha;

  return (
    <div className="celebracao" style={{ ['--c1' as string]: c1, ['--c2' as string]: c2 }} key={t.chave}>
      <div className="celebracao-raios" />
      <div className="confete">
        {confete.map((p, k) => (
          <i
            key={k}
            style={{
              left: `${p.left}%`,
              background: p.cor,
              width: p.largura,
              animationDelay: `${p.atraso}s`,
              animationDuration: `${p.duracao}s`,
              transform: `rotate(${p.giro}deg)`,
            }}
          />
        ))}
      </div>

      <div className="celebracao-conteudo">
        <div className="celebracao-taca">
          <div className="taca-brilho" />
          <Taca campeonatoId={t.campeonatoId} nivel={t.nivel} tamanho={340} />
        </div>

        <div className="celebracao-texto">
          <span className="celebracao-campeonato">
            {t.nomeCampeonato} {t.ano}
          </span>
          <div className="celebracao-campeao">
            <Escudo clube={clube} tamanho={96} />
            <div>
              <h1>{clube.nome}</h1>
              <strong className="grito">{t.doUsuario ? 'VOCÊ É CAMPEÃO!' : 'É CAMPEÃO!'}</strong>
            </div>
          </div>

          <div className="celebracao-blocos">
            <section>
              <h3>Campanha</h3>
              <ul>
                {c.pontos !== undefined && (
                  <li>
                    <b>{c.pontos}</b> pontos
                  </li>
                )}
                <li>
                  <b>{c.vitorias}</b>V · <b>{c.empates}</b>E · <b>{c.derrotas}</b>D em {c.jogos} jogos
                </li>
                <li>
                  <b>{c.golsPro}</b> gols marcados, <b>{c.golsContra}</b> sofridos
                </li>
                {t.final && vice && (
                  <li>
                    Final contra {vice.nome}: <b>{t.final}</b>
                  </li>
                )}
                {!t.final && vice && <li>Vice: {vice.nome}</li>}
                {t.artilheiro && (
                  <li>
                    Artilheiro: <b>{t.artilheiro.nome}</b> ({t.artilheiro.gols} gols)
                  </li>
                )}
                {t.doUsuario && <li>Técnico: {estado.tecnicos.find((x) => x.clubeId === clube.id)?.nome}</li>}
              </ul>
            </section>
            <section>
              <h3>Histórico</h3>
              <p className="vezes">
                {t.vezes === 1 ? (
                  <>Primeiro título desta competição no jogo!</>
                ) : (
                  <>
                    <b>{ORDINAL(t.vezes)}</b> título · antes: {t.anosAnteriores.join(', ')}
                  </>
                )}
              </p>
              {t.ultimos.length > 0 && (
                <ul className="ultimos-campeoes">
                  {t.ultimos.map((u) => (
                    <li key={u.ano}>
                      <span>{u.ano}</span>
                      <Escudo clube={estado.clubes[u.clubeId]!} tamanho={22} />
                      {estado.clubes[u.clubeId]?.nome}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="celebracao-botoes">
            {titulos.length > 1 && (
              <small>
                {i + 1} de {titulos.length}
              </small>
            )}
            <button className="botao primario" onClick={proximo}>
              {i + 1 < titulos.length ? 'Próximo campeão →' : 'Continuar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
