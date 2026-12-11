import {
  adicionarTecnico,
  alterarEscalacao,
  cobrarPenalti,
  clubesHumanos,
  partidasDaRodada,
  type Tecnico,
  avancarMinuto,
  finalizarRodada,
  iniciarRodada,
  type ResultadoAlteracao,
  type RodadaAoVivo,
  definirEscalacao,
  dividirRodada,
  grupoDoClube,
  juntarRodada,
  encerrarTemporada,
  jogarRodada,
  novoJogo,
  temporadaEncerrada,
  type Escalacao,
  type EstadoJogo,
} from '@footboss/engine';
import { criarBancoDeDados, rivaisDe } from '@footboss/data';
import { create } from 'zustand';
import { armazenamentoLocal as armazenamento, SLOT_ONLINE } from '../lib/armazenamento';
import { aplicarComando, type ArgsDe, type NomeComando, type Resposta } from '../lib/comandos';

export type Tela = 'menu' | 'escolher-clube' | 'painel' | 'partida' | 'editor' | 'online';

/**
 * Tudo o que muda o jogo no modo online. O anfitrião numera as operações e
 * todos os navegadores aplicam a mesma sequência, chegando ao mesmo estado.
 */
export type Op =
  | { t: 'cmd'; tipo: string; args: unknown[] }
  | { t: 'escalar'; esc: Escalacao }
  /** Pronto para a rodada (com a escalação confirmada, se o time joga). */
  | { t: 'pronto'; esc: Escalacao | null }
  | { t: 'naoPronto' }
  /** Um minuto no grupo `g` de jogos (online, cada grupo tem o seu relógio). */
  | { t: 'minuto'; g?: number }
  | { t: 'alterar'; esc: Escalacao }
  /** Batedor escolhido para o pênalti do próprio time. */
  | { t: 'penalti'; jogadorId: string }
  | { t: 'pausa'; sim: boolean }
  /** Pronto para o 2º tempo. */
  | { t: 'intervalo' }
  /** Viu o fim da rodada e quer voltar ao painel. */
  | { t: 'continuar' }
  | { t: 'temporada' }
  /** Anfitrião: segue sem esperar quem falta. */
  | { t: 'forcar' }
  /** Anfitrião: técnicos com dono na sala (esperados) e quem está conectado agora. */
  | { t: 'presentes'; tecnicos: number[]; conectados?: number[] }
  /** Anfitrião: até quando dá para escalar (relógio do anfitrião); null = sem prazo. */
  | { t: 'prazo'; ate: number | null }
  /** Alguém entrou no meio do jogo com um clube sem técnico humano. */
  | { t: 'novoTecnico'; clubeId: string; nome: string };

/** Esperas da rodada online (parte do estado compartilhado). */
export interface Sala {
  /** Técnicos com alguém na sala: a rodada espera por eles (o anfitrião pode seguir sem). */
  presentes: number[];
  /** Quem está conectado agora (só para mostrar). */
  conectados?: number[];
  prontos: number[];
  pausas: number[];
  intervalo: number[];
  continuar: number[];
  /** Prazo para confirmar a escalação (ms, relógio do anfitrião). */
  prazoAte?: number | null;
}

export const salaVazia = (presentes: number[] = []): Sala => ({
  presentes,
  prontos: [],
  pausas: [],
  intervalo: [],
  continuar: [],
});

export interface Online {
  /** Índice do meu técnico. */
  meu: number;
  anfitriao: boolean;
}

/** O que o anfitrião manda para quem entra: o jogo inteiro, como está agora. */
export interface Retrato {
  estado: EstadoJogo;
  aoVivo: RodadaAoVivo | null;
  grupos?: RodadaAoVivo[] | null;
  sala: Sala;
}

