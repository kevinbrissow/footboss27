import { campeonatoDo, temporadaEncerrada, totalRodadas } from '@footboss/engine';
import { Home } from 'lucide-react';
import { useState } from 'react';
import { Escudo } from '../components/Escudo';
import { dinheiro } from '../lib/formato';
import { useJogo } from '../store/jogo';
import { AbaArtilharia } from './painel/AbaArtilharia';
import { AbaClassificacao } from './painel/AbaClassificacao';
import { AbaElenco } from './painel/AbaElenco';
import { AbaRodada } from './painel/AbaRodada';

const ABAS = {
  rodada: { titulo: 'Rodada', Componente: AbaRodada },
  classificacao: { titulo: 'Classificação', Componente: AbaClassificacao },
  elenco: { titulo: 'Elenco e tática', Componente: AbaElenco },
  artilharia: { titulo: 'Artilharia', Componente: AbaArtilharia },
} as const;
type Aba = keyof typeof ABAS;

export function Painel() {
  const estado = useJogo((s) => s.estado)!;
  const { irPara, erro } = useJogo();
  const [aba, setAba] = useState<Aba>('rodada');
  const clube = estado.clubes[estado.clubeUsuarioId]!;
  const camp = campeonatoDo(estado, clube.id);
  const { Componente } = ABAS[aba];

  return (
    <div className="painel">
      <header className="topo">
        <Escudo clube={clube} tamanho={56} />
        <div className="topo-clube">
          <h1>{clube.nome}</h1>
          <span>
            {camp?.nome} · Técnico {estado.nomeTecnico}
          </span>
        </div>
        <div className="topo-dados">
          <div>
            <small>Temporada</small>
            <strong>{estado.ano}</strong>
          </div>
          <div>
            <small>Rodada</small>
            <strong>
              {temporadaEncerrada(estado) ? 'Fim' : `${estado.rodadaAtual}/${totalRodadas(estado)}`}
            </strong>
          </div>
          <div>
            <small>Caixa</small>
            <strong className={clube.caixa < 0 ? 'negativo' : ''}>{dinheiro(clube.caixa)}</strong>
          </div>
        </div>
        <button className="botao icone" title="Menu principal (o jogo é salvo automaticamente)" onClick={() => irPara('menu')}>
          <Home size={22} />
        </button>
      </header>

      <nav className="abas">
        {(Object.keys(ABAS) as Aba[]).map((a) => (
          <button key={a} className={a === aba ? 'ativa' : ''} onClick={() => setAba(a)}>
            {ABAS[a].titulo}
          </button>
        ))}
      </nav>

      {erro && <p className="erro">{erro}</p>}
      <section className="conteudo">
        <Componente />
      </section>
    </div>
  );
}
