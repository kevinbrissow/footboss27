import {
  campeonatoDo,
  metaDaDiretoria,
  momentoDaData,
  naoLidas,
  partidasDaRodada,
  situacaoJanela,
  temporadaEncerrada,
} from '@footboss/engine';
import {
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  Home,
  Landmark,
  LayoutDashboard,
  LogOut,
  Mail,
  Settings,
  Shield,
  Trophy,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { MedidoresConfianca } from '../components/Confianca';
import { Escudo } from '../components/Escudo';
import { Celebracao } from '../components/Celebracao';
import { BarraOnline } from '../components/BarraOnline';
import { sair } from '../online/rede';
import { Demissao } from './Demissao';
import { dinheiro } from '../lib/formato';
import { useJogo, useTecnico } from '../store/jogo';
import { Configuracoes } from './Configuracoes';
import { PreJogo } from './painel/PreJogo';
import { AbaClassificacao } from './painel/AbaClassificacao';
import { Historia } from './painel/Historia';
import { AbaClube } from './painel/AbaClube';
import { AbaFinancas } from './painel/AbaFinancas';
import { AbaEstatisticas } from './painel/AbaEstatisticas';
import { AbaElenco } from './painel/AbaElenco';
import { AbaMensagens } from './painel/AbaMensagens';
import { ContextoPainel } from './painel/contexto';
import { AbaMercado } from './painel/AbaMercado';
import { AbaRodada } from './painel/AbaRodada';
import { AbaTatica } from './painel/AbaTatica';
import { AbaTimes } from './painel/AbaTimes';

const ABAS: Record<string, { titulo: string; Icone: LucideIcon; Componente: () => React.JSX.Element }> = {
  rodada: { titulo: 'Início', Icone: LayoutDashboard, Componente: AbaRodada },
  elenco: { titulo: 'Elenco', Icone: Users, Componente: AbaElenco },
  tatica: { titulo: 'Tática', Icone: ClipboardList, Componente: AbaTatica },
  classificacao: { titulo: 'Campeonato', Icone: Trophy, Componente: AbaClassificacao },
  estatisticas: { titulo: 'Estatísticas', Icone: BarChart3, Componente: AbaEstatisticas },
  mercado: { titulo: 'Transferências', Icone: ArrowLeftRight, Componente: AbaMercado },
  times: { titulo: 'Clubes', Icone: Shield, Componente: AbaTimes },
  clube: { titulo: 'Meu clube', Icone: Landmark, Componente: AbaClube },
  financas: { titulo: 'Finanças', Icone: Wallet, Componente: AbaFinancas },
};
type Aba = string;

export function Painel() {
  const estado = useJogo((s) => s.estado)!;
  const { irPara, erro, verTecnico, cancelarEscalacao } = useJogo();
  const fila = useJogo((s) => s.filaEscalacao);
  const { tecnico, indice, clubeId } = useTecnico();
  const [aba, setAba] = useState<Aba>('rodada');
  const [configurando, setConfigurando] = useState(false);
  const [central, setCentral] = useState<{ inicial?: number } | null>(null);
  const [tabela, setTabela] = useState(false);
  const [historia, setHistoria] = useState(false);
  const online = useJogo((s) => s.online);
  const sairOnline = useJogo((s) => s.sairOnline);
  const [saindo, setSaindo] = useState(false);
  const clube = estado.clubes[clubeId]!;
  const camp = campeonatoDo(estado, clube.id);
  const { Componente } = ABAS[aba] ?? ABAS.rodada!;
  const meta = metaDaDiretoria(estado, clube.id);
  const momento = momentoDaData(estado, estado.rodadaAtual);
  const rodadasDoCamp = estado.partidas.reduce(
    (m, p) => (p.campeonatoId === camp?.id ? Math.max(m, p.rodadaCamp ?? p.rodada) : m),
    0,
  );
  const proxima = fila
    ? partidasDaRodada(estado, estado.rodadaAtual).find((p) => p.mandanteId === clubeId || p.visitanteId === clubeId)
    : undefined;

  const seletor = online ? (
    <BarraOnline />
  ) : (
    estado.tecnicos.length > 1 && (
      <nav className="seletor-tecnicos" aria-label="Técnicos">
        {estado.tecnicos.map((t, i) => (
          <button key={i} className={i === indice ? 'ativa' : ''} onClick={() => verTecnico(i)} disabled={!!fila}>
            <Escudo clube={estado.clubes[t.clubeId]!} tamanho={24} />
            {t.nome}
            {t.demissao && <small>(sem clube)</small>}
          </button>
        ))}
      </nav>
    )
  );
  const novas = naoLidas(estado, indice);
  const botoesTopo = (
    <div className="topo-botoes">
      {!tecnico.demissao && (
        <button className="botao icone com-contador" title="Central de mensagens" onClick={() => setCentral({})}>
          <Mail size={22} />
          {novas > 0 && <span className="contador">{novas}</span>}
        </button>
      )}
      <button
        className="botao icone"
        title="História: campeões, artilheiros, times ideais e Bola de Ouro"
        onClick={() => setHistoria(true)}
      >
        <Landmark size={22} />
      </button>
      <button className="botao icone" title="Configurações" onClick={() => setConfigurando(true)}>
        <Settings size={22} />
      </button>
      {online ? (
        saindo ? (
          <>
            <button
              className="botao perigo"
              onClick={() => {
                sair();
                sairOnline();
              }}
            >
              {online.anfitriao ? 'Encerrar a sala?' : 'Sair da sala?'}
            </button>
            <button className="botao" onClick={() => setSaindo(false)}>
              Não
            </button>
          </>
        ) : (
          <button
            className="botao icone"
            title={online.anfitriao ? 'Encerrar a sala (o jogo fica salvo aqui)' : 'Sair da sala'}
            onClick={() => setSaindo(true)}
          >
            <LogOut size={22} />
          </button>
        )
      ) : (
        <button className="botao icone" title="Menu principal (o jogo é salvo automaticamente)" onClick={() => irPara('menu')}>
          <Home size={22} />
        </button>
      )}
    </div>
  );
  const extras = (
    <>
      {fila && <PreJogo key={fila[0]} estado={estado} partida={proxima} onFechar={cancelarEscalacao} />}
      {configurando && <Configuracoes onFechar={() => setConfigurando(false)} />}
      {central && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Central de mensagens"
          onClick={(e) => e.target === e.currentTarget && setCentral(null)}
        >
          <div className="modal-caixa modal-mensagens">
            <AbaMensagens key={indice} inicial={central.inicial} onFechar={() => setCentral(null)} />
          </div>
        </div>
      )}
      {historia && <Historia estado={estado} onFechar={() => setHistoria(false)} />}
      {tabela && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label="Campeonato"
          onClick={(e) => e.target === e.currentTarget && setTabela(false)}
        >
          <div className="modal-caixa modal-tabela">
            <button className="botao icone fechar-modal" title="Fechar" onClick={() => setTabela(false)}>
              <X size={20} />
            </button>
            <AbaClassificacao />
          </div>
        </div>
      )}
      {!fila && !configurando && <Celebracao estado={estado} />}
    </>
  );

  if (tecnico.demissao) {
    return (
      <>
        <Demissao seletor={seletor} botoesTopo={botoesTopo} />
        {extras}
      </>
    );
  }

  const [cor1, cor2] = clube.cores;
  return (
    <ContextoPainel.Provider
      value={{ abrirMensagens: (id) => setCentral({ inicial: id }), irParaAba: setAba, verTabela: () => setTabela(true) }}
    >
      <div className="painel">
        <header className="topo topo-banner" style={{ '--cor1': cor1, '--cor2': cor2 } as React.CSSProperties}>
          <span className="topo-faixas" aria-hidden />
          <Escudo clube={clube} tamanho={92} />
          <div className="topo-clube">
            <h1>{clube.nome}</h1>
            <span className="topo-tecnico">Técnico: {tecnico.nome}</span>
            <span className="topo-camp">
              {camp?.nome} · Temporada {estado.ano}
            </span>
            {meta && <span className="meta">Meta da diretoria: {meta.texto}</span>}
          </div>
          <div className="topo-dados">
            <div>
              <small>{momento.tipo === 'copa' ? 'Meio de semana' : 'Rodada'}</small>
              <strong>
                {temporadaEncerrada(estado)
                  ? 'Fim'
                  : momento.tipo === 'copa'
                    ? 'Copa'
                    : `${Math.min(momento.rodada, rodadasDoCamp)}/${rodadasDoCamp}`}
              </strong>
            </div>
            <IndicadorJanela />
            <div>
              <small>Caixa</small>
              <strong className={clube.caixa < 0 ? 'negativo' : ''}>{dinheiro(clube.caixa)}</strong>
            </div>
            <MedidoresConfianca estado={estado} clube={clube} />
          </div>
          {botoesTopo}
        </header>
        {seletor}

        <nav className="abas abas-icones">
          {(Object.keys(ABAS) as Aba[]).map((a) => {
            const { Icone, titulo } = ABAS[a]!;
            return (
              <button key={a} className={a === aba ? 'ativa' : ''} onClick={() => setAba(a)}>
                <Icone size={20} /> {titulo}
              </button>
            );
          })}
        </nav>

        {erro && <p className="erro">{erro}</p>}
        <section className="conteudo">
          <Componente key={indice} />
        </section>
        {extras}
      </div>
    </ContextoPainel.Provider>
  );
}

/** Mercado aberto ou fechado, e quando muda. */
function IndicadorJanela() {
  const estado = useJogo((s) => s.estado)!;
  if (temporadaEncerrada(estado)) return null;
  const j = situacaoJanela(estado);
  const prazo =
    j.faltam === null
      ? j.aberta
        ? 'até o fim da temporada'
        : 'reabre na próxima temporada'
      : j.aberta
        ? `até ${j.quando} (${j.faltam <= 1 ? 'última data' : `${j.faltam} datas`})`
        : `reabre ${j.quando}`;
  return (
    <div
      className={`indicador-janela ${j.aberta ? 'aberta' : 'fechada'}`}
      title={`Janela de transferências ${j.aberta ? 'aberta' : 'fechada'}: ${prazo}`}
    >
      <small>Mercado</small>
      <strong>{j.aberta ? 'Aberto' : 'Fechado'}</strong>
      <em>{prazo}</em>
    </div>
  );
}