interface JogoStore {
  tela: Tela;
  estado: EstadoJogo | null;
  /** Rodada sendo jogada ao vivo (null fora da partida). */
  aoVivo: RodadaAoVivo | null;
  /** Online: a rodada dividida em grupos de jogos, cada um com o seu relógio (aoVivo = grupos[0]). */
  grupos: RodadaAoVivo[] | null;
  slot: number;
  /** Índice (em estado.tecnicos) do técnico cuja tela está sendo vista. */
  vez: number;
  /** Técnicos que ainda precisam confirmar a escalação antes da rodada (null fora disso). */
  filaEscalacao: number[] | null;
  erro: string | null;
  /** Modo online (null no jogo local). */
  online: Online | null;
  sala: Sala | null;
  /** Envia uma operação ao anfitrião (online). */
  transmissor: ((op: Op) => Promise<Resposta>) | null;
  /** Títulos já comemorados nesta tela (online: cada um fecha a sua). */
  celebradosLocal: string[];
  verTecnico(indice: number): void;
  irPara(tela: Tela): void;
  /** Escolhe o slot e vai para a escolha de clube. */
  novoJogoNoSlot(slot: number): void;
  iniciar(tecnicos: { nome: string; clubeId: string }[]): Promise<void>;
  carregar(slot: number): Promise<void>;
  jogarRodada(): Promise<void>;
  encerrarTemporada(): Promise<void>;
  escalar(esc: Escalacao): void;
  /** "Jogar rodada": cada técnico com jogo escala o time; sem nenhum, simula direto. */
  comecarRodada(): Promise<void>;
  /** Confirma a escalação do técnico da vez; o último a confirmar começa a rodada ao vivo. */
  confirmarEscalacao(esc: Escalacao): void;
  cancelarEscalacao(): void;
  /** Online: desiste de estar pronto para a rodada. */
  cancelarPronto(): void;
  /** Avança um minuto de jogo. */
  avancarMinuto(): void;
  /** Substituições e mudanças táticas durante o jogo. */
  alterarNoJogo(clubeId: string, esc: Escalacao): ResultadoAlteracao;
  /** Escolhe quem bate o pênalti marcado para o time. */
  cobrarPenaltiNoJogo(clubeId: string, jogadorId: string): void;
  /** Online: para (ou solta) o jogo enquanto o técnico mexe no time. */
  pausarNoJogo(sim: boolean): void;
  /** Online: pronto para o 2º tempo. */
  prontoIntervalo(): void;
  /** Grava o resultado da rodada ao vivo e volta ao painel. */
  encerrarPartida(): Promise<void>;
  /** Online, anfitrião: segue sem esperar quem falta. */
  forcar(): void;
  /**
   * Executa uma ação do técnico da vez (mercado, contratos, mensagens) e salva.
   * Devolve o texto do resultado, quando houver.
   */
  executar<K extends NomeComando>(tipo: K, ...args: ArgsDe<K>): Promise<Resposta>;
  /** Técnico demitido assume o clube que fez a proposta. */
  aceitarProposta(clubeId: string): Promise<void>;
  celebrarLocal(chaves: string[]): void;
  // ---- online
  entrarOnline(online: Online, retrato: Retrato, transmissor: (op: Op) => Promise<Resposta>, slot?: number): void;
  sairOnline(): void;
  retrato(): Retrato;
  /** Aplica uma operação numerada pelo anfitrião. `origem` = técnico que a fez. */
  aplicarOnline(op: Op, origem: number): Resposta & { fimDeRodada?: boolean };
}

/** O técnico da vez e o clube dele. */
export function useTecnico(): { tecnico: Tecnico; indice: number; clubeId: string } {
  const estado = useJogo((s) => s.estado)!;
  const vez = useJogo((s) => s.vez);
  const indice = Math.min(vez, estado.tecnicos.length - 1);
  const tecnico = estado.tecnicos[indice]!;
  return { tecnico, indice, clubeId: tecnico.clubeId };
}

// O banco inicial é gerado uma única vez por sessão.
let banco: ReturnType<typeof criarBancoDeDados> | null = null;
export const bancoInicial = () => (banco ??= criarBancoDeDados());

/** Quem controla um time em campo na rodada ao vivo. */
export function controladoresDe(estado: EstadoJogo, ao: RodadaAoVivo): number[] {
  const emCampo = new Set(
    ao.partidas
      .flatMap((p) => [p.mandante, p.visitante])
      .filter((l) => l.controlado)
      .map((l) => l.clubeId),
  );
  return estado.tecnicos.map((t, i) => (!t.demissao && emCampo.has(t.clubeId) ? i : -1)).filter((i) => i >= 0);
}

const sem = (lista: number[], i: number) => lista.filter((x) => x !== i);
const com = (lista: number[], i: number) => (lista.includes(i) ? lista : [...lista, i]);

let salvarTimer: number | undefined;

