import {
  COPA_ID,
  nomeDaData,
  campeonatoDo,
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
  intervalo: '⏱️',
  cansaco: '🥵',
  fim: '🏁',
};

/** A rodada ao vivo: placar, relógio, narração e os outros jogos da divisão. */
export function PartidaAoVivo() {
  const estado = useJogo((s) => s.estado)!;
  const ao = useJogo((s) => s.aoVivo)!;
  const { avancarMinuto, encerrarPartida, pausarNoJogo, prontoIntervalo, forcar } = useJogo();
  const cfg = useSyncExternalStore(config.ouvir, config.get);
  const vez = useJogo((s) => s.vez);
  const online = useJogo((s) => s.online);
  const sala = useJogo((s) => s.sala);
  const [pausadoLocal, setPausado] = useState(false);
  const [alteracoes, setAlteracoes] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  // Clubes dos técnicos humanos em campo nesta rodada.
  const emCampo = ao.partidas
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
  const pausasOnline = sala?.pausas ?? [];
  const pausado = online ? pausasOnline.includes(online.meu) : pausadoLocal;
  const abrirAlteracoes = () => {
    setAlteracoes(true);
    if (online) pausarNoJogo(true);
  };
  // No intervalo, cada técnico faz as suas alterações, um de cada vez.
  const [prontosIntervalo, setProntosIntervalo] = useState<string[]>([]);
  const meuJogo = ao.partidas.find((p) => p.mandante.clubeId === assistindo || p.visitante.clubeId === assistindo)!;
  const grupo = meuJogo.campeonatoId;
  const nomeGrupo = grupo === COPA_ID ? nomeDaData(estado, ao.rodada) : campeonatoDo(estado, assistindo)!.nome;
  const tempo = tempoDeJogo(ao);
  const tecnicoDe = (clubeId: string) => estado.tecnicos.find((t) => !t.demissao && t.clubeId === clubeId)?.nome;

  // Intervalo e lesão abrem as alterações automaticamente.
  const intervalo = ao.fase === 'intervalo';
  const parada = ao.paradas[0];
  const paradaMinha = online ? ao.paradas.find((x) => x.clubeId === meuClube) : parada;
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
    ? online.anfitriao && ao.fase !== 'fim' && ao.fase !== 'intervalo' && ao.paradas.length === 0 && pausasOnline.length === 0
    : !pausado && !abrir && ao.fase !== 'fim';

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
      const faltam = presentes.filter((i) => !sala.continuar.includes(i));
      return sala.continuar.includes(online.meu) && faltam.length
        ? `Esperando ${faltam.map(nomeDoTecnico).join(', ')} para voltar ao painel.`
        : null;
    }
    if (intervalo) {
      const ctl = estado.tecnicos
        .map((t, i) => (presentes.includes(i) && !t.demissao && emCampo.includes(t.clubeId) ? i : -1))
        .filter((i) => i >= 0 && !sala.intervalo.includes(i));
      return ctl.length && !abrir ? `Intervalo: esperando ${ctl.map(nomeDoTecnico).join(', ')} voltar do vestiário.` : null;
    }
    const outras = ao.paradas.filter((x) => x.clubeId !== meuClube);
    if (outras.length && !abrir) {
      const quem = outras.map((x) => estado.tecnicos.find((t) => !t.demissao && t.clubeId === x.clubeId)?.nome ?? '?');
      return `Jogo parado: ${quem.join(', ')} está ajustando o time (${outras[0]!.motivo === 'lesao' ? 'lesão' : 'expulsão'}).`;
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
  const faseAnterior = useRef(ao.fase);
  useEffect(() => {
    const antes = faseAnterior.current;
    faseAnterior.current = ao.fase;
    if (antes === ao.fase) return;
    if (ao.fase === 'primeiro' || (antes === 'intervalo' && ao.fase === 'segundo')) apito('inicio');
    else if (ao.fase === 'intervalo') apito('intervalo');
    else if (ao.fase === 'fim') apito('fim');
  }, [ao.fase]);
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
        ao={ao}
        jogo={meuJogo}
        onTime={(clubeId) => {
          if (ao.fase === 'fim' || abrir || !controlados.includes(clubeId)) return;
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
            <EnergiaEmCampo estado={estado} ao={ao} clubeId={assistindo} />
          </div>
          <div className="cartao">
            <h2>
              {nomeGrupo} · {tempo.texto}
            </h2>
            <ul className="lista-jogos ao-vivo">
              {ao.partidas
                .filter((p) => p.campeonatoId === grupo)
                .map((p) => (
                  <li key={p.partidaId} className={p === meuJogo ? 'destaque' : golRecente(p, ao) ? 'gol-agora' : ''}>
                    <PlacarLinha estado={estado} jogo={p} />
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </div>

      {alvo && ao.fase !== 'fim' && (
        <Alteracoes
          key={alvo}
          estado={estado}
          ao={ao}
          clubeId={alvo}
          titulo={`${intervalo ? 'Intervalo' : parada ? (parada.motivo === 'lesao' ? 'Jogador lesionado' : 'Expulsão') : `Alterações · ${tempo.texto}`}${controlados.length > 1 ? ` · ${tecnicoDe(alvo)} (${estado.clubes[alvo]!.nome})` : ''}`}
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
  const [emCampoAntes] = useState(() => new Set(lado.esc.titulares.filter(Boolean)));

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
        <EditorEscalacao
          estado={estado}
          clubeId={meuId}
          esc={esc}
          onChange={(e) => {
            setErro(null);
            setEsc(e);
          }}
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
