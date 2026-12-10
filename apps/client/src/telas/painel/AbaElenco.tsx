import { elencoDo } from '@footboss/engine';
import { useState } from 'react';
import { FichaJogador } from '../../components/FichaJogador';
import { TabelaJogadores } from '../../components/TabelaJogadores';
import { dinheiro } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';

/** Elenco completo em tabela; clicar no jogador abre a ficha com as ações. */
export function AbaElenco() {
  const meuId = useTecnico().clubeId;
  const estado = useJogo((s) => s.estado)!;
  const [aberto, setAberto] = useState<string | null>(null);
  const elenco = elencoDo(estado, meuId);
  const titulares = new Set(estado.escalacoes[meuId]?.titulares ?? []);
  const folha = elenco.reduce((s, j) => s + j.salario, 0);

  return (
    <div className="cartao">
      <h2>
        Elenco ({elenco.length}){' '}
        <small className="sub">Folha salarial {dinheiro(folha)}/mês · clique no jogador para ver a ficha</small>
      </h2>
      <TabelaJogadores
        estado={estado}
        jogadores={elenco}
        destaque={titulares}
        colunas={[
          'pos',
          'nome',
          'pe',
          'forca',
          'energia',
          'idade',
          'salario',
          'valor',
          'contrato',
          'jogos',
          'gols',
          'assist',
          'cartoes',
          'nota',
          'carac',
        ]}
        onAbrir={setAberto}
      />
      {aberto && <FichaJogador jogadorId={aberto} onFechar={() => setAberto(null)} />}
    </div>
  );
}