export const useJogo = create<JogoStore>((set, get) => {
  /** Toda mudança de estado do jogo passa por aqui e é salva automaticamente no slot. */
  const atualizar = async (estado: EstadoJogo) => {
    set({ estado, erro: null });
    await salvar();
  };
  /** Salva no slot. Online, só o anfitrião salva, sem pressa (o jogo inteiro pesa alguns MB). */
  const salvar = async () => {
    const { online, estado, slot } = get();
    if (!estado) return;
    if (!online) return armazenamento.salvar(slot, estado);
    // Online, todos guardam uma cópia (o convidado no slot da cópia online): se o
    // anfitrião sair, quem assume continua dali. Sem pressa: o jogo pesa alguns MB.
    window.clearTimeout(salvarTimer);
    salvarTimer = window.setTimeout(() => {
      const e = get().estado;
      const o = get().online;
      if (e && o) void armazenamento.salvar(o.anfitriao ? get().slot : SLOT_ONLINE, e);
    }, 1500);
  };
  const comEstado = (): EstadoJogo => {
    const e = get().estado;
    if (!e) throw new Error('Nenhum jogo em andamento');
    return e;
  };
  const enviar = (op: Op): Promise<Resposta> => {
    const t = get().transmissor;
    if (!t) return Promise.resolve({ ok: false, texto: 'Sem conexão com a sala.' });
    return t(op);
  };

  /** Grupos da rodada (offline, um só). */
  const gruposAtuais = (): RodadaAoVivo[] => get().grupos ?? (get().aoVivo ? [get().aoVivo!] : []);
  /** Publica a mudança num grupo (nova referência para a tela redesenhar). */
  const tocar = (g: number) => {
    const gs = gruposAtuais().slice();
    gs[g] = { ...gs[g]! };
    set({ grupos: gs, aoVivo: gs[0]! });
  };
  /** O grupo pode andar? (sem paradas, sem pausa de quem joga nele, não está no intervalo nem no fim). */
  const grupoRodando = (e: EstadoJogo, sala: Sala, g: RodadaAoVivo) => {
    if (g.fase === 'fim' || g.fase === 'intervalo' || g.paradas.length) return false;
    const ctl = controladoresDe(e, g);
    return !sala.pausas.some((i) => ctl.includes(i));
  };

  /** Online: depois de cada operação, vê se todos já estão prontos para seguir. */
  const seguirSePuder = (): { fimDeRodada?: boolean } => {
    const { estado: e, aoVivo: ao, sala } = get();
    if (!e || !sala) return {};
    const esperados = sala.presentes.filter((i) => i < e.tecnicos.length);
    if (!ao) {
      if (esperados.length === 0 || !esperados.every((i) => sala.prontos.includes(i)) || temporadaEncerrada(e)) return {};
      const humanos = clubesHumanos(e);
      const algumJoga = partidasDaRodada(e, e.rodadaAtual).some(
        (p) => humanos.includes(p.mandanteId) || humanos.includes(p.visitanteId),
      );
      const s = { ...sala, prontos: [], pausas: [], intervalo: [], continuar: [], prazoAte: null };
      if (algumJoga) {
        const gs = dividirRodada(iniciarRodada(e, { usuarioIds: humanos }));
        set({ aoVivo: gs[0]!, grupos: gs, sala: s, tela: 'partida', filaEscalacao: null });
        return {};
      }
      set({ estado: jogarRodada(e), sala: s, filaEscalacao: null });
      void salvar();
      return { fimDeRodada: true };
    }
    // Cada grupo sai do intervalo quando os técnicos dele voltam do vestiário.
    const gs = gruposAtuais();
    let s = sala;
    gs.forEach((g, k) => {
      if (g.fase !== 'intervalo') return;
      const ctl = controladoresDe(e, g).filter((i) => esperados.includes(i));
      if (!ctl.every((i) => s.intervalo.includes(i))) return;
      avancarMinuto(g, e);
      const todos = controladoresDe(e, g);
      s = { ...s, intervalo: s.intervalo.filter((i) => !todos.includes(i)), pausas: s.pausas.filter((i) => !todos.includes(i)) };
      set({ sala: s });
      tocar(k);
    });
    // Só no fim todos esperam todos, para voltar ao painel juntos.
    if (gs.every((g) => g.fase === 'fim') && esperados.every((i) => s.continuar.includes(i))) {
      set({
        estado: finalizarRodada(e, juntarRodada(gs)),
        aoVivo: null,
        grupos: null,
        tela: get().tela === 'partida' ? 'painel' : get().tela,
        sala: { ...sala, prontos: [], pausas: [], intervalo: [], continuar: [] },
      });
      void salvar();
      return { fimDeRodada: true };
    }
    return {};
  };

  return {
    tela: 'menu',
    estado: null,
    aoVivo: null,
    grupos: null,
    slot: 1,
    vez: 0,
    filaEscalacao: null,
    erro: null,
    online: null,
    sala: null,
    transmissor: null,
    celebradosLocal: [],

    irPara: (tela) => set({ tela, erro: null }),
    verTecnico: (vez) => (get().online ? undefined : set({ vez, filaEscalacao: null })),

    novoJogoNoSlot: (slot) => set({ slot, tela: 'escolher-clube', erro: null }),

    async iniciar(tecnicos) {
      try {
        const estado = novoJogo(bancoInicial(), { tecnicos, seed: Date.now() });
        set({
          tela: 'painel',
          vez: 0,
          filaEscalacao: null,
          online: null,
          sala: null,
          transmissor: null,
          aoVivo: null,
          grupos: null,
        });
        await atualizar(estado);
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },

    async carregar(slot) {
      try {
        const estado = await armazenamento.carregar(slot);
        if (!estado) return set({ erro: 'Slot vazio' });
        // Saves anteriores às rivalidades: completa a partir do cadastro.
        for (const c of Object.values(estado.clubes)) c.rivais ??= rivaisDe(c.id);
        set({
          estado,
          slot,
          tela: 'painel',
          vez: 0,
          filaEscalacao: null,
          erro: null,
          online: null,
          sala: null,
          transmissor: null,
          aoVivo: null,
          grupos: null,
        });
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },

    async jogarRodada() {
      const e = comEstado();
      if (temporadaEncerrada(e) || get().online) return;
      await atualizar(jogarRodada(e));
    },

    async encerrarTemporada() {
      if (get().online) {
        await enviar({ t: 'temporada' });
        return;
      }
      await atualizar(encerrarTemporada(comEstado()));
    },

    async comecarRodada() {
      const e = comEstado();
      if (temporadaEncerrada(e)) return;
      const jogos = partidasDaRodada(e, e.rodadaAtual);
      const joga = (i: number) => {
        const t = e.tecnicos[i]!;
        return !t.demissao && jogos.some((p) => p.mandanteId === t.clubeId || p.visitanteId === t.clubeId);
      };
      const online = get().online;
      if (online) {
        // Online: cada um escala o próprio time; quem não joga só avisa que está pronto.
        if (joga(online.meu)) set({ filaEscalacao: [online.meu], vez: online.meu, erro: null });
        else await enviar({ t: 'pronto', esc: null });
        return;
      }
      const fila = e.tecnicos.map((_, i) => i).filter(joga);
      if (fila.length === 0) return get().jogarRodada();
      set({ filaEscalacao: fila, vez: fila[0]!, erro: null });
    },

    confirmarEscalacao(esc) {
      const fila = get().filaEscalacao;
      if (!fila?.length) return;
      if (get().online) {
        set({ filaEscalacao: null });
        void enviar({ t: 'pronto', esc });
        return;
      }
      try {
        const atual = comEstado();
        const e = definirEscalacao(atual, atual.tecnicos[fila[0]!]!.clubeId, esc);
        const resto = fila.slice(1);
        if (resto.length) {
          set({ estado: e, filaEscalacao: resto, vez: resto[0]! });
        } else {
          const ids = clubesHumanos(e);
          set({ estado: e, filaEscalacao: null, aoVivo: iniciarRodada(e, { usuarioIds: ids }), tela: 'partida', erro: null });
        }
        void armazenamento.salvar(get().slot, e);
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },

    cancelarEscalacao: () => set({ filaEscalacao: null }),
    cancelarPronto: () => void enviar({ t: 'naoPronto' }),

    avancarMinuto() {
      const ao = get().aoVivo;
      if (!ao) return;
      if (get().online) {
        // O anfitrião marca o relógio de cada grupo que pode andar.
        const { estado: e, sala } = get();
        if (!get().online!.anfitriao || !e || !sala) return;
        gruposAtuais().forEach((g, k) => grupoRodando(e, sala, g) && void enviar({ t: 'minuto', g: k }));
        return;
      }
      avancarMinuto(ao, comEstado());
      set({ aoVivo: { ...ao } });
    },

    alterarNoJogo(clubeId, esc) {
      const ao = get().aoVivo;
      if (!ao) return { ok: false, erro: 'Nenhuma partida em andamento' };
      if (get().online) {
        // Confere aqui numa cópia; se valer, todos aplicam na ordem do anfitrião.
        const gs = gruposAtuais();
        const r = alterarEscalacao(structuredClone(gs[grupoDoClube(gs, clubeId)]!), comEstado(), clubeId, esc);
        if (r.ok) void enviar({ t: 'alterar', esc });
        return r;
      }
      const r = alterarEscalacao(ao, comEstado(), clubeId, esc);
      set({ aoVivo: { ...ao } });
      return r;
    },

    cobrarPenaltiNoJogo(clubeId, jogadorId) {
      const ao = get().aoVivo;
      if (!ao) return;
      if (get().online) {
        void enviar({ t: 'penalti', jogadorId });
        return;
      }
      cobrarPenalti(ao, comEstado(), clubeId, jogadorId);
      set({ aoVivo: { ...ao } });
    },

    pausarNoJogo: (sim) => void (get().online && enviar({ t: 'pausa', sim })),
    prontoIntervalo: () => void enviar({ t: 'intervalo' }),
    forcar: () => void (get().online?.anfitriao && enviar({ t: 'forcar' })),

    async encerrarPartida() {
      const ao = get().aoVivo;
      if (!ao) return;
      if (get().online) {
        await enviar({ t: 'continuar' });
        return;
      }
      set({ aoVivo: null, tela: 'painel' });
      await atualizar(finalizarRodada(comEstado(), ao));
    },

    async executar(tipo, ...args) {
      if (get().online) return enviar({ t: 'cmd', tipo, args });
      const atual = comEstado();
      const r = aplicarComando(atual, get().vez, tipo, args);
      if (r.estado !== atual) await atualizar(r.estado);
      return { ok: r.ok, texto: r.texto };
    },

    async aceitarProposta(clubeId) {
      await get().executar('aceitarProposta', clubeId);
    },

    celebrarLocal: (chaves) => set({ celebradosLocal: [...get().celebradosLocal, ...chaves] }),

    escalar(esc) {
      if (get().online) {
        // Mostra na hora; a ordem oficial vem do anfitrião.
        const e = comEstado();
        try {
          set({ estado: definirEscalacao(e, e.tecnicos[get().online!.meu]!.clubeId, esc) });
        } catch {
          /* inválida: o anfitrião também recusa */
        }
        void enviar({ t: 'escalar', esc });
        return;
      }
      try {
        const e = comEstado();
        void atualizar(definirEscalacao(e, e.tecnicos[get().vez]!.clubeId, esc));
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },

    // ------------------------------------------------------------------ online

    entrarOnline(online, retrato, transmissor, slot) {
      set({
        online,
        transmissor,
        estado: retrato.estado,
        aoVivo: retrato.grupos?.[0] ?? retrato.aoVivo,
        sala: retrato.sala,
        vez: online.meu,
        filaEscalacao: null,
        grupos: retrato.grupos ?? (retrato.aoVivo ? [retrato.aoVivo] : null),
        tela: retrato.aoVivo ? 'partida' : 'painel',
        erro: null,
        ...(slot ? { slot } : {}),
      });
      void salvar();
    },

    sairOnline: () =>
      set({
        online: null,
        transmissor: null,
        sala: null,
        estado: null,
        aoVivo: null,
        grupos: null,
        filaEscalacao: null,
        tela: 'menu',
      }),

    retrato: () => ({ estado: comEstado(), aoVivo: get().aoVivo, grupos: get().grupos, sala: get().sala ?? salaVazia() }),

    aplicarOnline(op, origem) {
      const e = get().estado;
      const sala = get().sala ?? salaVazia();
      if (!e) return { ok: false, texto: 'Sem jogo.' };
      const ao = get().aoVivo;
      const clubeDe = (i: number) => e.tecnicos[i]?.clubeId ?? '';
      let resposta: Resposta = { ok: true, texto: '' };
      switch (op.t) {
        case 'cmd': {
          const r = aplicarComando(e, origem, op.tipo, op.args);
          if (r.estado !== e) {
            set({ estado: r.estado });
            void salvar();
          }
          resposta = { ok: r.ok, texto: r.texto };
          break;
        }
        case 'escalar':
          try {
            set({ estado: definirEscalacao(e, clubeDe(origem), op.esc) });
            void salvar();
          } catch (x) {
            resposta = { ok: false, texto: (x as Error).message };
          }
          break;
        case 'pronto': {
          if (ao) break;
          let novo = e;
          if (op.esc) {
            try {
              novo = definirEscalacao(e, clubeDe(origem), op.esc);
            } catch (x) {
              resposta = { ok: false, texto: (x as Error).message };
              break;
            }
          }
          set({ estado: novo, sala: { ...sala, prontos: com(sala.prontos, origem) } });
          break;
        }
        case 'naoPronto':
          if (!ao) set({ sala: { ...sala, prontos: sem(sala.prontos, origem) } });
          break;
        case 'minuto': {
          const k = op.g ?? 0;
          const g = gruposAtuais()[k];
          if (g && grupoRodando(e, sala, g)) {
            avancarMinuto(g, e);
            tocar(k);
          }
          break;
        }
        case 'alterar': {
          const gs = gruposAtuais();
          const k = grupoDoClube(gs, clubeDe(origem));
          const g = gs[k];
          if (g && g.fase !== 'fim') {
            const r = alterarEscalacao(g, e, clubeDe(origem), op.esc);
            tocar(k);
            resposta = { ok: r.ok, texto: r.erro ?? '' };
          }
          break;
        }
        case 'penalti': {
          const gs = gruposAtuais();
          const k = grupoDoClube(gs, clubeDe(origem));
          const g = gs[k];
          if (g && g.fase !== 'fim') {
            const r = cobrarPenalti(g, e, clubeDe(origem), op.jogadorId);
            tocar(k);
            resposta = { ok: r.ok, texto: r.erro ?? '' };
          }
          break;
        }
        case 'pausa':
          if (ao) set({ sala: { ...sala, pausas: op.sim ? com(sala.pausas, origem) : sem(sala.pausas, origem) } });
          break;
        case 'intervalo': {
          const gs = gruposAtuais();
          if (gs[grupoDoClube(gs, clubeDe(origem))]?.fase === 'intervalo')
            set({ sala: { ...sala, intervalo: com(sala.intervalo, origem) } });
          break;
        }
        case 'continuar': {
          // Cada um pode marcar quando o próprio jogo acaba; a volta ao painel espera todos.
          const gs = gruposAtuais();
          if (gs[grupoDoClube(gs, clubeDe(origem))]?.fase === 'fim')
            set({ sala: { ...sala, continuar: com(sala.continuar, origem) } });
          break;
        }
        case 'temporada':
          if (!ao && temporadaEncerrada(e)) {
            set({ estado: encerrarTemporada(e), sala: { ...sala, prontos: [] } });
            void salvar();
            return { ok: true, texto: '', fimDeRodada: true };
          }
          break;
        case 'prazo':
          set({ sala: { ...sala, prazoAte: op.ate } });
          break;
        case 'novoTecnico':
          try {
            const r = adicionarTecnico(e, op.nome, op.clubeId);
            set({ estado: r.estado });
            void salvar();
            resposta = { ok: true, texto: '' };
          } catch (x) {
            resposta = { ok: false, texto: (x as Error).message };
          }
          break;
        case 'presentes':
          set({
            sala: {
              ...sala,
              presentes: op.tecnicos,
              conectados: op.conectados ?? op.tecnicos,
              pausas: sala.pausas.filter((i) => (op.conectados ?? op.tecnicos).includes(i)),
            },
          });
          break;
        case 'forcar': {
          // Todos contam como prontos; quem não confirmou joga com a escalação salva.
          const todos = e.tecnicos.map((_, i) => i);
          if (!ao) set({ sala: { ...sala, prontos: todos } });
          else {
            // Só destrava o que está esperando agora: intervalos e fins de jogo atuais.
            const gs = gruposAtuais();
            gs.forEach((g, k) => {
              g.paradas = [];
              tocar(k);
            });
            const fase = (i: number) => gs[grupoDoClube(gs, clubeDe(i))]?.fase;
            set({
              sala: {
                ...sala,
                pausas: [],
                intervalo: todos.filter((i) => sala.intervalo.includes(i) || fase(i) === 'intervalo'),
                continuar: todos.filter((i) => sala.continuar.includes(i) || fase(i) === 'fim'),
              },
            });
          }
          break;
        }
      }
      return { ...resposta, ...seguirSePuder() };
    },
  };
});
