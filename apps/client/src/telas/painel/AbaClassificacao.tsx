import { campeonatoDo, classificacaoDe, COPA_ID } from '@footboss/engine';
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
