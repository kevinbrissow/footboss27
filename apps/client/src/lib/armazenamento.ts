import { desserializar, serializar, type EstadoJogo } from '@footboss/engine';

/**
 * Onde os jogos salvos ficam. Hoje: localStorage do navegador.
 * No Electron, troca-se por arquivos em app.getPath('userData');
 * no modo online, por uma API — o resto do app não muda.
 */
export interface Armazenamento {
  listar(): Promise<ResumoSave[]>;
  salvar(slot: number, estado: EstadoJogo): Promise<void>;
  carregar(slot: number): Promise<EstadoJogo | null>;
  apagar(slot: number): Promise<void>;
}

export interface ResumoSave {
  slot: number;
  clube: string;
  tecnico: string;
  ano: number;
  rodada: number;
  salvoEm: string;
}

export const SLOTS = [1, 2, 3] as const;
/** Cópia do jogo online guardada por quem é convidado (para continuar se o anfitrião sair). */
export const SLOT_ONLINE = 9;
/** localStorage pode não existir (ex.: página em sandbox); nesse caso os saves ficam só na memória. */
const memoria = new Map<string, string>();
const disco = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return memoria.get(k) ?? null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      memoria.set(k, v);
    }
  },
  del(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      memoria.delete(k);
    }
  },
};

const chave = (slot: number) => `footboss:save:${slot}`;
const chaveResumo = (slot: number) => `footboss:resumo:${slot}`;

export const armazenamentoLocal: Armazenamento = {
  async listar() {
    return [...SLOTS, SLOT_ONLINE].flatMap((slot) => {
      const r = disco.get(chaveResumo(slot));
      return r ? [JSON.parse(r) as ResumoSave] : [];
    });
  },
  async salvar(slot, estado) {
    const resumo: ResumoSave = {
      slot,
      clube: estado.tecnicos.map((t) => (t.demissao ? 'sem clube' : (estado.clubes[t.clubeId]?.nome ?? '?'))).join(' · '),
      tecnico: estado.tecnicos.map((t) => t.nome).join(', '),
      ano: estado.ano,
      rodada: estado.rodadaAtual,
      salvoEm: new Date().toISOString(),
    };
    disco.set(chave(slot), serializar(estado));
    disco.set(chaveResumo(slot), JSON.stringify(resumo));
  },
  async carregar(slot) {
    const texto = disco.get(chave(slot));
    return texto ? desserializar(texto) : null;
  },
  async apagar(slot) {
    disco.del(chave(slot));
    disco.del(chaveResumo(slot));
  },
};
