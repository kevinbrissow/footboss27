import {
  COPA_ID,
  nomeDoJogo,
  nomeDaData,
  campeonatoDo,
  chancePenalti,
  notaFuncao,
  posicoesDa,
  controladoresGrupo,
  grupoDoClube,
  ladoDe,
  MAX_SUBSTITUICOES,
  MAX_PARADAS_SUBSTITUICAO,
  maximoEmCampo,
  reorganizarEmCampo,
  reservasDoLado,
  tempoDeJogo,
  type Escalacao,
  type EstadoJogo,
  type Lance,
  type PartidaAoVivo as Jogo,
  type RodadaAoVivo,
} from '@footboss/engine';
import { ArrowRight, Pause, Play, Repeat } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BarraEnergia, EditorEscalacao } from '../components/EditorEscalacao';
import { Camisa } from '../components/Camisa';
import { Escudo } from '../components/Escudo';
import { AvisoMigracao } from '../components/AvisosOnline';
import { NumerosDoJogo } from '../components/NumerosDoJogo';
import { config, VELOCIDADES, type Velocidade } from '../lib/config';
import { numero } from '../lib/formato';
import { apito, gritoDeGol } from '../lib/sons';
import { useJogo } from '../store/jogo';

const ICONE: Record<Lance['tipo'], string> = {
  inicio: '📣',
  gol: '⚽',
  amarelo: '🟨',
  vermelho: '🟥',
  lesao: '✚',
  substituicao: '🔄',
  tatica: '📋',
  chance: '💨',
  defesa: '🧤',
  trave: '🥅',
  penalti: '🎯',
  intervalo: '⏱️',
  cansaco: '🥵',
  fim: '🏁',
};

