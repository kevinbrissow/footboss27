import {
  campeonatoDo,
  classificacaoDe,
  clubesHumanos,
  confrontosFinais,
  COPA_ID,
  faseFinalDe,
  idFaseFinal,
  tabelaDoGrupo,
  type EstadoJogo,
  type Partida,
} from '@footboss/engine';
import { UserRound } from 'lucide-react';
import { useState } from 'react';
import { Escudo } from '../../components/Escudo';
import { useJogo, useTecnico } from '../../store/jogo';
import { AbaCopa } from './AbaCopa';

export function AbaClassificacao() {
  const meuId = useTecnico().clubeId;
  const estado = useJogo((s) => s.estado)!;
  const [campId, setCampId] = useState(campeonatoDo(estado, meuId)!.id);
  const nav = (
    <nav className="abas pequenas">
      {estado.campeonatos.map((c) => (
        <button key={c.id} className={c.id === campId ? 'ativa' : ''} onClick={() => setCampId(c.id)}>
          {c.nome}
        </button>
      ))}
      <button className={campId === COPA_ID ? 'ativa' : ''} onClick={() => setCampId(COPA_ID)}>
        Copa do Brasil
      </button>
    </nav>
  );
  if (campId === COPA_ID) {
    return (
      <div className="classificacao-copa">
        {nav}
        <AbaCopa />
      </div>
    );
  }
  const camp = estado.campeonatos.find((c) => c.id === campId)!;
  const tabela = classificacaoDe(estado, campId);
  const humanos = new Set(clubesHumanos(estado));
  const temFase = estado.partidas.some((p) => p.campeonatoId === idFaseFinal(campId));
  const tipoFase = faseFinalDe(camp);

  const zona = (pos: number) =>
    pos <= camp.acessos || (camp.nivel === 1 && pos <= 4)
      ? 'zona-acesso'
      : pos > tabela.length - camp.rebaixamentos
        ? 'zona-rebaixamento'
        : '';

  return (
    <div className="cartao">
      {nav}
      <table className="tabela">
        <thead>
          <tr>
            <th>#</th>
            <th className="esq">Clube</th>
            <th>P</th>
            <th>J</th>
            <th>V</th>
            <th>E</th>
            <th>D</th>
            <th>GP</th>
            <th>GC</th>
            <th>SG</th>
            <th>Últimos</th>
          </tr>
        </thead>
        <tbody>
          {tabela.map((l, i) => {
            const c = estado.clubes[l.clubeId]!;
            return (
              <tr key={l.clubeId} className={`${zona(i + 1)} ${l.clubeId === meuId ? 'meu' : ''}`}>
                <td>{i + 1}</td>
                <td className="esq clube-celula">
                  <Escudo clube={c} tamanho={22} /> {c.nome}
                  {humanos.has(l.clubeId) && (
                    <span className="icone-humano" title="Técnico humano">
                      <UserRound size={14} />
                    </span>
                  )}
                </td>
                <td>
                  <strong>{l.pontos}</strong>
                </td>
                <td>{l.jogos}</td>
                <td>{l.vitorias}</td>
                <td>{l.empates}</td>
                <td>{l.derrotas}</td>
                <td>{l.golsPro}</td>
                <td>{l.golsContra}</td>
                <td>{l.saldo}</td>
                <td className="ultimos">
                  {l.ultimos.map((r, k) => (
                    <span key={k} className={`r-${r}`}>
                      {r}
                    </span>
                  ))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {tipoFase && (
        <p className="nota-regulamento">
          {tipoFase === 'playoff'
            ? 'Regulamento: 1º e 2º sobem direto; 3º x 6º e 4º x 5º decidem as outras duas vagas em ida e volta (empate no agregado: melhor campanha).'
            : 'Regulamento: os 8 primeiros vão à 2ª fase em dois grupos de 4 (ida e volta). Os 2 melhores de cada grupo sobem; os líderes decidem o título.'}
        </p>
      )}
      {temFase && <FaseFinal estado={estado} campId={campId} humanos={humanos} meuId={meuId} />}
      {estado.historico.length > 0 && (
        <p className="historico">
          Campeões anteriores:{' '}
          {estado.historico
            .filter((h) => h.campeonatoId === campId)
            .map((h) => `${h.ano}: ${estado.clubes[h.campeaoId]?.nome}`)
            .join(' · ')}
        </p>
      )}
    </div>
  );
}

function Placar({ estado, p }: { estado: EstadoJogo; p: Partida }) {
  const m = estado.clubes[p.mandanteId]!;
  const v = estado.clubes[p.visitanteId]!;
  return (
    <div className="jogo-fase">
      <span className="dir">{m.sigla}</span>
      <Escudo clube={m} tamanho={18} />
      <strong>{p.golsMandante === null ? 'x' : `${p.golsMandante} x ${p.golsVisitante}`}</strong>
      <Escudo clube={v} tamanho={18} />
      <span>{v.sigla}</span>
    </div>
  );
}

function FaseFinal({
  estado,
  campId,
  humanos,
  meuId,
}: {
  estado: EstadoJogo;
  campId: string;
  humanos: Set<string>;
  meuId: string;
}) {
  const camp = estado.campeonatos.find((c) => c.id === campId)!;
  const tipo = faseFinalDe(camp);
  const nome = (id: string) => (
    <span className={id === meuId ? 'meu' : ''}>
      {estado.clubes[id]?.nome}
      {humanos.has(id) && <UserRound size={12} className="icone-humano" />}
    </span>
  );
  const confrontos = (t: 'playoff' | 'final', titulo: string) => {
    const lista = confrontosFinais(estado, camp, t);
    if (!lista.length) return null;
    return (
      <div className="bloco-fase">
        <h3>{titulo}</h3>
        <div className="confrontos-fase">
          {lista.map((x, i) => (
            <div key={i} className="confronto-fase">
              <div className="nomes-fase">
                {nome(x.b)} <small>x</small> {nome(x.a)}
              </div>
              {x.jogos.map((p) => (
                <Placar key={p.id} estado={estado} p={p} />
              ))}
              {x.vencedorId && <small className="classificado">Classificado: {estado.clubes[x.vencedorId]?.nome}</small>}
            </div>
          ))}
        </div>
      </div>
    );
  };
  return (
    <div className="fase-final">
      {tipo === 'playoff' && confrontos('playoff', 'Playoff de acesso')}
      {tipo === 'grupos' && (
        <div className="bloco-fase">
          <h3>2ª fase</h3>
          <div className="confrontos-fase">
            {[0, 1].map((g) => (
              <table key={g} className="tabela compacta">
                <thead>
                  <tr>
                    <th className="esq">Grupo {g === 0 ? 'A' : 'B'}</th>
                    <th>P</th>
                    <th>J</th>
                    <th>V</th>
                    <th>SG</th>
                  </tr>
                </thead>
                <tbody>
                  {tabelaDoGrupo(estado, camp, g).map((l, i) => (
                    <tr key={l.clubeId} className={i < 2 ? 'zona-acesso' : ''}>
                      <td className="esq clube-celula">
                        <Escudo clube={estado.clubes[l.clubeId]!} tamanho={18} /> {nome(l.clubeId)}
                      </td>
                      <td>
                        <strong>{l.pontos}</strong>
                      </td>
                      <td>{l.jogos}</td>
                      <td>{l.vitorias}</td>
                      <td>{l.saldo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </div>
      )}
      {tipo === 'grupos' && confrontos('final', 'Final')}
    </div>
  );
}
