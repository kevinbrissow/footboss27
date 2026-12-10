import { campeonatoDo, metaDaDiretoria, momentoDaData, naoLidas, partidasDaRodada, temporadaEncerrada } from '@footboss/engine';
import { Home, LogOut, Pencil, Settings } from 'lucide-react';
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
import { AbaClube } from './painel/AbaClube';
import { AbaFinancas } from './painel/AbaFinancas';
import { AbaEstatisticas } from './painel/AbaEstatisticas';
import { AbaElenco } from './painel/AbaElenco';
import { AbaMensagens } from './painel/AbaMensagens';
import { AbaMercado } from './painel/AbaMercado';
import { AbaRodada } from './painel/AbaRodada';
import { AbaTatica } from './painel/AbaTatica';
import { AbaTimes } from './painel/AbaTimes';

const ABAS = {
  rodada: { titulo: 'Rodada', Componente: AbaRodada },
  elenco: { titulo: 'Elenco', Componente: AbaElenco },
  tatica: { titulo: 'Tática', Componente: AbaTatica },
  classificacao: { titulo: 'Classificação', Componente: AbaClassificacao },
  estatisticas: { titulo: 'Estatísticas', Componente: AbaEstatisticas },
  mercado: { titulo: 'Mercado', Componente: AbaMercado },
  times: { titulo: 'Times', Componente: AbaTimes },
  clube: { titulo: 'Clube', Componente: AbaClube },
  financas: { titulo: 'Finanças', Componente: AbaFinancas },
  mensagens: { titulo: 'Mensagens', Componente: AbaMensagens },
} as const;
type Aba = keyof typeof ABAS;

export function Painel() {
  const estado = useJogo((s) => s.estado)!;
  const { irPara, erro, verTecnico, cancelarEscalacao } = useJogo();
  const fila = useJogo((s) => s.filaEscalacao);
  const { tecnico, indice, clubeId } = useTecnico();
  const [aba, setAba] = useState<Aba>('rodada');
  const [configurando, setConfigurando] = useState(false);
  const online = useJogo((s) => s.online);
  const sairOnline = useJogo((s) => s.sairOnline);
  const [saindo, setSaindo] = useState(false);
  const clube = estado.clubes[clubeId]!;
  const camp = campeonatoDo(estado, clube.id);
  const { Componente } = ABAS[aba];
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
  const botoesTopo = (
    <div className="topo-botoes">
      {!online && (
        <button className="botao icone" title="Editor de clubes e jogadores" onClick={() => irPara('editor')}>
          <Pencil size={22} />
        </button>
      )}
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

  return (
    <div className="painel">
      <header className="topo">
        <Escudo clube={clube} tamanho={56} />
        <div className="topo-clube">
          <h1>{clube.nome}</h1>
          <span>
            {camp?.nome} · Técnico {tecnico.nome}
          </span>
          {meta && <span className="meta">Meta da diretoria: {meta.texto}</span>}
        </div>
        <div className="topo-dados">
          <MedidoresConfianca estado={estado} clube={clube} />
          <div>
            <small>Temporada</small>
            <strong>{estado.ano}</strong>
          </div>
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
          <div>
            <small>Caixa</small>
            <strong className={clube.caixa < 0 ? 'negativo' : ''}>{dinheiro(clube.caixa)}</strong>
          </div>
        </div>
        {botoesTopo}
      </header>
      {seletor}

      <nav className="abas">
        {(Object.keys(ABAS) as Aba[]).map((a) => (
          <button key={a} className={a === aba ? 'ativa' : ''} onClick={() => setAba(a)}>
            {ABAS[a].titulo}
            {a === 'mensagens' && naoLidas(estado, indice) > 0 && <span className="contador">{naoLidas(estado, indice)}</span>}
          </button>
        ))}
      </nav>

      {erro && <p className="erro">{erro}</p>}
      <section className="conteudo">
        <Componente key={indice} />
      </section>
      {extras}
    </div>
  );
}
