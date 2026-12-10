import {
  assinarPatrocinio,
  cotaTv,
  descreverMeta,
  ESPACOS,
  NOME_LANCAMENTO,
  PRAZO_PATROCINIO,
  resumoFinanceiro,
  situacaoDaMeta,
  type EspacoPatrocinio,
  type EstadoJogo,
  type Patrocinio,
  type TipoLancamento,
} from '@footboss/engine';
import { Handshake, Landmark } from 'lucide-react';
import { useState } from 'react';
import { dinheiro } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';

/** Caixa, receitas e despesas da temporada, evolução do caixa e patrocinadores. */
export function AbaFinancas() {
  const estado = useJogo((s) => s.estado)!;
  const { clubeId } = useTecnico();
  const clube = estado.clubes[clubeId]!;
  const r = resumoFinanceiro(estado, clubeId);
  const folha = Object.values(estado.jogadores).reduce((s, j) => (j.clubeId === clubeId ? s + j.salario : s), 0);
  const saldo = r.totalReceitas - r.totalDespesas;
  const ultimos = (estado.lancamentos ?? [])
    .filter((l) => l.clubeId === clubeId)
    .slice(-14)
    .reverse();

  return (
    <div className="aba-financas">
      <div className="cartao financas-numeros">
        <Numero rotulo="Caixa" valor={dinheiro(clube.caixa)} classe={clube.caixa < 0 ? 'negativo' : ''} />
        <Numero rotulo={`Receitas ${estado.ano}`} valor={dinheiro(r.totalReceitas)} classe="positivo" />
        <Numero rotulo={`Despesas ${estado.ano}`} valor={dinheiro(r.totalDespesas)} classe="negativo" />
        <Numero rotulo="Saldo da temporada" valor={dinheiro(saldo)} classe={saldo >= 0 ? 'positivo' : 'negativo'} />
        <Numero rotulo="Folha salarial" valor={`${dinheiro(folha)}/mês`} />
        <Numero rotulo="Cota de TV" valor={`${dinheiro(cotaTv(estado, clubeId))}/ano`} />
      </div>

      <div className="coluna">
        <div className="cartao financas-grafico">
          <h2 className="com-icone">
            <Landmark size={22} /> Caixa na temporada
          </h2>
          <Grafico pontos={r.evolucao.map((p) => p.caixa)} />
        </div>
        <div className="cartao financas-extrato">
          <div className="extrato-colunas">
            <Categorias titulo="Receitas" valores={r.receitas} total={r.totalReceitas} classe="positivo" />
            <Categorias titulo="Despesas" valores={r.despesas} total={r.totalDespesas} classe="negativo" />
            <div>
              <h3>Últimos lançamentos</h3>
              <ul className="lancamentos">
                {ultimos.map((l, i) => (
                  <li key={i}>
                    <span className="suave">{NOME_LANCAMENTO[l.tipo]}</span>
                    <span className="desc">{l.descricao ?? ''}</span>
                    <strong className={l.valor >= 0 ? 'positivo' : 'negativo'}>{dinheiro(l.valor)}</strong>
                  </li>
                ))}
                {ultimos.length === 0 && <li className="vazio">Nenhum lançamento ainda.</li>}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <Patrocinadores estado={estado} clubeId={clubeId} />
    </div>
  );
}

function Numero({ rotulo, valor, classe = '' }: { rotulo: string; valor: string; classe?: string }) {
  return (
    <div className="numero-resumo">
      <small>{rotulo}</small>
      <strong className={classe}>{valor}</strong>
    </div>
  );
}

function Categorias({
  titulo,
  valores,
  total,
  classe,
}: {
  titulo: string;
  valores: Partial<Record<TipoLancamento, number>>;
  total: number;
  classe: string;
}) {
  const linhas = (Object.entries(valores) as [TipoLancamento, number][]).sort((a, b) => b[1] - a[1]);
  return (
    <div>
      <h3>{titulo}</h3>
      <ul className="categorias">
        {linhas.map(([tipo, v]) => (
          <li key={tipo}>
            <span>{NOME_LANCAMENTO[tipo]}</span>
            <strong>{dinheiro(v)}</strong>
            <i className={`barra ${classe}`} style={{ width: `${total ? (v / total) * 100 : 0}%` }} />
          </li>
        ))}
        {linhas.length === 0 && <li className="vazio">Nada ainda.</li>}
      </ul>
    </div>
  );
}

