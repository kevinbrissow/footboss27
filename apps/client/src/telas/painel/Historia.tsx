import {
  COPA_ID,
  datasJogadas,
  nomeDaData,
  NOME_COPA,
  resumoDaTemporada,
  timeDaRodada,
  titulosReais,
  type Destaque,
  type EstadoJogo,
} from '@footboss/engine';
import { Award, Landmark, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { useTecnico } from '../../store/jogo';

const OPCOES = {
  campeoes: 'Campeões',
  ranking: 'Ranking de clubes',
  artilheiros: 'Artilheiros',
  assistencias: 'Líderes de assistência',
  rodada: 'Time da rodada',
  ano: 'Time do ano',
  bola: 'Bola de Ouro',
} as const;
type Opcao = keyof typeof OPCOES;

/** Títulos reais + os conquistados no jogo. */
function todosOsTitulos(estado: EstadoJogo) {
  return [...titulosReais(estado), ...estado.historico];
}

function nomeCompeticao(estado: EstadoJogo, id: string) {
  if (id === COPA_ID) return NOME_COPA;
  return estado.campeonatos.find((c) => c.id === id)?.nome ?? id;
}

/** História: campeões, ranking, artilharia, assistências, times ideais e Bola de Ouro. */
export function Historia({ estado, onFechar }: { estado: EstadoJogo; onFechar: () => void }) {
  const [opcao, setOpcao] = useState<Opcao>('campeoes');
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
      aria-label="História"
      onClick={(e) => e.target === e.currentTarget && onFechar()}
    >
      <div className="modal-caixa modal-historia">
        <header className="historia-topo">
          <h2 className="com-icone">
            <Landmark size={22} /> História
          </h2>
          <select className="campo" value={opcao} onChange={(e) => setOpcao(e.target.value as Opcao)} aria-label="O que ver">
            {(Object.keys(OPCOES) as Opcao[]).map((o) => (
              <option key={o} value={o}>
                {OPCOES[o]}
              </option>
            ))}
          </select>
          <button className="botao icone" title="Fechar (Esc)" onClick={onFechar}>
            <X size={20} />
          </button>
        </header>
        <div className="historia-corpo">
          {opcao === 'campeoes' && <Campeoes estado={estado} />}
          {opcao === 'ranking' && <RankingClubes estado={estado} />}
          {(opcao === 'artilheiros' || opcao === 'assistencias') && <Lideres estado={estado} tipo={opcao} />}
          {opcao === 'rodada' && <TimeDaRodada estado={estado} />}
          {opcao === 'ano' && <TimeDoAno estado={estado} />}
          {opcao === 'bola' && <BolaDeOuro estado={estado} />}
        </div>
      </div>
    </div>
  );
}

function Clube({ estado, id }: { estado: EstadoJogo; id: string }) {
  const c = estado.clubes[id];
  if (!c) return <span>{id}</span>;
  return (
    <span className="clube-celula">
      <Escudo clube={c} tamanho={20} /> {c.nome}
    </span>
  );
}

