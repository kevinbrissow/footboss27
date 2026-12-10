import { CONFIANCA_INICIAL } from './confianca';
import { gerarNomePessoa } from './gerador';
import { marco } from './noticias';
import { Rng } from './rng';
import { VERSAO_ESTADO } from './temporada';
import { caracteristicasPadrao } from './caracteristicas';
import { estatisticasZeradas, type EstadoJogo } from './tipos';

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
  // Campos da versão de um só técnico (até a v3).
  const antigo = dados as unknown as {
    clubeUsuarioId?: string;
    nomeTecnico?: string;
    demissao?: EstadoJogo['tecnicos'][number]['demissao'];
  };
  // v1 → v2: técnicos nos clubes e feed de notícias.
  if (estado.versao < 2) {
    const rng = new Rng(estado.rng ^ 0x5eed);
    for (const c of Object.values(estado.clubes)) {
      c.tecnico ??= c.id === antigo.clubeUsuarioId ? antigo.nomeTecnico! : gerarNomePessoa(rng);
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
    antigo.demissao ??= null;
    estado.versao = 3;
  }
  // v3 → v4: vários técnicos humanos.
  if (estado.versao < 4) {
    estado.tecnicos = [
      { nome: antigo.nomeTecnico ?? 'Técnico', clubeId: antigo.clubeUsuarioId!, demissao: antigo.demissao ?? null },
    ];
    delete antigo.clubeUsuarioId;
    delete antigo.nomeTecnico;
    delete antigo.demissao;
    estado.versao = 4;
  }
  // v4 → v5: energia dos jogadores.
  if (estado.versao < 5) {
    for (const j of Object.values(estado.jogadores)) j.energia ??= 100;
    estado.versao = 5;
  }
  // v5 → v6: características, estatísticas e notas.
  if (estado.versao < 6) {
    for (const j of Object.values(estado.jogadores)) {
      j.caracteristicas ??= caracteristicasPadrao({ id: `${j.clubeId}:${j.nome}`, nome: j.nome, posicao: j.posicao });
      j.estatisticas ??= { temporada: estatisticasZeradas(), carreira: estatisticasZeradas() };
    }
    estado.mensagens ??= [];
    estado.seqMensagem ??= 1;
    estado.versao = 6;
  }
  return estado;
}
