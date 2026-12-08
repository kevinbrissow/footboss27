import { forcaMediaPorReputacao } from '@footboss/engine';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Escudo } from '../components/Escudo';
import { Fundo } from '../components/Fundo';
import { dinheiro, numero } from '../lib/formato';
import { bancoInicial, useJogo } from '../store/jogo';

export function EscolherClube() {
  const { iniciar, irPara } = useJogo();
  const db = bancoInicial();
  const [divisao, setDivisao] = useState(db.campeonatos[0]!.id);
  const [indice, setIndice] = useState(0);
  const [tecnico, setTecnico] = useState('');

  const clubes = useMemo(() => {
    const ids = db.campeonatos.find((c) => c.id === divisao)!.clubeIds;
    return db.clubes.filter((c) => ids.includes(c.id)).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [db, divisao]);
  const clube = clubes[indice % clubes.length]!;
  const mover = (d: number) => setIndice((i) => (i + d + clubes.length) % clubes.length);

  return (
    <Fundo variante="fundo">
      <main className="painel-vidro escolher">
        <h1 className="titulo">ESCOLHA SEU CLUBE PARA TREINAR</h1>

        <nav className="abas">
          {db.campeonatos.map((c) => (
            <button
              key={c.id}
              className={c.id === divisao ? 'ativa' : ''}
              onClick={() => {
                setDivisao(c.id);
                setIndice(0);
              }}
            >
              {c.nome.replace('Brasileirão ', '')}
            </button>
          ))}
        </nav>

        <div className="carrossel">
          <button className="seta" onClick={() => mover(-1)} aria-label="Anterior">
            <ChevronLeft size={96} />
          </button>
          <div className="carrossel-centro">
            <Escudo clube={clube} tamanho={220} />
            <h2>{clube.nome}</h2>
            <dl className="ficha">
              <dt>Cidade</dt>
              <dd>{clube.cidade}</dd>
              <dt>Estádio</dt>
              <dd>
                {clube.estadio} ({numero(clube.capacidade)})
              </dd>
              <dt>Força do elenco</dt>
              <dd>{Math.round(forcaMediaPorReputacao(clube.reputacao))}</dd>
              <dt>Caixa</dt>
              <dd>{dinheiro(clube.caixa)}</dd>
            </dl>
          </div>
          <button className="seta" onClick={() => mover(1)} aria-label="Próximo">
            <ChevronRight size={96} />
          </button>
        </div>

        <div className="miniaturas">
          {clubes.map((c, i) => (
            <button key={c.id} className={c.id === clube.id ? 'ativa' : ''} onClick={() => setIndice(i)} title={c.nome}>
              <Escudo clube={c} tamanho={36} />
            </button>
          ))}
        </div>

        <form
          className="rodape-acoes"
          onSubmit={(e) => {
            e.preventDefault();
            void iniciar(clube.id, tecnico.trim() || 'Técnico');
          }}
        >
          <button type="button" className="botao perigo" onClick={() => irPara('menu')}>
            RETORNAR
          </button>
          <input
            className="campo"
            placeholder="Nome do técnico"
            value={tecnico}
            maxLength={30}
            onChange={(e) => setTecnico(e.target.value)}
          />
          <button type="submit" className="botao primario">
            SELECIONAR
          </button>
        </form>
      </main>
    </Fundo>
  );
}
