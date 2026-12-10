import { Estrela } from './Estrela';
import { CARACTERISTICAS, LIVRE, type EstadoJogo, type Jogador } from '@footboss/engine';
import { useState } from 'react';
import { dinheiro } from '../lib/formato';
import { BarraEnergia } from './EditorEscalacao';
import { Escudo } from './Escudo';

const ORDEM_POSICAO = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];

export type Coluna =
  | 'pos'
  | 'nome'
  | 'clube'
  | 'pe'
  | 'forca'
  | 'energia'
  | 'idade'
  | 'salario'
  | 'valor'
  | 'contrato'
  | 'jogos'
  | 'gols'
  | 'assist'
  | 'cartoes'
  | 'nota'
  | 'carac';

const media = (j: Jogador) => {
  const t = j.estatisticas?.temporada;
  return t && t.jogos ? t.somaNotas / t.jogos : 0;
};

const CHAVES: Record<Coluna, (j: Jogador, e: EstadoJogo) => number | string> = {
  pos: (j) => ORDEM_POSICAO.indexOf(j.posicao),
  nome: (j) => j.nome,
  clube: (j, e) => e.clubes[j.clubeId]?.nome ?? 'zz',
  pe: (j) => j.pe,
  forca: (j) => -j.forca,
  energia: (j) => j.energia ?? 100,
  idade: (j, e) => e.ano - j.nascimento,
  salario: (j) => -j.salario,
  valor: (j) => -j.valor,
  contrato: (j) => j.contratoAte,
  jogos: (j) => -(j.estatisticas?.temporada.jogos ?? 0),
  gols: (j) => -(j.estatisticas?.temporada.gols ?? 0),
  assist: (j) => -(j.estatisticas?.temporada.assistencias ?? 0),
  cartoes: (j) => -((j.estatisticas?.temporada.amarelos ?? 0) + 3 * (j.estatisticas?.temporada.vermelhos ?? 0)),
  nota: (j) => -media(j),
  carac: (j) => (j.caracteristicas ?? []).join(),
};

const TITULOS: Record<Coluna, [string, string]> = {
  pos: ['P', 'Posição'],
  nome: ['Nome', 'Nome'],
  clube: ['Clube', 'Clube'],
  pe: ['Pé', 'Pé dominante'],
  forca: ['F', 'Força'],
  energia: ['Energia', 'Energia'],
  idade: ['Idade', 'Idade'],
  salario: ['Salário', 'Salário mensal'],
  valor: ['Valor', 'Valor de mercado'],
  contrato: ['Contrato', 'Contrato até'],
  jogos: ['J', 'Jogos na temporada'],
  gols: ['G', 'Gols na temporada'],
  assist: ['A', 'Assistências na temporada'],
  cartoes: ['Cart.', 'Cartões na temporada'],
  nota: ['Nota', 'Nota média na temporada'],
  carac: ['Caract.', 'Características'],
};

