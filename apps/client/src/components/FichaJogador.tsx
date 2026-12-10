import { Estrela } from './Estrela';
import {
  CARACTERISTICAS,
  dispensar,
  ehUsuario,
  LIVRE,
  podeTransferir,
  precoPedido,
  proporContratacao,
  pedirEmprestimo,
  taxaEmprestimo,
  motivoRecusaEmprestimo,
  colocarAVenda,
  colocarParaEmprestimo,
  renovarContrato,
  salarioPedido,
  type Estatisticas,
  type EstadoJogo,
  type Jogador,
} from '@footboss/engine';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { dinheiro } from '../lib/formato';
import { useJogo, useTecnico } from '../store/jogo';
import { BarraEnergia } from './EditorEscalacao';
import { Escudo } from './Escudo';

const PE = { D: 'Direito', E: 'Esquerdo', A: 'Ambidestro' } as const;
export const mediaNota = (e: Estatisticas) => (e.jogos ? (e.somaNotas / e.jogos).toFixed(1) : '—');

/** Ficha do jogador: dados, características, números e as ações de mercado. */
export function FichaJogador({ jogadorId, onFechar }: { jogadorId: string; onFechar: () => void }) {
  const estado = useJogo((s) => s.estado)!;
  const executar = useJogo((s) => s.executar);
  const { clubeId: meuId, tecnico } = useTecnico();
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [confirmarDispensa, setConfirmarDispensa] = useState(false);
  const j = estado.jogadores[jogadorId];

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);

  if (!j) return null;
  const clube = estado.clubes[j.clubeId];
  const meu = j.clubeId === meuId;
  const deOutroHumano = !meu && ehUsuario(estado, j.clubeId);
  const idade = estado.ano - j.nascimento;
  const rodar = async (f: Parameters<typeof executar>[0]) => setAviso(await executar(f));

  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha de ${j.nome}`}
      onClick={(e) => e.target === e.currentTarget && onFechar()}
    >
      <div className="modal-caixa ficha-jogador">
        <header className="pre-jogo-topo">
          {clube ? <Escudo clube={clube} tamanho={56} /> : <span className="sem-clube">Sem clube</span>}
          <div>
            <small>
              {clube?.nome ?? 'Jogador livre'} · nº {j.numero}
            </small>
            <h2>
              <Estrela jogador={j} tamanho={22} /> {j.nome}
            </h2>
          </div>
          <div className="forca-grande" title="Força">
            {j.forca}
          </div>
          <button className="botao icone" title="Fechar (Esc)" onClick={onFechar}>
            <X size={20} />
          </button>
        </header>

        <div className="grade-2">
          <dl className="ficha">
            <dt>Posição</dt>
            <dd>
              {j.posicao}
              {j.posicoesSecundarias.length > 0 && <small> (também {j.posicoesSecundarias.join(', ')})</small>}
            </dd>
            <dt>Idade</dt>
            <dd>
              {idade} anos · {j.nacionalidade}
            </dd>
            <dt>Pé</dt>
            <dd>{PE[j.pe]}</dd>
            <dt>Características</dt>
            <dd>{(j.caracteristicas ?? []).map((c) => CARACTERISTICAS[c].nome).join(' e ')}</dd>
            <dt>Potencial</dt>
            <dd>{j.potencial}</dd>
            <dt>Energia</dt>
            <dd>
              <BarraEnergia valor={j.energia ?? 100} comNumero />
            </dd>
            <dt>Valor</dt>
            <dd>{dinheiro(j.valor)}</dd>
            <dt>Salário</dt>
            <dd>{j.clubeId === LIVRE ? '—' : `${dinheiro(j.salario)}/mês`}</dd>
            <dt>Contrato até</dt>
            <dd>{j.clubeId === LIVRE ? '—' : j.contratoAte}</dd>
            <dt>Situação</dt>
            <dd>
              {j.lesao > 0 ? `✚ lesionado (${j.lesao} rodada(s))` : j.suspensao > 0 ? '🟥 suspenso' : 'apto'}
              {j.amarelos > 0 && ` · ${j.amarelos} 🟨`}
              {j.aVenda && ' · à venda'}
              {j.aEmprestimo && ' · disponível para empréstimo'}
              {j.emprestimo &&
                ` · emprestado ${estado.clubes[j.emprestimo.origemId]?.feminino ? 'pela' : 'pelo'} ${estado.clubes[j.emprestimo.origemId]?.nome ?? '?'} até o fim de ${j.emprestimo.ate}`}
            </dd>
          </dl>

          <table className="tabela estatisticas">
            <thead>
              <tr>
                <th />
                <th>Temporada</th>
                <th>Carreira</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Jogos', 'jogos'],
                  ['Gols', 'gols'],
                  ['Assistências', 'assistencias'],
                  ['Amarelos', 'amarelos'],
                  ['Vermelhos', 'vermelhos'],
                ] as const
              ).map(([rotulo, k]) => (
                <tr key={k}>
                  <td className="esq">{rotulo}</td>
                  <td>{j.estatisticas?.temporada[k] ?? 0}</td>
                  <td>{j.estatisticas?.carreira[k] ?? 0}</td>
                </tr>
              ))}
              <tr>
                <td className="esq">Nota média</td>
                <td>{j.estatisticas ? mediaNota(j.estatisticas.temporada) : '—'}</td>
                <td>{j.estatisticas ? mediaNota(j.estatisticas.carreira) : '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {aviso && <p className={`aviso-bloco ${aviso.ok ? 'sucesso' : ''}`}>{aviso.texto}</p>}

        {tecnico.demissao ? null : meu ? (
          <div className="acoes-ficha">
            <Renovacao
              estado={estado}
              j={j}
              clubeId={meuId}
              onRenovar={(anos, sal) => void rodar((e, v) => renovarContrato(e, v, j.id, anos, sal))}
            />
            <div className="acoes">
              <button className="botao" onClick={() => void rodar((e, v) => colocarAVenda(e, v, j.id, !j.aVenda))}>
                {j.aVenda ? 'Tirar da lista de venda' : 'Colocar à venda'}
              </button>
              <button className="botao" onClick={() => void rodar((e, v) => colocarParaEmprestimo(e, v, j.id, !j.aEmprestimo))}>
                {j.aEmprestimo ? 'Tirar da lista de empréstimo' : 'Disponível para empréstimo'}
              </button>
              {confirmarDispensa ? (
                <>
                  <span className="aviso">Multa de {dinheiro(j.salario * 3)}. Confirmar?</span>
                  <button className="botao perigo" onClick={() => void rodar((e, v) => dispensar(e, v, j.id)).then(onFechar)}>
                    Dispensar
                  </button>
                  <button className="botao" onClick={() => setConfirmarDispensa(false)}>
                    Não
                  </button>
                </>
              ) : (
                <button className="botao perigo" onClick={() => setConfirmarDispensa(true)}>
                  Dispensar
                </button>
              )}
            </div>
          </div>
        ) : deOutroHumano ? (
          <p className="vazio">Jogador de outro técnico humano.</p>
        ) : (
          <>
            <Proposta
              estado={estado}
              j={j}
              clubeId={meuId}
              onPropor={(valor, sal, anos) => void rodar((e, v) => proporContratacao(e, v, j.id, valor, sal, anos))}
            />
            {j.clubeId !== LIVRE && !j.emprestimo && (
              <div className="linha-form">
                <strong>Pedir emprestado</strong>
                <small>
                  Até o fim da temporada · taxa {dinheiro(taxaEmprestimo(j))} · você paga o salário ({dinheiro(j.salario)}/mês)
                  {motivoRecusaEmprestimo(estado, j) ? ` · ${motivoRecusaEmprestimo(estado, j)}` : ''}
                </small>
                <button
                  className="botao"
                  disabled={!podeTransferir(estado)}
                  onClick={() => void rodar((e, v) => pedirEmprestimo(e, v, j.id))}
                >
                  Pedir empréstimo
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function CampoDinheiro({ valor, onChange, rotulo }: { valor: number; onChange: (v: number) => void; rotulo: string }) {
  return (
    <label className="campo-rotulo">
      {rotulo}
      <input
        className="campo"
        inputMode="numeric"
        value={valor.toLocaleString('pt-BR')}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '')) || 0)}
      />
    </label>
  );
}

function Anos({ anos, onChange }: { anos: number; onChange: (n: number) => void }) {
  return (
    <label className="campo-rotulo">
      Contrato
      <select className="campo" value={anos} onChange={(e) => onChange(Number(e.target.value))}>
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n} ano{n > 1 ? 's' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

function Renovacao({
  estado,
  j,
  clubeId,
  onRenovar,
}: {
  estado: EstadoJogo;
  j: Jogador;
  clubeId: string;
  onRenovar: (anos: number, salario: number) => void;
}) {
  const pedido = salarioPedido(estado, j, clubeId);
  const [salario, setSalario] = useState(pedido);
  const [anos, setAnos] = useState(2);
  return (
    <div className="linha-form">
      <strong>Renovar contrato</strong>
      <small>Ele pede {dinheiro(pedido)}/mês</small>
      <CampoDinheiro rotulo="Salário" valor={salario} onChange={setSalario} />
      <Anos anos={anos} onChange={setAnos} />
      <button className="botao primario" onClick={() => onRenovar(anos, salario)}>
        Renovar
      </button>
    </div>
  );
}

function Proposta({
  estado,
  j,
  clubeId,
  onPropor,
}: {
  estado: EstadoJogo;
  j: Jogador;
  clubeId: string;
  onPropor: (valor: number, salario: number, anos: number) => void;
}) {
  const livre = j.clubeId === LIVRE;
  const pedido = precoPedido(estado, j);
  const salarioQuer = salarioPedido(estado, j, clubeId);
  const [valor, setValor] = useState(pedido);
  const [salario, setSalario] = useState(salarioQuer);
  const [anos, setAnos] = useState(3);
  const caixa = estado.clubes[clubeId]!.caixa;
  const fechada = !livre && !podeTransferir(estado);
  return (
    <div className="linha-form">
      <strong>{livre ? 'Contratar jogador livre' : 'Fazer proposta'}</strong>
      <small>
        {livre ? 'Sem custo de transferência' : `Pedem ${dinheiro(pedido)}`} · quer {dinheiro(salarioQuer)}/mês · seu caixa{' '}
        {dinheiro(caixa)}
      </small>
      {!livre && <CampoDinheiro rotulo="Valor" valor={valor} onChange={setValor} />}
      <CampoDinheiro rotulo="Salário" valor={salario} onChange={setSalario} />
      <Anos anos={anos} onChange={setAnos} />
      <button
        className="botao primario"
        disabled={fechada}
        title={fechada ? 'Janela de transferências fechada' : undefined}
        onClick={() => onPropor(livre ? 0 : valor, salario, anos)}
      >
        {fechada ? 'Janela fechada' : 'Enviar proposta'}
      </button>
    </div>
  );
}