function Campeoes({ estado }: { estado: EstadoJogo }) {
  const titulos = todosOsTitulos(estado);
  const competicoes = [...new Set(titulos.map((t) => t.campeonatoId))].sort((a, b) =>
    a === 'serie-a' ? -1 : b === 'serie-a' ? 1 : a === COPA_ID ? -1 : b === COPA_ID ? 1 : a.localeCompare(b),
  );
  const [comp, setComp] = useState(competicoes[0] ?? 'serie-a');
  const lista = titulos.filter((t) => t.campeonatoId === comp).sort((a, b) => b.ano - a.ano);
  return (
    <>
      <div className="historia-filtros">
        {competicoes.map((c) => (
          <button key={c} className={`botao pequeno${c === comp ? ' primario' : ''}`} onClick={() => setComp(c)}>
            {nomeCompeticao(estado, c)}
          </button>
        ))}
      </div>
      <table className="tabela compacta">
        <thead>
          <tr>
            <th>Ano</th>
            <th className="esq">Campeão</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((t, k) => (
            <tr key={`${t.ano}-${k}`} className={estado.historico.includes(t as never) ? 'no-jogo' : ''}>
              <td>{t.ano}</td>
              <td className="esq">
                <Clube estado={estado} id={t.campeaoId} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function RankingClubes({ estado }: { estado: EstadoJogo }) {
  const linhas = useMemo(() => {
    const m = new Map<string, { br: number; copa: number; outros: number }>();
    for (const t of todosOsTitulos(estado)) {
      const r = m.get(t.campeaoId) ?? { br: 0, copa: 0, outros: 0 };
      if (t.campeonatoId === 'serie-a') r.br++;
      else if (t.campeonatoId === COPA_ID) r.copa++;
      else r.outros++;
      m.set(t.campeaoId, r);
    }
    // Pontos: Brasileirão vale 3, Copa do Brasil 2, divisões de acesso 1.
    return [...m.entries()]
      .map(([id, r]) => ({ id, ...r, pontos: r.br * 3 + r.copa * 2 + r.outros }))
      .sort((a, b) => b.pontos - a.pontos || b.br - a.br);
  }, [estado]);
  return (
    <table className="tabela compacta">
      <thead>
        <tr>
          <th>#</th>
          <th className="esq">Clube</th>
          <th title="Brasileirão Série A">Brasileirão</th>
          <th>Copa do Brasil</th>
          <th title="Séries B e C">Outros</th>
          <th title="Brasileirão 3, Copa 2, outros 1">Pontos</th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, i) => (
          <tr key={l.id}>
            <td>{i + 1}º</td>
            <td className="esq">
              <Clube estado={estado} id={l.id} />
            </td>
            <td>{l.br}</td>
            <td>{l.copa}</td>
            <td>{l.outros}</td>
            <td>
              <strong>{l.pontos}</strong>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Temporadas para escolher: a atual (ao vivo) e as encerradas. */
function useTemporadas(estado: EstadoJogo) {
  const atual = useMemo(() => resumoDaTemporada(estado), [estado]);
  const lista = [atual, ...[...(estado.temporadas ?? [])].reverse()];
  const [ano, setAno] = useState(atual.ano);
  const resumo = lista.find((t) => t.ano === ano) ?? atual;
  const seletor = (
    <select className="campo" value={ano} onChange={(e) => setAno(Number(e.target.value))} aria-label="Temporada">
      {lista.map((t, i) => (
        <option key={t.ano} value={t.ano}>
          {t.ano}
          {i === 0 ? ' (em andamento)' : ''}
        </option>
      ))}
    </select>
  );
  return { resumo, seletor, atual: resumo === atual };
}

function Lideres({ estado, tipo }: { estado: EstadoJogo; tipo: 'artilheiros' | 'assistencias' }) {
  const { resumo, seletor } = useTemporadas(estado);
  const lista = tipo === 'artilheiros' ? resumo.artilheiros : resumo.assistencias;
  const meu = useTecnico().clubeId;
  return (
    <>
      <div className="historia-filtros">Temporada {seletor}</div>
      {lista.length ? (
        <table className="tabela compacta">
          <thead>
            <tr>
              <th>#</th>
              <th className="esq">Jogador</th>
              <th className="esq">Clube</th>
              <th>Pos.</th>
              <th>J</th>
              <th>{tipo === 'artilheiros' ? 'Gols' : 'Assist.'}</th>
              <th>Média</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((d, i) => {
              const n = tipo === 'artilheiros' ? d.gols : d.assistencias;
              return (
                <tr key={d.jogadorId} className={d.clubeId === meu ? 'meu' : ''}>
                  <td>{i + 1}º</td>
                  <td className="esq">{d.nome}</td>
                  <td className="esq">
                    <Clube estado={estado} id={d.clubeId} />
                  </td>
                  <td>{d.posicao}</td>
                  <td>{d.jogos}</td>
                  <td>
                    <strong>{n}</strong>
                  </td>
                  <td>{d.jogos ? (n / d.jogos).toFixed(2) : '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="subtitulo">Ainda não há números nesta temporada.</p>
      )}
    </>
  );
}

/** Campinho com o time ideal (4-3-3). */
function CampoIdeal({ estado, time }: { estado: EstadoJogo; time: Destaque[] }) {
  if (!time.length) return <p className="subtitulo">Ainda não há jogos suficientes.</p>;
  const linhas: Destaque[][] = [
    time.filter((d) => ['PE', 'PD', 'ATA'].includes(d.posicao)),
    time.filter((d) => ['VOL', 'MC', 'MEI'].includes(d.posicao)),
    [
      ...time.filter((d) => d.posicao === 'LE'),
      ...time.filter((d) => d.posicao === 'ZAG'),
      ...time.filter((d) => d.posicao === 'LD'),
    ],
    time.filter((d) => d.posicao === 'GOL'),
  ];
  return (
    <div className="campo-ideal">
      {linhas.map((l, k) => (
        <div key={k} className="linha-ideal">
          {l.map((d) => (
            <div key={d.jogadorId} className="jogador-ideal" title={`${d.nome} · ${estado.clubes[d.clubeId]?.nome ?? ''}`}>
              {estado.clubes[d.clubeId] && <Escudo clube={estado.clubes[d.clubeId]!} tamanho={30} />}
              <strong>{d.nome}</strong>
              <small>
                {d.posicao} · nota {d.nota.toFixed(1)}
                {d.gols ? ` · ${d.gols}⚽` : ''}
                {d.assistencias ? ` · ${d.assistencias}🅰` : ''}
              </small>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function TimeDaRodada({ estado }: { estado: EstadoJogo }) {
  const datas = useMemo(() => datasJogadas(estado), [estado]);
  const [data, setData] = useState(datas[datas.length - 1] ?? 0);
  const time = useMemo(() => (datas.length ? timeDaRodada(estado, data) : []), [estado, data, datas.length]);
  return (
    <>
      <div className="historia-filtros">
        Data{' '}
        <select className="campo" value={data} onChange={(e) => setData(Number(e.target.value))} aria-label="Data">
          {[...datas].reverse().map((d) => (
            <option key={d} value={d}>
              {nomeDaData(estado, d)}
            </option>
          ))}
        </select>
        <small>Melhores notas da data, em todas as competições.</small>
      </div>
      {datas.length ? (
        <CampoIdeal estado={estado} time={time} />
      ) : (
        <p className="subtitulo">Nenhuma rodada jogada nesta temporada.</p>
      )}
    </>
  );
}

function TimeDoAno({ estado }: { estado: EstadoJogo }) {
  const { resumo, seletor, atual } = useTemporadas(estado);
  return (
    <>
      <div className="historia-filtros">
        Temporada {seletor}
        <small>
          {atual ? 'Parcial: melhores médias de quem jogou ao menos metade dos jogos.' : 'Melhores médias da temporada.'}
        </small>
      </div>
      <CampoIdeal estado={estado} time={resumo.timeDoAno} />
    </>
  );
}

function BolaDeOuro({ estado }: { estado: EstadoJogo }) {
  const atual = useMemo(() => resumoDaTemporada(estado), [estado]);
  const vencedores = [...(estado.temporadas ?? [])].reverse().filter((t) => t.bolaDeOuro);
  return (
    <>
      {atual.bolaDeOuro && (
        <p className="aviso-bloco">
          <Award size={16} /> Na briga em {atual.ano}: <strong>{atual.bolaDeOuro.nome}</strong> (média{' '}
          {atual.bolaDeOuro.nota.toFixed(2)} em {atual.bolaDeOuro.jogos} jogos). O prêmio é anunciado no fim da temporada; se o
          vencedor não for estrela, vira estrela.
        </p>
      )}
      {vencedores.length ? (
        <table className="tabela compacta">
          <thead>
            <tr>
              <th>Ano</th>
              <th className="esq">Jogador</th>
              <th className="esq">Clube</th>
              <th>Pos.</th>
              <th>J</th>
              <th>Gols</th>
              <th>Assist.</th>
              <th>Média</th>
            </tr>
          </thead>
          <tbody>
            {vencedores.map((t) => {
              const b = t.bolaDeOuro!;
              return (
                <tr key={t.ano}>
                  <td>{t.ano}</td>
                  <td className="esq">
                    <strong>{b.nome}</strong>
                    {b.virouEstrela && <small title="Virou estrela com o prêmio"> ★</small>}
                  </td>
                  <td className="esq">
                    <Clube estado={estado} id={b.clubeId} />
                  </td>
                  <td>{b.posicao}</td>
                  <td>{b.jogos}</td>
                  <td>{b.gols}</td>
                  <td>{b.assistencias}</td>
                  <td>{b.nota.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="subtitulo">A primeira Bola de Ouro será entregue no fim desta temporada.</p>
      )}
    </>
  );
}