/** Linha do caixa ao longo das datas da temporada. */
function Grafico({ pontos }: { pontos: number[] }) {
  if (pontos.length < 2) return <p className="vazio grafico-vazio">O gráfico aparece depois da primeira rodada.</p>;
  const W = 600;
  const H = 160;
  const menor = Math.min(...pontos);
  const maior = Math.max(...pontos);
  const folga = Math.max((maior - menor) * 0.15, Math.abs(maior) * 0.05, 100_000);
  const min = menor - folga;
  const max = maior + folga;
  const x = (i: number) => (i / (pontos.length - 1)) * W;
  const y = (v: number) => H - 8 - ((v - min) / (max - min || 1)) * (H - 16);
  const linha = pontos.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className="grafico-caixa" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Evolução do caixa">
      <defs>
        <linearGradient id="grad-caixa" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
        </linearGradient>
      </defs>
      {min < 0 && max > 0 && <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1" />}
      <path d={`${linha} L${W} ${H} L0 ${H} Z`} fill="url(#grad-caixa)" />
      <path d={linha} fill="none" stroke="#22c55e" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      <text x="6" y="14" fontSize="12" fill="rgba(255,255,255,0.6)">
        {dinheiro(maior)}
      </text>
      <text x="6" y={H - 4} fontSize="12" fill="rgba(255,255,255,0.6)">
        {dinheiro(menor)}
      </text>
    </svg>
  );
}

function Patrocinadores({ estado, clubeId }: { estado: EstadoJogo; clubeId: string }) {
  const { executar } = useJogo();
  const [aviso, setAviso] = useState('');
  const lista = (estado.clubes[clubeId]!.patrocinios ?? []).filter((p) => p.ano === estado.ano);
  const aberto = estado.rodadaAtual <= PRAZO_PATROCINIO && lista.some((p) => p.situacao === 'oferta');

  const assinar = async (id: number) => {
    const r = await executar((e, vez) => assinarPatrocinio(e, vez, id));
    setAviso(r.texto);
  };

  return (
    <div className="cartao patrocinadores">
      <h2 className="com-icone">
        <Handshake size={22} /> Patrocinadores {estado.ano}
      </h2>
      {aberto && (
        <p className="suave texto-curto">
          Escolha uma oferta por espaço até a {PRAZO_PATROCINIO}ª data. O adiantamento entra na hora; o restante, no fim da
          temporada, só se a meta for cumprida.
        </p>
      )}
      <div className="espacos">
        {(Object.keys(ESPACOS) as EspacoPatrocinio[]).map((espaco) => {
          const doEspaco = lista.filter((p) => p.espaco === espaco);
          const contrato = doEspaco.find((p) => p.situacao !== 'oferta');
          return (
            <section key={espaco} className="espaco">
              <h3>{ESPACOS[espaco].nome}</h3>
              {contrato ? (
                <Contrato estado={estado} clubeId={clubeId} p={contrato} />
              ) : doEspaco.length ? (
                <div className="ofertas">
                  {doEspaco.map((p) => (
                    <div key={p.id} className={`oferta-patro${p.meta ? '' : ' segura'}`}>
                      <div className="oferta-topo">
                        <strong>{p.empresa}</strong>
                        <span className="valor">{dinheiro(p.valor)}</span>
                      </div>
                      <small>
                        Na hora {dinheiro(p.adiantamento)} · no fim {dinheiro(p.valor - p.adiantamento)}
                      </small>
                      <small className={p.meta ? 'meta' : 'meta garantida'}>{descreverMeta(estado, clubeId, p.meta)}</small>
                      <button className="botao primario pequeno" onClick={() => void assinar(p.id)}>
                        Assinar
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="vazio">Sem patrocinador nesta temporada.</p>
              )}
            </section>
          );
        })}
      </div>
      {aviso && <p className="aviso-bloco">{aviso}</p>}
    </div>
  );
}

function Contrato({ estado, clubeId, p }: { estado: EstadoJogo; clubeId: string; p: Patrocinio }) {
  const s = situacaoDaMeta(estado, clubeId, p.meta);
  const [rotulo, classe] =
    p.situacao === 'cumprido'
      ? ['Meta cumprida', 'ok']
      : p.situacao === 'perdido'
        ? ['Meta perdida', 'ruim']
        : !p.meta
          ? ['Garantido', 'ok']
          : s.noCaminho
            ? ['No caminho', 'ok']
            : ['Em risco', 'risco'];
  return (
    <div className="contrato">
      <div className="oferta-topo">
        <strong>{p.empresa}</strong>
        <span className={`selo ${classe}`}>{rotulo}</span>
      </div>
      <small>
        Contrato de {dinheiro(p.valor)} · recebido {dinheiro(p.situacao === 'cumprido' ? p.valor : p.adiantamento)}
        {p.situacao === 'ativo' ? ` · a receber ${dinheiro(p.valor - p.adiantamento)}` : ''}
      </small>
      <small className="meta">
        {descreverMeta(estado, clubeId, p.meta)}
        {p.meta && p.situacao === 'ativo' ? ` · agora: ${s.agora}` : ''}
      </small>
    </div>
  );
}