/** A rodada ao vivo: placar, relógio, narração e os outros jogos da divisão. */
export function PartidaAoVivo() {
  const estado = useJogo((s) => s.estado)!;
  const aoBase = useJogo((s) => s.aoVivo)!;
  const gruposStore = useJogo((s) => s.grupos);
  const grupos = gruposStore ?? [aoBase];
  const { avancarMinuto, encerrarPartida, pausarNoJogo, prontoIntervalo, forcar } = useJogo();
  const cfg = useSyncExternalStore(config.ouvir, config.get);
  const vez = useJogo((s) => s.vez);
  const online = useJogo((s) => s.online);
  const sala = useJogo((s) => s.sala);
  const [pausadoLocal, setPausado] = useState(false);
  const [alteracoes, setAlteracoes] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  // Clubes dos técnicos humanos em campo nesta rodada.
  const emCampo = grupos
    .flatMap((g) => g.partidas)
    .flatMap((p) => [p.mandante, p.visitante])
    .filter((l) => l.controlado)
    .map((l) => l.clubeId);
  // Online, cada um mexe só no próprio time (e assiste aos outros jogos).
  const meuClube = online ? estado.tecnicos[online.meu]?.clubeId : undefined;
  const controlados = online ? emCampo.filter((c) => c === meuClube) : emCampo;
  const [assistindo, setAssistindo] = useState(() => {
    const daVez = meuClube ?? estado.tecnicos[vez]?.clubeId;
    return daVez && emCampo.includes(daVez) ? daVez : emCampo[0]!;
  });
  const nomeDoTecnico = (i: number) =>
    `${estado.tecnicos[i]?.nome ?? '?'}${sala && !(sala.conectados ?? sala.presentes).includes(i) ? ' (desconectado)' : ''}`;
  // Online, cada jogo humano tem o seu relógio: `ao` é o grupo do meu jogo; `visto`, o do jogo assistido.
  const ao = grupos[grupoDoClube(grupos, meuClube ?? assistindo)]!;
  const visto = grupos[grupoDoClube(grupos, assistindo)]!;
  const ctlDoMeuGrupo = online ? controladoresGrupo(estado, ao) : [];
  const pausasOnline = (sala?.pausas ?? []).filter((i) => ctlDoMeuGrupo.includes(i));
  const pausado = online ? pausasOnline.includes(online.meu) : pausadoLocal;
  const abrirAlteracoes = () => {
    setAlteracoes(true);
    if (online) pausarNoJogo(true);
  };
  // No intervalo, cada técnico faz as suas alterações, um de cada vez.
  const [prontosIntervalo, setProntosIntervalo] = useState<string[]>([]);
  const meuJogo = visto.partidas.find((p) => p.mandante.clubeId === assistindo || p.visitante.clubeId === assistindo)!;
  const grupo = meuJogo.campeonatoId;
  const jogoReal = estado.partidas.find((p) => p.rodada === ao.rodada && p.mandanteId === meuJogo.mandante.clubeId);
  const nomeGrupo =
    grupo === COPA_ID
      ? nomeDaData(estado, ao.rodada)
      : jogoReal?.fase
        ? nomeDoJogo(estado, jogoReal)
        : campeonatoDo(estado, assistindo)!.nome;
  const tempo = tempoDeJogo(visto);
  const tempoMeu = tempoDeJogo(ao);
  const tecnicoDe = (clubeId: string) => estado.tecnicos.find((t) => !t.demissao && t.clubeId === clubeId)?.nome;

  // Intervalo e lesão abrem as alterações automaticamente.
  const intervalo = ao.fase === 'intervalo';
  const paradasTime = ao.paradas.filter((x) => x.motivo !== 'penalti');
  const parada = paradasTime[0];
  const paradaMinha = online ? paradasTime.find((x) => x.clubeId === meuClube) : parada;
  // Pênalti para um time controlado aqui: o técnico escolhe o batedor.
  const penaltiMeu = ao.paradas.find((x) => x.motivo === 'penalti' && controlados.includes(x.clubeId));
  // Cobrança sendo mostrada no quadrinho (o jogo espera, fora do online).
  const [cobrancasVistas, setCobrancasVistas] = useState<Record<string, number>>({});
  const cobrancaNova =
    meuJogo.ultimoPenalti && meuJogo.ultimoPenalti.n > (cobrancasVistas[meuJogo.partidaId] ?? 0)
      ? meuJogo.ultimoPenalti
      : undefined;
  const alvo = online
    ? intervalo
      ? meuClube && controlados.includes(meuClube) && !sala?.intervalo.includes(online.meu)
        ? meuClube
        : undefined
      : paradaMinha
        ? paradaMinha.clubeId
        : alteracoes && meuClube && controlados.includes(meuClube)
          ? meuClube
          : undefined
    : intervalo
      ? controlados.find((c) => !prontosIntervalo.includes(c))
      : parada
        ? parada.clubeId
        : alteracoes
          ? assistindo
          : undefined;
  const abrir = !!alvo;
  // Online, só o anfitrião marca o relógio; o jogo para enquanto alguém mexe no time.
  const rodando = online
    ? online.anfitriao &&
      grupos.some(
        (g) =>
          g.fase !== 'fim' &&
          g.fase !== 'intervalo' &&
          g.paradas.length === 0 &&
          !(sala?.pausas ?? []).some((i) => controladoresGrupo(estado, g).includes(i)),
      )
    : !pausado && !abrir && !penaltiMeu && !cobrancaNova && ao.fase !== 'fim';

  useEffect(() => {
    if (!rodando) return;
    const id = window.setInterval(avancarMinuto, VELOCIDADES[cfg.velocidade].msPorMinuto);
    return () => window.clearInterval(id);
  }, [rodando, cfg.velocidade, avancarMinuto]);

  // Online: o que (ou quem) está segurando o jogo agora.
  const espera = (() => {
    if (!online || !sala) return null;
    const presentes = sala.presentes;
    if (ao.fase === 'fim') {
      const jogando = grupos.filter((g) => g.fase !== 'fim');
      if (!sala.continuar.includes(online.meu)) return null;
      if (jogando.length)
        return `Seu jogo acabou. Esperando os outros jogos terminarem (${jogando.map((g) => tempoDeJogo(g).texto).join(', ')}).`;
      const faltam = presentes.filter((i) => !sala.continuar.includes(i));
      return faltam.length ? `Esperando ${faltam.map(nomeDoTecnico).join(', ')} para voltar ao painel.` : null;
    }
    if (intervalo) {
      const ctl = ctlDoMeuGrupo.filter((i) => presentes.includes(i) && !sala.intervalo.includes(i));
      return ctl.length && !abrir ? `Intervalo: esperando ${ctl.map(nomeDoTecnico).join(', ')} voltar do vestiário.` : null;
    }
    const outras = ao.paradas.filter((x) => x.clubeId !== meuClube);
    if (outras.length && !abrir) {
      const quem = outras.map((x) => estado.tecnicos.find((t) => !t.demissao && t.clubeId === x.clubeId)?.nome ?? '?');
      return outras[0]!.motivo === 'penalti'
        ? `Pênalti! ${quem.join(', ')} está escolhendo o batedor.`
        : `Jogo parado: ${quem.join(', ')} está ajustando o time (${outras[0]!.motivo === 'lesao' ? 'lesão' : 'expulsão'}).`;
    }
    const outrasPausas = pausasOnline.filter((i) => i !== online.meu);
    if (outrasPausas.length) return `Jogo parado por ${outrasPausas.map(nomeDoTecnico).join(', ')}.`;
    return null;
  })();

  // Espaço: para o jogo e abre as alterações (ou fecha, se já estiverem abertas).
  const abrirRef = useRef(abrir) as { current: boolean; abrirAlteracoes?: () => void };
  abrirRef.current = abrir;
  abrirRef.abrirAlteracoes = abrirAlteracoes;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'NumpadEnter') || e.repeat) return;
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      e.preventDefault();
      if (!abrirRef.current && ao.fase !== 'fim' && controlados.length) abrirRef.abrirAlteracoes?.();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ao.fase, controlados.length]);

  // Sons: apito no início, no intervalo e no fim; grito da torcida a cada gol do jogo assistido.
  const faseAnterior = useRef(visto.fase);
  useEffect(() => {
    const antes = faseAnterior.current;
    faseAnterior.current = visto.fase;
    if (antes === visto.fase) return;
    if (visto.fase === 'primeiro' || (antes === 'intervalo' && visto.fase === 'segundo')) apito('inicio');
    else if (visto.fase === 'intervalo') apito('intervalo');
    else if (visto.fase === 'fim') apito('fim');
  }, [visto.fase]);
  const golsAssistidos = meuJogo.mandante.gols + meuJogo.visitante.gols;
  const golsAntes = useRef({ jogo: meuJogo.partidaId, gols: golsAssistidos });
  useEffect(() => {
    const g = golsAntes.current;
    golsAntes.current = { jogo: meuJogo.partidaId, gols: golsAssistidos };
    if (g.jogo === meuJogo.partidaId && golsAssistidos > g.gols) gritoDeGol();
  }, [golsAssistidos, meuJogo.partidaId]);

  const continuar = async () => {
    setEncerrando(true);
    await encerrarPartida();
  };

  return (
    <div className="painel partida-ao-vivo">
      <Placar
        estado={estado}
        ao={visto}
        jogo={meuJogo}
        onTime={(clubeId) => {
          if (visto.fase === 'fim' || abrir || !controlados.includes(clubeId)) return;
          setAssistindo(clubeId);
          abrirAlteracoes();
        }}
        controlados={controlados}
      />

      <div className="controles-partida">
        {ao.fase === 'fim' ? (
          <button className="botao primario grande" disabled={encerrando} onClick={() => void continuar()}>
            CONTINUAR <ArrowRight size={22} />
          </button>
        ) : (
          <>
            <button className="botao" onClick={() => (online ? pausarNoJogo(!pausado) : setPausado((p) => !p))} disabled={abrir}>
              {pausado ? <Play size={18} /> : <Pause size={18} />} {pausado ? 'Continuar' : 'Pausar'}
            </button>
            {controlados.length > 0 && (
              <button className="botao primario" onClick={abrirAlteracoes} disabled={abrir}>
                <Repeat size={18} /> Alterações <kbd>Espaço</kbd>
              </button>
            )}
          </>
        )}
        {online && <AvisoMigracao />}
        {espera && (
          <span className="aviso-online">
            {espera}
            {online?.anfitriao && (
              <button className="botao pequeno perigo" onClick={forcar}>
                Seguir sem esperar
              </button>
            )}
          </span>
        )}
        {(online ? emCampo.length > 1 : controlados.length > 1) && (
          <nav className="seletor-tecnicos" aria-label="Jogo assistido">
            {(online ? emCampo : controlados).map((c) => (
              <button key={c} className={c === assistindo ? 'ativa' : ''} onClick={() => setAssistindo(c)}>
                <Escudo clube={estado.clubes[c]!} tamanho={22} />
                {tecnicoDe(c)}
              </button>
            ))}
          </nav>
        )}
        <label className="velocidade">
          Velocidade
          <select
            className="campo"
            disabled={!!online && !online.anfitriao}
            title={online && !online.anfitriao ? 'Quem escolhe a velocidade é o anfitrião' : undefined}
            value={cfg.velocidade}
            onChange={(e) => config.mudar({ velocidade: e.target.value as Velocidade })}
          >
            {(Object.keys(VELOCIDADES) as Velocidade[]).map((v) => (
              <option key={v} value={v}>
                {VELOCIDADES[v].nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grade-2">
        <div className="cartao">
          <h2>Narração</h2>
          <ol className="narracao">
            {[...meuJogo.lances].reverse().map((l, i) => (
              <li key={meuJogo.lances.length - i} className={`lance lance-${l.tipo}${l.clubeId === assistindo ? ' meu' : ''}`}>
                <span className="quando">{l.quando}</span>
                <span className="icone-lance">{ICONE[l.tipo]}</span>
                <span>{l.texto}</span>
              </li>
            ))}
            {meuJogo.lances.length === 0 && <li className="vazio">O jogo vai começar…</li>}
          </ol>
        </div>

        <div className="pilha">
          <div className="cartao">
            <h2>Números do jogo</h2>
            <NumerosDoJogo
              mandante={meuJogo.mandante.stats}
              visitante={meuJogo.visitante.stats}
              cartoes={[cartoesDe(meuJogo, meuJogo.mandante.clubeId), cartoesDe(meuJogo, meuJogo.visitante.clubeId)]}
            />
          </div>
          <div className="cartao">
            <EnergiaEmCampo estado={estado} ao={visto} clubeId={assistindo} />
          </div>
          <div className="cartao">
            <h2>
              {nomeGrupo} · {tempo.texto}
            </h2>
            <ul className="lista-jogos ao-vivo">
              {grupos.flatMap((g) =>
                g.partidas
                  .filter((p) => p.campeonatoId === grupo)
                  .map((p) => (
                    <li key={p.partidaId} className={p === meuJogo ? 'destaque' : golRecente(p, g) ? 'gol-agora' : ''}>
                      <PlacarLinha estado={estado} jogo={p} />
                      {grupos.length > 1 && g !== visto && <small className="tempo-outro">{tempoDeJogo(g).texto}</small>}
                    </li>
                  )),
              )}
            </ul>
          </div>
        </div>
      </div>

      {penaltiMeu && !alvo && (
        <EscolhaPenalti
          estado={estado}
          ao={ao}
          clubeId={penaltiMeu.clubeId}
          sugerido={penaltiMeu.jogadorId}
          titulo={
            controlados.length > 1 ? `${tecnicoDe(penaltiMeu.clubeId)} (${estado.clubes[penaltiMeu.clubeId]!.nome})` : undefined
          }
        />
      )}
      {cobrancaNova && !penaltiMeu && (
        <QuadroPenalti
          key={cobrancaNova.n}
          estado={estado}
          cobranca={cobrancaNova}
          onFim={() => setCobrancasVistas((v) => ({ ...v, [meuJogo.partidaId]: cobrancaNova.n }))}
        />
      )}
      {alvo && ao.fase !== 'fim' && (
        <Alteracoes
          key={alvo}
          estado={estado}
          ao={ao}
          clubeId={alvo}
          titulo={`${intervalo ? 'Intervalo' : parada ? (parada.motivo === 'lesao' ? 'Jogador lesionado' : 'Expulsão') : `Alterações · ${tempoMeu.texto}`}${controlados.length > 1 ? ` · ${tecnicoDe(alvo)} (${estado.clubes[alvo]!.nome})` : ''}`}
          aviso={
            ao.paradas
              .filter((x) => x.clubeId === alvo)
              .map((x) =>
                x.motivo === 'lesao'
                  ? `✚ ${estado.jogadores[x.jogadorId]?.nome} se machucou e está marcado com ✚ no campo. Arraste um reserva para cima dele para substituir; se voltar sem trocar, o time fica com um a menos.`
                  : `🟥 ${estado.jogadores[x.jogadorId]?.nome} foi expulso. Ajuste o time: agora são só ${maximoEmCampo(ladoDe(ao, alvo)!)} em campo.`,
              )
              .join('\n') || undefined
          }
          rotuloVoltar={
            intervalo && online
              ? 'PRONTO PARA O 2º TEMPO'
              : intervalo
                ? controlados.filter((c) => !prontosIntervalo.includes(c)).length > 1
                  ? 'PRÓXIMO TÉCNICO'
                  : 'COMEÇAR 2º TEMPO'
                : 'VOLTAR AO JOGO'
          }
          onVoltar={() => {
            setAlteracoes(false);
            if (online) {
              if (intervalo) prontoIntervalo();
              else if (pausado) pausarNoJogo(false);
              return;
            }
            setPausado(false);
            if (!intervalo) return;
            const prontos = [...prontosIntervalo, alvo];
            // Todos prontos: a saída do 2º tempo.
            if (controlados.every((c) => prontos.includes(c))) {
              setProntosIntervalo([]);
              avancarMinuto();
            } else setProntosIntervalo(prontos);
          }}
        />
      )}
    </div>
  );
}

/** Quem já saiu: substituídos, lesionados e expulsos. */
function ForaDoJogo({ estado, ao, clubeId }: { estado: EstadoJogo; ao: RodadaAoVivo; clubeId: string }) {
  const lado = ladoDe(ao, clubeId);
  const jogo = ao.partidas.find((p) => p.mandante.clubeId === clubeId || p.visitante.clubeId === clubeId);
  if (!lado || !jogo || lado.sairam.length === 0) return null;
  const marcas = marcasDoJogo(ao, clubeId);
  const lesionou = new Set(jogo.eventos.filter((e) => e.tipo === 'lesao' && e.clubeId === clubeId).map((e) => e.jogadorId));
  return (
    <p className="fora-do-jogo">
      <span>Saíram:</span>
      {lado.sairam.map((id) => (
        <span key={id} className="saiu">
          {estado.jogadores[id]?.nome} {marcas[id]}
          {lesionou.has(id) ? ' ✚ lesionado' : lado.expulsos.includes(id) ? ' expulso' : ' substituído'}
        </span>
      ))}
    </p>
  );
}

/** O que cada jogador já fez no jogo: gols, cartões e lesão. */
function marcasDoJogo(ao: RodadaAoVivo, clubeId: string): Record<string, string> {
  const jogo = ao.partidas.find((p) => p.mandante.clubeId === clubeId || p.visitante.clubeId === clubeId);
  const marcas: Record<string, string> = {};
  for (const e of jogo?.eventos ?? []) {
    if (e.clubeId !== clubeId) continue;
    const icone = e.tipo === 'gol' ? '⚽' : e.tipo === 'amarelo' ? '🟨' : e.tipo === 'vermelho' ? '🟥' : '';
    if (icone) marcas[e.jogadorId] = (marcas[e.jogadorId] ?? '') + icone;
  }
  return marcas;
}

/** Energia de quem está em campo, do mais cansado para o mais inteiro. */
function EnergiaEmCampo({ estado, ao, clubeId }: { estado: EstadoJogo; ao: RodadaAoVivo; clubeId: string }) {
  const lado = ladoDe(ao, clubeId);
  if (!lado) return null;
  const em = lado.esc.titulares
    .filter(Boolean)
    .map((id) => ({ j: estado.jogadores[id]!, e: ao.energia[id] ?? 100 }))
    .sort((a, b) => a.e - b.e);
  return (
    <div className="energia-em-campo">
      <h2>Energia · {estado.clubes[clubeId]!.nome}</h2>
      <ul>
        {em.map(({ j, e }) => (
          <li key={j.id}>
            <span className="pos">{j.posicao}</span>
            <span className="nome">{j.nome}</span>
            <small>{ao.ano - j.nascimento} anos</small>
            <BarraEnergia valor={e} comNumero />
          </li>
        ))}
      </ul>
    </div>
  );
}

const cartoesDe = (p: Jogo, clubeId: string) =>
  p.eventos.filter((e) => e.clubeId === clubeId && (e.tipo === 'amarelo' || e.tipo === 'vermelho')).length;

function golRecente(p: Jogo, ao: RodadaAoVivo) {
  const ultimo = [...p.eventos].reverse().find((e) => e.tipo === 'gol');
  if (!ultimo) return false;
  const agora = tempoDeJogo(ao).minuto;
  return ao.fase !== 'intervalo' && ao.fase !== 'fim' && agora - ultimo.minuto <= 2 && agora >= ultimo.minuto;
}

function Placar({
  estado,
  ao,
  jogo,
  onTime,
  controlados,
}: {
  estado: EstadoJogo;
  ao: RodadaAoVivo;
  jogo: Jogo;
  onTime: (clubeId: string) => void;
  controlados: string[];
}) {
  const nomeTime = (c: { id: string; nome: string }) =>
    controlados.includes(c.id) && ao.fase !== 'fim' ? (
      <button className="nome-time" onClick={() => onTime(c.id)} title="Abrir a escalação e fazer alterações">
        {c.nome}
      </button>
    ) : (
      <strong>{c.nome}</strong>
    );
  const m = estado.clubes[jogo.mandante.clubeId]!;
  const v = estado.clubes[jogo.visitante.clubeId]!;
  const tempo = tempoDeJogo(ao);
  const autores = (clubeId: string) =>
    jogo.eventos
      .filter((e) => e.tipo === 'gol' && e.clubeId === clubeId)
      .map((e) => `${estado.jogadores[e.jogadorId]?.nome ?? '—'} ${e.minuto}'${e.acrescimo ? `+${e.acrescimo}` : ''}`);
  const expulsos = (n: number) => (n > 0 ? <span className="expulsos">{'🟥'.repeat(n)}</span> : null);
  return (
    <div className="cartao placar-ao-vivo">
      <div className="time-placar">
        <div className="escudo-e-camisa">
          <Escudo clube={m} tamanho={80} />
          <Camisa clube={m} indice={jogo.mandante.esc.camisa ?? 0} tamanho={46} />
        </div>
        {nomeTime(m)}
        {expulsos(jogo.mandante.expulsos.length)}
        <small>{autores(m.id).join(' · ')}</small>
      </div>
      <div className="centro-placar">
        <span className="gols">
          {jogo.mandante.gols} <i>×</i> {jogo.visitante.gols}
        </span>
        <span className={`relogio${ao.fase === 'fim' ? ' fim' : ''}`}>{ao.fase === 'pre' ? "0'" : tempo.texto}</span>
        <small>
          {m.estadio} · {numero(jogo.publico)} torcedores
        </small>
      </div>
      <div className="time-placar">
        <div className="escudo-e-camisa">
          <Escudo clube={v} tamanho={80} />
          <Camisa clube={v} indice={jogo.visitante.esc.camisa ?? 0} tamanho={46} />
        </div>
        {nomeTime(v)}
        {expulsos(jogo.visitante.expulsos.length)}
        <small>{autores(v.id).join(' · ')}</small>
      </div>
    </div>
  );
}

function PlacarLinha({ estado, jogo }: { estado: EstadoJogo; jogo: Jogo }) {
  const m = estado.clubes[jogo.mandante.clubeId]!;
  const v = estado.clubes[jogo.visitante.clubeId]!;
  return (
    <div className="placar">
      <span className="nome direita">{m.nome}</span>
      <Escudo clube={m} tamanho={24} />
      <strong>
        {jogo.mandante.gols} × {jogo.visitante.gols}
      </strong>
      <Escudo clube={v} tamanho={24} />
      <span className="nome">{v.nome}</span>
      {jogo.penaltis ? (
        <small className="extra-placar">
          pên. {jogo.penaltis[0]} × {jogo.penaltis[1]}
        </small>
      ) : jogo.vantagem && (jogo.vantagem[0] || jogo.vantagem[1]) ? (
        <small className="extra-placar">
          agregado {jogo.mandante.gols + jogo.vantagem[0]} × {jogo.visitante.gols + jogo.vantagem[1]}
        </small>
      ) : null}
    </div>
  );
}

function Alteracoes({
  estado,
  ao,
  clubeId: meuId,
  titulo,
  aviso,
  rotuloVoltar,
  onVoltar,
}: {
  estado: EstadoJogo;
  ao: RodadaAoVivo;
  clubeId: string;
  titulo: string;
  aviso?: string;
  rotuloVoltar: string;
  onVoltar: () => void;
}) {
  const alterarNoJogo = useJogo((s) => s.alterarNoJogo);
  const lado = ladoDe(ao, meuId)!;
  const [esc, setEsc] = useState<Escalacao>(() => structuredClone(lado.esc));
  const [erro, setErro] = useState<string | null>(null);
  const [emCampoAntes, setEmCampoAntes] = useState(() => new Set(lado.esc.titulares.filter(Boolean)));
  const [feitas, setFeitas] = useState<string[]>([]);

  // Se alguém foi expulso (ou saiu) com a janela aberta, ele deixa o campo também aqui.
  const fora = [...lado.expulsos, ...lado.sairam].join(',');
  useEffect(() => {
    const saiu = new Set([...lado.expulsos, ...lado.sairam].filter((id) => !lado.esc.titulares.includes(id)));
    if (!saiu.size) return;
    setEsc((e) =>
      e.titulares.some((id) => saiu.has(id)) ? { ...e, titulares: e.titulares.map((id) => (saiu.has(id) ? '' : id)) } : e,
    );
    setEmCampoAntes((s) => ([...s].some((id) => saiu.has(id)) ? new Set([...s].filter((id) => !saiu.has(id))) : s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fora]);

  /** Como no futebol de verdade: quem entra já entrou, não há como voltar atrás. */
  const mudar = (e: Escalacao) => {
    setErro(null);
    const entram = e.titulares.filter((id) => id && !emCampoAntes.has(id));
    if (!entram.length) return setEsc(e);
    const r = alterarNoJogo(meuId, e);
    if (!r.ok) return setErro(r.erro ?? 'Substituição inválida');
    const agora = new Set(e.titulares.filter(Boolean));
    const saem = [...emCampoAntes].filter((id) => !agora.has(id));
    setFeitas((f) => [
      ...f,
      ...entram.map(
        (id, k) => `${estado.jogadores[id]?.nome} entra${saem[k] ? ` no lugar de ${estado.jogadores[saem[k]!]?.nome}` : ''}`,
      ),
    ]);
    setEmCampoAntes(agora);
    setEsc(e);
  };

  const voltar = () => {
    const r = alterarNoJogo(meuId, esc);
    if (!r.ok) return setErro(r.erro ?? 'Alteração inválida');
    onVoltar();
  };

  // Espaço ou Enter confirmam e voltam ao jogo.
  const voltarRef = useRef(voltar);
  voltarRef.current = voltar;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      e.preventDefault();
      if (!e.repeat) voltarRef.current();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="modal-caixa pre-jogo">
        <header className="pre-jogo-topo">
          <div>
            <small>
              Substituições: {lado.substituicoes}/{MAX_SUBSTITUICOES} · Paradas: {lado.paradasSubst ?? 0}/
              {MAX_PARADAS_SUBSTITUICAO}
              {ao.fase === 'intervalo' && ' (o intervalo não conta)'}
              {lado.expulsos.length > 0 && ` · ${lado.expulsos.length} expulso(s)`}
            </small>
            <h2>{titulo}</h2>
          </div>
        </header>
        {aviso && <p className="aviso-bloco">{aviso}</p>}
        <ForaDoJogo estado={estado} ao={ao} clubeId={meuId} />
        {feitas.length > 0 && (
          <p className="aviso-bloco sucesso">Substituição confirmada (não dá para desfazer): {feitas.join(' · ')}</p>
        )}
        <EditorEscalacao
          estado={estado}
          clubeId={meuId}
          esc={esc}
          onChange={mudar}
          gramado={ao.partidas.find((x) => x.mandante === lado || x.visitante === lado)?.gramado}
          partida={{
            reservas: reservasDoLado(ao, meuId, estado),
            maxEmCampo: maximoEmCampo(lado),
            emCampoAntes,
            substituicoesRestantes: MAX_SUBSTITUICOES - lado.substituicoes,
            reorganizar: (f) => reorganizarEmCampo(esc, f, estado),
            energia: ao.energia,
            lesionados: lado.lesionados,
            marcas: marcasDoJogo(ao, meuId),
          }}
        />
        <footer className="acoes">
          {erro && <span className="aviso">{erro}</span>}
          <button className="botao primario grande" onClick={voltar}>
            <Play size={22} /> {rotuloVoltar} <kbd>Espaço</kbd>
          </button>
        </footer>
      </div>
    </div>
  );
}

/** Pênalti para o meu time: escolho quem bate. */
function EscolhaPenalti({
  estado,
  ao,
  clubeId,
  sugerido,
  titulo,
}: {
  estado: EstadoJogo;
  ao: RodadaAoVivo;
  clubeId: string;
  sugerido: string;
  titulo?: string;
}) {
  const cobrar = useJogo((s) => s.cobrarPenaltiNoJogo);
  const [enviado, setEnviado] = useState(false);
  const p = ao.partidas.find((x) => x.mandante.clubeId === clubeId || x.visitante.clubeId === clubeId)!;
  const lado = p.mandante.clubeId === clubeId ? p.mandante : p.visitante;
  const adv = lado === p.mandante ? p.visitante : p.mandante;
  const posAdv = posicoesDa(adv.esc);
  const goleiro = estado.jogadores[adv.esc.titulares.find((id, i) => id && posAdv[i] === 'GOL') ?? ''];
  const pos = posicoesDa(lado.esc);
  const jogadores = lado.esc.titulares
    .map((id, i) => ({ j: estado.jogadores[id], pos: pos[i]! }))
    .filter((x): x is { j: NonNullable<typeof x.j>; pos: typeof x.pos } => !!x.j && !lado.lesionados.includes(x.j.id))
    .map((x) => ({ ...x, chance: chancePenalti(x.j, goleiro), nota: notaFuncao(x.j, 'penalti') }))
    .sort((a, b) => b.chance - a.chance);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Pênalti">
      <div className="modal-caixa escolha-penalti">
        <h2>🎯 Pênalti para o {estado.clubes[clubeId]!.nome}!</h2>
        <p className="subtitulo">
          {titulo ? `${titulo}: q` : 'Q'}uem vai bater? {goleiro ? `No gol: ${goleiro.nome} (força ${goleiro.forca}).` : ''}
        </p>
        <ul className="lista-batedores">
          {jogadores.map(({ j, pos: ps, chance, nota }) => (
            <li key={j.id}>
              <button className="botao" disabled={enviado} onClick={() => (setEnviado(true), cobrar(clubeId, j.id))}>
                <span className="pos">{ps}</span>
                <strong>{j.nome}</strong>
                {j.id === sugerido && <small className="sugerido">sugerido</small>}
                <span className="nota-penalti" title="Nota de cobrança de pênalti">
                  nota {Math.round(nota)}
                </span>
                <span className={`chance-penalti ${chance >= 0.8 ? 'alta' : chance >= 0.7 ? 'media' : 'baixa'}`}>
                  {Math.round(chance * 100)}%
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Quadrinho da cobrança: o batedor se prepara, depois o resultado. */
function QuadroPenalti({
  estado,
  cobranca,
  onFim,
}: {
  estado: EstadoJogo;
  cobranca: NonNullable<Jogo['ultimoPenalti']>;
  onFim: () => void;
}) {
  const [fase, setFase] = useState<'preparo' | 'resultado'>('preparo');
  useEffect(() => {
    const a = window.setTimeout(() => setFase('resultado'), 2200);
    const b = window.setTimeout(onFim, 6000);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [onFim]);
  const clube = estado.clubes[cobranca.clubeId]!;
  return (
    <div className="quadro-penalti" role="status" onClick={onFim}>
      <div className="quadro-penalti-topo">
        <Escudo clube={clube} tamanho={28} /> Pênalti · {clube.nome}
        <small>{Math.round(cobranca.chance * 100)}% de chance</small>
      </div>
      <div className={`gol-penalti ${fase} ${fase === 'resultado' ? (cobranca.gol ? 'entrou' : 'perdeu') : ''}`}>
        <span className="trave-penalti" />
        <span className="bola-penalti">⚽</span>
      </div>
      <p className={fase === 'resultado' ? (cobranca.gol ? 'texto-gol' : 'texto-perdeu') : ''}>
        {fase === 'preparo' ? cobranca.preparo : cobranca.resultado}
      </p>
      <small className="dica-fechar">clique para fechar</small>
    </div>
  );
}
