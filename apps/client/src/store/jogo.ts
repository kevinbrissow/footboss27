import {
  aceitarProposta,
  alterarEscalacao,
  clubesHumanos,
  partidasDaRodada,
  type Tecnico,
  avancarMinuto,
  finalizarRodada,
  iniciarRodada,
  type ResultadoAlteracao,
  type RodadaAoVivo,
  definirEscalacao,
  encerrarTemporada,
  jogarRodada,
  novoJogo,
  temporadaEncerrada,
  type Escalacao,
  type EstadoJogo,
} from '@footboss/engine';
import { criarBancoDeDados, rivaisDe } from '@footboss/data';
import { create } from 'zustand';
import { armazenamentoLocal as armazenamento } from '../lib/armazenamento';

export type Tela = 'menu' | 'escolher-clube' | 'painel' | 'partida' | 'editor';

interface JogoStore {
  tela: Tela;
  estado: EstadoJogo | null;
  /** Rodada sendo jogada ao vivo (null fora da partida). */
  aoVivo: RodadaAoVivo | null;
  slot: number;
  /** Índice (em estado.tecnicos) do técnico cuja tela está sendo vista. */
  vez: number;
  /** Técnicos que ainda precisam confirmar a escalação antes da rodada (null fora disso). */
  filaEscalacao: number[] | null;
  erro: string | null;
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
  /** Avança um minuto de jogo. */
  avancarMinuto(): void;
  /** Substituições e mudanças táticas durante o jogo. */
  alterarNoJogo(clubeId: string, esc: Escalacao): ResultadoAlteracao;
  /** Grava o resultado da rodada ao vivo e volta ao painel. */
  encerrarPartida(): Promise<void>;
  /**
   * Executa uma ação do técnico da vez (mercado, contratos, mensagens) e salva.
   * Devolve o texto do resultado, quando houver.
   */
  executar(f: (e: EstadoJogo, vez: number) => EstadoJogo | { estado: EstadoJogo; ok: boolean; texto: string }): Promise<{ ok: boolean; texto: string }>;
  /** Técnico demitido assume o clube que fez a proposta. */
  aceitarProposta(clubeId: string): Promise<void>;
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

export const useJogo = create<JogoStore>((set, get) => {
  /** Toda mudança de estado do jogo passa por aqui e é salva automaticamente no slot. */
  const atualizar = async (estado: EstadoJogo) => {
    set({ estado, erro: null });
    await armazenamento.salvar(get().slot, estado);
  };
  const comEstado = (): EstadoJogo => {
    const e = get().estado;
    if (!e) throw new Error('Nenhum jogo em andamento');
    return e;
  };

  return {
    tela: 'menu',
    estado: null,
    aoVivo: null,
    slot: 1,
    vez: 0,
    filaEscalacao: null,
    erro: null,

    irPara: (tela) => set({ tela, erro: null }),
    verTecnico: (vez) => set({ vez, filaEscalacao: null }),

    novoJogoNoSlot: (slot) => set({ slot, tela: 'escolher-clube', erro: null }),

    async iniciar(tecnicos) {
      try {
        const estado = novoJogo(bancoInicial(), { tecnicos, seed: Date.now() });
        set({ tela: 'painel', vez: 0, filaEscalacao: null });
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
        set({ estado, slot, tela: 'painel', vez: 0, filaEscalacao: null, erro: null });
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },

    async jogarRodada() {
      const e = comEstado();
      if (temporadaEncerrada(e)) return;
      await atualizar(jogarRodada(e));
    },

    async encerrarTemporada() {
      await atualizar(encerrarTemporada(comEstado()));
    },

    async comecarRodada() {
      const e = comEstado();
      if (temporadaEncerrada(e)) return;
      const jogos = partidasDaRodada(e, e.rodadaAtual);
      const fila = e.tecnicos
        .map((t, i) => ({ t, i }))
        .filter(({ t }) => !t.demissao && jogos.some((p) => p.mandanteId === t.clubeId || p.visitanteId === t.clubeId))
        .map(({ i }) => i);
      if (fila.length === 0) return get().jogarRodada();
      set({ filaEscalacao: fila, vez: fila[0]!, erro: null });
    },

    confirmarEscalacao(esc) {
      const fila = get().filaEscalacao;
      if (!fila?.length) return;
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

    avancarMinuto() {
      const ao = get().aoVivo;
      if (!ao) return;
      avancarMinuto(ao, comEstado());
      set({ aoVivo: { ...ao } });
    },

    alterarNoJogo(clubeId, esc) {
      const ao = get().aoVivo;
      if (!ao) return { ok: false, erro: 'Nenhuma partida em andamento' };
      const r = alterarEscalacao(ao, comEstado(), clubeId, esc);
      set({ aoVivo: { ...ao } });
      return r;
    },

    async encerrarPartida() {
      const ao = get().aoVivo;
      if (!ao) return;
      set({ aoVivo: null, tela: 'painel' });
      await atualizar(finalizarRodada(comEstado(), ao));
    },

    async executar(f) {
      try {
        const r = f(comEstado(), get().vez);
        if ('estado' in r) {
          if (r.estado !== get().estado) await atualizar(r.estado);
          return { ok: r.ok, texto: r.texto };
        }
        await atualizar(r);
        return { ok: true, texto: '' };
      } catch (e) {
        return { ok: false, texto: (e as Error).message };
      }
    },

    async aceitarProposta(clubeId) {
      await atualizar(aceitarProposta(comEstado(), get().vez, clubeId));
    },

    escalar(esc) {
      try {
        const e = comEstado();
        void atualizar(definirEscalacao(e, e.tecnicos[get().vez]!.clubeId, esc));
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },
  };
});
