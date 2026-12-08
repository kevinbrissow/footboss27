import { VERSAO_ESTADO } from './temporada';
import type { EstadoJogo } from './tipos';

/** Serializa o estado para salvar (localStorage, arquivo ou servidor). */
export function serializar(estado: EstadoJogo): string {
  return JSON.stringify(estado);
}

/** Restaura um estado salvo, validando a versão e aplicando migrações futuras. */
export function desserializar(texto: string): EstadoJogo {
  const dados = JSON.parse(texto) as Partial<EstadoJogo>;
  if (typeof dados !== 'object' || dados === null || typeof dados.versao !== 'number') {
    throw new Error('Arquivo de jogo salvo inválido');
  }
  if (dados.versao > VERSAO_ESTADO) {
    throw new Error(`Jogo salvo em uma versão mais nova (${dados.versao}). Atualize o FootBoss.`);
  }
  // Migrações entre versões entram aqui: if (dados.versao < 2) { ... }
  return dados as EstadoJogo;
}
