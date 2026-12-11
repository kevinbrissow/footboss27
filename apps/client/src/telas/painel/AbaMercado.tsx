import { ehUsuario, LIVRE, podeTransferir, type Posicao } from '@footboss/engine';
import { useMemo, useState } from 'react';
import { FichaJogador } from '../../components/FichaJogador';
import { TabelaJogadores } from '../../components/TabelaJogadores';
import { dinheiro } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';

const POSICOES: Posicao[] = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'];
const POR_PAGINA = 100;

/** Procura de jogadores: filtros, lista e ficha com proposta. */
export function AbaMercado() {
  const estado = useJogo((s) => s.estado)!;
  const { clubeId: meuId } = useTecnico();
  const [nome, setNome] = useState('');
  const [posicao, setPosicao] = useState<'' | Posicao>('');
  const [forcaMin, setForcaMin] = useState(0);
  const [idadeMax, setIdadeMax] = useState(40);
  const [precoMax, setPrecoMax] = useState(0);
  const [origem, setOrigem] = useState<'todos' | 'livres' | 'venda' | 'emprestados'>('todos');
  const [aberto, setAberto] = useState<string | null>(null);
  const [time, setTime] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);

  const resultado = useMemo(() => {
    const busca = nome.trim().toLowerCase();
    return Object.values(estado.jogadores)
      .filter(
        (j) =>
          j.clubeId !== meuId &&
          (origem === 'emprestados' ? j.emprestimo?.origemId === meuId : !ehUsuario(estado, j.clubeId)) &&
          (!time || j.clubeId === time) &&
          (!busca || j.nome.toLowerCase().includes(busca)) &&
          (!posicao || j.posicao === posicao) &&
          j.forca >= forcaMin &&
          estado.ano - j.nascimento <= idadeMax &&
          (!precoMax || j.valor <= precoMax) &&
          (origem === 'todos' || origem === 'emprestados' || (origem === 'livres' ? j.clubeId === LIVRE : j.aVenda)),
      )
      .sort((a, b) => b.forca - a.forca);
  }, [estado, meuId, nome, posicao, forcaMin, idadeMax, precoMax, origem, time]);
  const visiveis = resultado.slice(0, limite);
  // Clubes para o filtro, por divisão.
  const divisoes = [...estado.campeonatos].sort((a, b) => a.nivel - b.nivel);

  const aberta = podeTransferir(estado);
  return (
    <div className="cartao">
      <h2>
        Procurar jogadores{' '}
        <small className={`sub ${aberta ? '' : 'negativo'}`}>
          {aberta ? 'Janela de transferências aberta' : 'Janela fechada: só dá para contratar jogadores livres'} · caixa{' '}
          {dinheiro(estado.clubes[meuId]!.caixa)}
        </small>
      </h2>
      <div className="filtros">
        <input className="campo" placeholder="Nome do jogador" value={nome} onChange={(e) => setNome(e.target.value)} />
        <select
          className="campo"
          value={time}
          onChange={(e) => {
            setTime(e.target.value);
            setLimite(POR_PAGINA);
          }}
          aria-label="Time"
        >
          <option value="">Todos os times</option>
          <option value={LIVRE}>Sem clube</option>
          {divisoes.map((d) => (
            <optgroup key={d.id} label={d.nome}>
              {[...d.clubeIds]
                .filter((id) => id !== meuId)
                .sort((a, b) => estado.clubes[a]!.nome.localeCompare(estado.clubes[b]!.nome))
                .map((id) => (
                  <option key={id} value={id}>
                    {estado.clubes[id]!.nome}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <select className="campo" value={posicao} onChange={(e) => setPosicao(e.target.value as Posicao | '')}>
          <option value="">Todas as posições</option>
          {POSICOES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <label className="campo-rotulo">
          Força mín.
          <input
            className="campo curto"
            type="number"
            min={0}
            max={99}
            value={forcaMin}
            onChange={(e) => setForcaMin(Number(e.target.value))}
          />
        </label>
        <label className="campo-rotulo">
          Idade máx.
          <input
            className="campo curto"
            type="number"
            min={16}
            max={45}
            value={idadeMax}
            onChange={(e) => setIdadeMax(Number(e.target.value))}
          />
        </label>
        <select className="campo" value={precoMax} onChange={(e) => setPrecoMax(Number(e.target.value))}>
          <option value={0}>Qualquer valor</option>
          {[500e3, 1e6, 3e6, 5e6, 10e6, 20e6, 50e6].map((v) => (
            <option key={v} value={v}>
              até {dinheiro(v)}
            </option>
          ))}
        </select>
        <div className="segmentado">
          {(
            [
              ['todos', 'Todos'],
              ['livres', 'Sem clube'],
              ['venda', 'À venda'],
              ['emprestados', 'Meus emprestados'],
            ] as const
          ).map(([v, r]) => (
            <button key={v} className={origem === v ? 'ativo' : ''} onClick={() => setOrigem(v)}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <TabelaJogadores
        estado={estado}
        jogadores={visiveis}
        colunas={['pos', 'nome', 'clube', 'forca', 'idade', 'valor', 'salario', 'contrato', 'jogos', 'gols', 'nota', 'carac']}
        onAbrir={setAberto}
      />
      <p className="vazio">
        {resultado.length} jogador(es) encontrados{visiveis.length < resultado.length ? `, mostrando ${visiveis.length}` : ''}.{' '}
        {visiveis.length < resultado.length && (
          <>
            <button className="botao pequeno" onClick={() => setLimite((l) => l + POR_PAGINA)}>
              Mostrar mais {Math.min(POR_PAGINA, resultado.length - visiveis.length)}
            </button>{' '}
            <button className="botao pequeno" onClick={() => setLimite(resultado.length)}>
              Mostrar todos
            </button>
          </>
        )}
      </p>
      {aberto && <FichaJogador jogadorId={aberto} onFechar={() => setAberto(null)} />}
    </div>
  );
}
