import { createContext, useContext } from 'react';

/** Ações da tela principal que os cartões podem chamar (abrir a central de mensagens, trocar de aba). */
export interface AcoesPainel {
  abrirMensagens: (id?: number) => void;
  irParaAba: (aba: string) => void;
}

export const ContextoPainel = createContext<AcoesPainel>({ abrirMensagens: () => {}, irParaAba: () => {} });
export const useAcoesPainel = () => useContext(ContextoPainel);
