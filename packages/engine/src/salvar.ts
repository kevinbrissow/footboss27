import { CONFIANCA_INICIAL } from './confianca';
import { gerarNomePessoa } from './gerador';
import { marco } from './noticias';
import { Rng } from './rng';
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
  const estado = dados as EstadoJogo;
  // v1 → v2: técnicos nos clubes e feed de notícias.
  if (estado.versao < 2) {
    const rng = new Rng(estado.rng ^ 0x5eed);
    for (const c of Object.values(estado.clubes)) {
      c.tecnico ??= c.id === estado.clubeUsuarioId ? estado.nomeTecnico : gerarNomePessoa(rng);
      c.tecnicoDesde ??= marco(estado.ano, 0);
    }
    estado.noticias ??= [];
    estado.seqNoticia ??= 1;
    estado.versao = 2;
  }
  // v2 → v3: confiança da torcida e da diretoria.
  if (estado.versao < 3) {
    for (const c of Object.values(estado.clubes)) {
      c.torcida ??= CONFIANCA_INICIAL.torcida;
      c.diretoria ??= CONFIANCA_INICIAL.diretoria;
    }
    estado.demissao ??= null;
    estado.versao = 3;
  }
  return estado;
}
