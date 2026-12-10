import {
  classificacaoDe,
  ehUsuario,
  elencoDo,
  forcaMediaPorReputacao,
  motivoRecusaEmprestimo,
  NOME_POSICAO,
  podeTransferir,
  precoJunior,
  precoPedido,
  salarioPedido,
  taxaEmprestimo,
  type EstadoJogo,
  type Jogador,
} from '@footboss/engine';
import { ChevronLeft, ChevronRight, Trophy, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CampoDinheiro, FichaJogador } from '../../components/FichaJogador';
import { Escudo } from '../../components/Escudo';
import { GaleriaTrofeus, totalTrofeus } from '../../components/GaleriaTrofeus';
import { TabelaJogadores } from '../../components/TabelaJogadores';
import { dinheiro, numero } from '../../lib/formato';
import { useJogo, useTecnico } from '../../store/jogo';

type Menu = { id: string; x: number; y: number; junior: boolean };

/**
 * Times: escolha campeonato e clube nas listas e veja o elenco e os juniores de
 * qualquer clube. Botão direito num jogador abre as ações (proposta, empréstimo, contrato).
 */
export function AbaTimes() {
  const estado = useJogo((s) => s.estado)!;
  const executar = useJogo((s) => s.executar);
  const { clubeId: meuId } = useTecnico();
  const meuCamp = estado.campeonatos.find((c) => c.clubeIds.includes(meuId))?.id ?? estado.campeonatos[0]!.id;
  const [campId, setCampId] = useState(meuCamp);
  const clubesDoCamp = useMemo(
    () =>
      estado.campeonatos
        .find((c) => c.id === campId)!
        .clubeIds.map((id) => estado.clubes[id]!)
        .sort((a, b) => a.nome.localeCompare(b.nome)),
    [estado, campId],
  );
  const [clubeId, setClubeId] = useState(meuId);
  const clube = estado.clubes[clubeId] ?? clubesDoCamp[0]!;
  const [lista, setLista] = useState<'elenco' | 'juniores'>('elenco');
  const [menu, setMenu] = useState<Menu | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const [junior, setJunior] = useState<string | null>(null);
  const [galeria, setGaleria] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  const elenco = elencoDo(estado, clube.id);
  const juniores = estado.juniores?.[clube.id] ?? [];
  const meu = clube.id === meuId;
  const humano = !meu && ehUsuario(estado, clube.id);
  const tecnico = estado.tecnicos.find((t) => !t.demissao && t.clubeId === clube.id);
  const camp = estado.campeonatos.find((c) => c.clubeIds.includes(clube.id));
  const pos = camp ? classificacaoDe(estado, camp.id).findIndex((l) => l.clubeId === clube.id) + 1 : 0;
  const forca = elenco.length
    ? Math.round(
        [...elenco]
          .sort((a, b) => b.forca - a.forca)
          .slice(0, 11)
          .reduce((s, j) => s + j.forca, 0) / Math.min(11, elenco.length),
      )
    : 0;

  const indice = clubesDoCamp.findIndex((c) => c.id === clube.id);
  const mover = (d: number) => {
    const n = clubesDoCamp[(indice + d + clubesDoCamp.length) % clubesDoCamp.length]!;
    setClubeId(n.id);
    setAviso(null);
  };
  const rodar = async (p: Promise<{ ok: boolean; texto: string }>, seOk?: string) => {
    setMenu(null);
    const r = await p;
    setAviso(r.ok && seOk ? { ok: true, texto: seOk } : r);
  };

  useEffect(() => {
    if (!menu) return;
    const fechar = () => setMenu(null);
    window.addEventListener('click', fechar);
    window.addEventListener('keydown', fechar);
    window.addEventListener('wheel', fechar, { passive: true });
    return () => {
      window.removeEventListener('click', fechar);
      window.removeEventListener('keydown', fechar);
      window.removeEventListener('wheel', fechar);
    };
  }, [menu]);

  return (
    <div className="cartao aba-times">
      <header className="times-topo">
        <div className="times-selects">
          <select
            className="campo"
            value={campId}
            onChange={(e) => {
              setCampId(e.target.value);
              const c = estado.campeonatos.find((x) => x.id === e.target.value)!;
              setClubeId([...c.clubeIds].sort((a, b) => estado.clubes[a]!.nome.localeCompare(estado.clubes[b]!.nome))[0]!);
            }}
          >
            {estado.campeonatos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          <select className="campo" value={clube.id} onChange={(e) => setClubeId(e.target.value)}>
            {clubesDoCamp.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          <button className="botao icone" title="Clube anterior" onClick={() => mover(-1)}>
            <ChevronLeft size={20} />
          </button>
          <button className="botao icone" title="Próximo clube" onClick={() => mover(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="times-clube">
          <Escudo clube={clube} tamanho={64} />
          <div>
            <h2>{clube.nome}</h2>
            <small>
              {clube.cidade} · {clube.estadio} ({numero(clube.capacidade)}) · técnico {tecnico ? tecnico.nome : 'da IA'}
            </small>
            <small>
              {camp ? `${pos}º na ${camp.nome}` : ''} · força dos titulares {forca} (média da divisão{' '}
              {Math.round(forcaMediaPorReputacao(clube.reputacao))}) · caixa {dinheiro(clube.caixa)}
            </small>
          </div>
          <button className="botao pequeno botao-trofeus" onClick={() => setGaleria(true)}>
            <Trophy size={16} /> Troféus ({totalTrofeus(estado, clube.id)})
          </button>
        </div>
      </header>

      <div className="times-barra">
        <div className="segmentado">
          <button className={lista === 'elenco' ? 'ativo' : ''} onClick={() => setLista('elenco')}>
            Elenco ({elenco.length})
          </button>
          <button className={lista === 'juniores' ? 'ativo' : ''} onClick={() => setLista('juniores')}>
            Juniores ({juniores.length})
          </button>
        </div>
        <small className="suave">
          {humano
            ? 'Clube de outro técnico humano: botão direito para propor compra ou empréstimo; ele aceita ou recusa nas mensagens.'
            : meu
              ? 'Seu clube. Botão direito num jogador para vender ou emprestar.'
              : `Botão direito num jogador: proposta, empréstimo e contrato. ${podeTransferir(estado) ? 'Janela de transferências aberta.' : 'Janela fechada: dá para ver, mas não negociar.'}`}
        </small>
      </div>
      {aviso && <p className={`aviso-bloco ${aviso.ok ? 'sucesso' : ''}`}>{aviso.texto}</p>}

      {lista === 'elenco' ? (
        <TabelaJogadores
          key={clube.id}
          estado={estado}
          jogadores={elenco}
          colunas={['pos', 'nome', 'forca', 'idade', 'valor', 'salario', 'contrato', 'jogos', 'gols', 'nota', 'carac']}
          onAbrir={setFicha}
          onMenu={(id, x, y) => setMenu({ id, x, y, junior: false })}
        />
      ) : juniores.length ? (
        <TabelaJogadores
          key={`${clube.id}-j`}
          estado={estado}
          jogadores={juniores}
          colunas={['pos', 'nome', 'forca', 'idade', 'valor', 'carac']}
          onAbrir={(id) => !meu && !humano && setJunior(id)}
          onMenu={(id, x, y) => setMenu({ id, x, y, junior: true })}
        />
      ) : (
        <p className="vazio">Nenhum garoto na base deste clube.</p>
      )}

      {menu && (
        <MenuJogador
          estado={estado}
          menu={menu}
          meu={meu}
          meuId={meuId}
          humano={humano}
          j={menu.junior ? juniores.find((x) => x.id === menu.id) : estado.jogadores[menu.id]}
          onFicha={() => {
            setMenu(null);
            if (menu.junior) setJunior(menu.id);
            else setFicha(menu.id);
          }}
          onAcao={rodar}
        />
      )}
      {ficha && <FichaJogador jogadorId={ficha} onFechar={() => setFicha(null)} />}
      {junior && juniores.some((x) => x.id === junior) && (
        <PropostaJunior
          estado={estado}
          j={juniores.find((x) => x.id === junior)!}
          podeNegociar={!meu && !humano}
          onFechar={() => setJunior(null)}
          onPropor={async (valor) => {
            const r = await executar('proporJunior', junior, valor);
            setAviso(r);
            if (r.ok) setJunior(null);
            return r;
          }}
        />
      )}
      {galeria && <GaleriaTrofeus estado={estado} clubeId={clube.id} onFechar={() => setGaleria(false)} />}
    </div>
  );
}

/** Menu do botão direito: contrato resumido no topo e as ações possíveis. */
function MenuJogador({
  estado,
  menu,
  meu,
  meuId,
  humano,
  j,
  onFicha,
  onAcao,
}: {
  estado: EstadoJogo;
  menu: Menu;
  meuId: string;
  meu: boolean;
  humano: boolean;
  j: Jogador | undefined;
  onFicha: () => void;
  onAcao: (p: Promise<{ ok: boolean; texto: string }>, seOk?: string) => void;
}) {
  const executar = useJogo((s) => s.executar);
  if (!j) return null;
  const x = Math.min(menu.x, window.innerWidth - 290);
  const y = Math.min(menu.y, window.innerHeight - 260);
  const aberta = podeTransferir(estado);
  const recusa = !menu.junior && !meu && !humano ? motivoRecusaEmprestimo(estado, j) : null;
  return (
    <div className="menu-contexto" style={{ left: x, top: y }} onClick={(e) => e.stopPropagation()} role="menu">
      <div className="menu-contexto-topo">
        <strong>{j.nome}</strong>
        <small>
          {NOME_POSICAO[j.posicao]} · {estado.ano - j.nascimento} anos · força {j.forca} · potencial {j.potencial}
        </small>
        {menu.junior ? (
          <small>Juniores · pedem {dinheiro(precoJunior(estado, j))}</small>
        ) : (
          <small>
            Contrato até {j.contratoAte} · {dinheiro(j.salario)}/mês
            {!meu && !humano && ` · pedem ${dinheiro(precoPedido(estado, j))}`}
          </small>
        )}
      </div>
      <button role="menuitem" onClick={onFicha}>
        {menu.junior ? 'Ver garoto' : 'Ver ficha e contrato'}
      </button>
      {!meu && !menu.junior && (
        <>
          <button role="menuitem" disabled={!aberta} onClick={onFicha}>
            Fazer proposta de compra…
            <small>quer {dinheiro(salarioPedido(estado, j, meuId))}/mês</small>
          </button>
          <button
            role="menuitem"
            disabled={!aberta || !!recusa}
            title={recusa ?? undefined}
            onClick={() => onAcao(executar('pedirEmprestimo', j.id))}
          >
            Pedir empréstimo
            <small>{recusa ?? `taxa ${dinheiro(taxaEmprestimo(j))} + salário${humano ? ' · o técnico decide' : ''}`}</small>
          </button>
        </>
      )}
      {!humano && !meu && menu.junior && (
        <button role="menuitem" disabled={!aberta} onClick={onFicha}>
          Fazer proposta pelo garoto…
        </button>
      )}
      {meu && !menu.junior && (
        <>
          <button
            role="menuitem"
            onClick={() =>
              onAcao(
                executar('colocarAVenda', j.id, !j.aVenda),
                `${j.nome} ${j.aVenda ? 'saiu da' : 'entrou na'} lista de venda.`,
              )
            }
          >
            {j.aVenda ? 'Tirar da lista de venda' : 'Colocar à venda'}
          </button>
          <button
            role="menuitem"
            onClick={() =>
              onAcao(
                executar('colocarParaEmprestimo', j.id, !j.aEmprestimo),
                `${j.nome} ${j.aEmprestimo ? 'não está mais' : 'agora está'} disponível para empréstimo.`,
              )
            }
          >
            {j.aEmprestimo ? 'Tirar da lista de empréstimo' : 'Disponível para empréstimo'}
          </button>
        </>
      )}
    </div>
  );
}

/** Garoto da base de outro clube: dados e proposta. */
function PropostaJunior({
  estado,
  j,
  podeNegociar,
  onFechar,
  onPropor,
}: {
  estado: EstadoJogo;
  j: Jogador;
  podeNegociar: boolean;
  onFechar: () => void;
  onPropor: (valor: number) => Promise<{ ok: boolean; texto: string }>;
}) {
  const pedido = precoJunior(estado, j);
  const [valor, setValor] = useState(pedido);
  const [resposta, setResposta] = useState<{ ok: boolean; texto: string } | null>(null);
  const { clubeId } = useTecnico();
  const dono = estado.clubes[j.clubeId];
  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="modal-caixa proposta-junior">
        <header className="pre-jogo-topo">
          {dono && <Escudo clube={dono} tamanho={48} />}
          <div>
            <small>Juniores {dono ? `${dono.feminino ? 'da' : 'do'} ${dono.nome}` : ''}</small>
            <h2>{j.nome}</h2>
          </div>
          <button className="botao icone" title="Fechar" onClick={onFechar}>
            <X size={20} />
          </button>
        </header>
        <dl className="ficha">
          <dt>Posição</dt>
          <dd>{NOME_POSICAO[j.posicao]}</dd>
          <dt>Idade</dt>
          <dd>{estado.ano - j.nascimento} anos</dd>
          <dt>Força</dt>
          <dd>{j.forca}</dd>
          <dt>Potencial</dt>
          <dd>{j.potencial >= 80 ? `${j.potencial} · pode virar estrela` : j.potencial}</dd>
          <dt>Valor</dt>
          <dd>{dinheiro(j.valor)}</dd>
        </dl>
        {podeNegociar && (
          <div className="linha-form">
            <strong>Fazer proposta</strong>
            <small>
              {dono?.nome} pede {dinheiro(pedido)} · seu caixa {dinheiro(estado.clubes[clubeId]!.caixa)} · ele vai para a sua base
            </small>
            <CampoDinheiro rotulo="Valor" valor={valor} onChange={setValor} />
            <button
              className="botao primario"
              disabled={!podeTransferir(estado)}
              onClick={() => void onPropor(valor).then(setResposta)}
            >
              {podeTransferir(estado) ? 'Enviar proposta' : 'Janela fechada'}
            </button>
          </div>
        )}
        {resposta && !resposta.ok && <p className="aviso-bloco">{resposta.texto}</p>}
      </div>
    </div>
  );
}