/** Tabela de jogadores ordenável por qualquer coluna; clicar na linha abre a ficha. */
export function TabelaJogadores({
  estado,
  jogadores,
  colunas,
  onAbrir,
  onMenu,
  destaque,
}: {
  estado: EstadoJogo;
  jogadores: Jogador[];
  colunas: Coluna[];
  onAbrir: (id: string) => void;
  /** Botão direito na linha: abre um menu de ações. */
  onMenu?: (id: string, x: number, y: number) => void;
  destaque?: Set<string>;
}) {
  const [ordem, setOrdem] = useState<{ col: Coluna; inv: boolean }>({ col: 'pos', inv: false });
  const chave = CHAVES[ordem.col];
  const lista = [...jogadores].sort((a, b) => {
    const x = chave(a, estado);
    const y = chave(b, estado);
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return (ordem.inv ? -c : c) || b.forca - a.forca;
  });

  return (
    <div className="rolagem-tabela">
      <table className="tabela clicavel tabela-jogadores">
        <thead>
          <tr>
            {colunas.map((c) => (
              <th
                key={c}
                title={`${TITULOS[c][1]} (clique para ordenar)`}
                className={`${c === 'nome' || c === 'clube' ? 'esq' : ''} ${ordem.col === c ? 'ordenada' : ''}`}
                onClick={() => setOrdem((o) => ({ col: c, inv: o.col === c ? !o.inv : false }))}
              >
                {TITULOS[c][0]}
                {ordem.col === c ? (ordem.inv ? ' ▲' : ' ▼') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lista.map((j) => {
            const t = j.estatisticas?.temporada;
            return (
              <tr
                key={j.id}
                className={`${destaque?.has(j.id) ? 'titular' : ''} ${j.lesao > 0 || j.suspensao > 0 ? 'indisponivel' : ''}`}
                onClick={() => onAbrir(j.id)}
                onContextMenu={
                  onMenu
                    ? (e) => {
                        e.preventDefault();
                        onMenu(j.id, e.clientX, e.clientY);
                      }
                    : undefined
                }
              >
                {colunas.map((c) => {
                  switch (c) {
                    case 'pos':
                      return (
                        <td key={c}>
                          <span className="pos">{j.posicao}</span>
                        </td>
                      );
                    case 'nome':
                      return (
                        <td key={c} className="esq nome-jogador">
                          <Estrela jogador={j} tamanho={14} />
                          {j.nome}
                          {j.lesao > 0 && (
                            <span className="situacao" title={`Lesionado (${j.lesao})`}>
                              {' '}
                              ✚{j.lesao}
                            </span>
                          )}
                          {j.suspensao > 0 && (
                            <span className="situacao" title="Suspenso">
                              {' '}
                              🟥
                            </span>
                          )}
                          {j.aVenda && <span className="tag-venda">à venda</span>}
                          {j.aEmprestimo && <span className="tag-venda emprestimo">empréstimo</span>}
                          {j.emprestimo && j.emprestimo.origemId !== j.clubeId && (
                            <span className="tag-venda emprestimo">emprestado</span>
                          )}
                        </td>
                      );
                    case 'clube': {
                      const cl = estado.clubes[j.clubeId];
                      return (
                        <td key={c} className="esq">
                          {cl ? (
                            <span className="clube-mini">
                              <Escudo clube={cl} tamanho={18} /> {cl.nome}
                            </span>
                          ) : (
                            <span className="tag-livre">{j.clubeId === LIVRE ? 'livre' : '—'}</span>
                          )}
                        </td>
                      );
                    }
                    case 'pe':
                      return <td key={c}>{j.pe}</td>;
                    case 'forca':
                      return (
                        <td key={c}>
                          <strong>{j.forca}</strong>
                        </td>
                      );
                    case 'energia':
                      return (
                        <td key={c}>
                          <BarraEnergia valor={j.energia ?? 100} comNumero />
                        </td>
                      );
                    case 'idade':
                      return <td key={c}>{estado.ano - j.nascimento}</td>;
                    case 'salario':
                      return <td key={c}>{j.clubeId === LIVRE ? '—' : dinheiro(j.salario)}</td>;
                    case 'valor':
                      return <td key={c}>{dinheiro(j.valor)}</td>;
                    case 'contrato':
                      return (
                        <td key={c} className={j.contratoAte <= estado.ano && j.clubeId !== LIVRE ? 'negativo' : ''}>
                          {j.clubeId === LIVRE ? '—' : j.contratoAte}
                        </td>
                      );
                    case 'jogos':
                      return <td key={c}>{t?.jogos ?? 0}</td>;
                    case 'gols':
                      return <td key={c}>{t?.gols ?? 0}</td>;
                    case 'assist':
                      return <td key={c}>{t?.assistencias ?? 0}</td>;
                    case 'cartoes':
                      return (
                        <td key={c}>
                          {(t?.amarelos ?? 0) > 0 && `${t!.amarelos}🟨`}
                          {(t?.vermelhos ?? 0) > 0 && ` ${t!.vermelhos}🟥`}
                        </td>
                      );
                    case 'nota':
                      return <td key={c}>{t?.jogos ? (t.somaNotas / t.jogos).toFixed(1) : '—'}</td>;
                    case 'carac':
                      return (
                        <td
                          key={c}
                          className="carac"
                          title={(j.caracteristicas ?? []).map((x) => CARACTERISTICAS[x].nome).join(', ')}
                        >
                          {(j.caracteristicas ?? []).map((x) => CARACTERISTICAS[x].sigla).join('/')}
                        </td>
                      );
                  }
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {lista.length === 0 && <p className="vazio">Nenhum jogador encontrado.</p>}
    </div>
  );
}
