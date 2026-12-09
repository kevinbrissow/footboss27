import {
  aceitarProposta,
  alterarEscalacao,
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

export type Tela = 'menu' | 'escolher-clube' | 'painel' | 'partida';

interface JogoStore {
  tela: Tela;
  estado: EstadoJogo | null;
  /** Rodada sendo jogada ao vivo (null fora da partida). */
  aoVivo: RodadaAoVivo | null;
  slot: number;
  erro: string | null;
  irPara(tela: Tela): void;
  /** Escolhe o slot e vai para a escolha de clube. */
  novoJogoNoSlot(slot: number): void;
  iniciar(clubeId: string, nomeTecnico: string): Promise<void>;
  carregar(slot: number): Promise<void>;
  jogarRodada(): Promise<void>;
  encerrarTemporada(): Promise<void>;
  escalar(esc: Escalacao): void;
  /** Confirma a escalação da tela pré-jogo e joga a rodada. */
  escalarEJogar(esc: Escalacao): Promise<void>;
  /** Confirma a escalação e começa a rodada ao vivo. */
  iniciarPartida(esc: Escalacao): void;
  /** Avança um minuto de jogo. */
  avancarMinuto(): void;
  /** Substituições e mudanças táticas durante o jogo. */
  alterarNoJogo(esc: Escalacao): ResultadoAlteracao;
  /** Grava o resultado da rodada ao vivo e volta ao painel. */
  encerrarPartida(): Promise<void>;
  /** Técnico demitido assume o clube que fez a proposta. */
  aceitarProposta(clubeId: string): Promise<void>;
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
    erro: null,

    irPara: (tela) => set({ tela, erro: null }),

    novoJogoNoSlot: (slot) => set({ slot, tela: 'escolher-clube', erro: null }),

    async iniciar(clubeId, nomeTecnico) {
      const estado = novoJogo(bancoInicial(), { clubeId, nomeTecnico, seed: Date.now() });
      set({ tela: 'painel' });
      await atualizar(estado);
    },

    async carregar(slot) {
      try {
        const estado = await armazenamento.carregar(slot);
        if (!estado) return set({ erro: 'Slot vazio' });
        // Saves anteriores às rivalidades: completa a partir do cadastro.
        for (const c of Object.values(estado.clubes)) c.rivais ??= rivaisDe(c.id);
        set({ estado, slot, tela: 'painel', erro: null });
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

    async escalarEJogar(esc) {
      try {
        const e = definirEscalacao(comEstado(), comEstado().clubeUsuarioId, esc);
        if (temporadaEncerrada(e)) return;
        await atualizar(jogarRodada(e));
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },

    iniciarPartida(esc) {
      try {
        const e = definirEscalacao(comEstado(), comEstado().clubeUsuarioId, esc);
        if (temporadaEncerrada(e)) return;
        set({ estado: e, aoVivo: iniciarRodada(e, { usuarioId: e.clubeUsuarioId }), tela: 'partida', erro: null });
        void armazenamento.salvar(get().slot, e);
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },

    avancarMinuto() {
      const ao = get().aoVivo;
      if (!ao) return;
      avancarMinuto(ao, comEstado());
      set({ aoVivo: { ...ao } });
    },

    alterarNoJogo(esc) {
      const ao = get().aoVivo;
      if (!ao) return { ok: false, erro: 'Nenhuma partida em andamento' };
      const r = alterarEscalacao(ao, comEstado(), comEstado().clubeUsuarioId, esc);
      set({ aoVivo: { ...ao } });
      return r;
    },

    async encerrarPartida() {
      const ao = get().aoVivo;
      if (!ao) return;
      set({ aoVivo: null, tela: 'painel' });
      await atualizar(finalizarRodada(comEstado(), ao));
    },

    async aceitarProposta(clubeId) {
      await atualizar(aceitarProposta(comEstado(), clubeId));
    },

    escalar(esc) {
      try {
        void atualizar(definirEscalacao(comEstado(), comEstado().clubeUsuarioId, esc));
      } catch (e) {
        set({ erro: (e as Error).message });
      }
    },
  };
});
