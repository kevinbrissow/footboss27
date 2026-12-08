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
const chave = (slot: number) => `footboss:save:${slot}`;
const chaveResumo = (slot: number) => `footboss:resumo:${slot}`;

export const armazenamentoLocal: Armazenamento = {
  async listar() {
    return SLOTS.flatMap((slot) => {
      const r = localStorage.getItem(chaveResumo(slot));
      return r ? [JSON.parse(r) as ResumoSave] : [];
    });
  },
  async salvar(slot, estado) {
    const resumo: ResumoSave = {
      slot,
      clube: estado.clubes[estado.clubeUsuarioId]?.nome ?? '?',
      tecnico: estado.nomeTecnico,
      ano: estado.ano,
      rodada: estado.rodadaAtual,
      salvoEm: new Date().toISOString(),
    };
    localStorage.setItem(chave(slot), serializar(estado));
    localStorage.setItem(chaveResumo(slot), JSON.stringify(resumo));
  },
  async carregar(slot) {
    const texto = localStorage.getItem(chave(slot));
    return texto ? desserializar(texto) : null;
  },
  async apagar(slot) {
    localStorage.removeItem(chave(slot));
    localStorage.removeItem(chaveResumo(slot));
  },
};
