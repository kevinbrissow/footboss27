import { bonusCaracteristicas, bonusEstrela } from './caracteristicas';
import { fatorEnergia, fatorEscolha } from './energia';
import { SETOR_DA_POSICAO, type Escalacao, type Estilo, type Formacao, type Jogador, type Posicao, type Setor } from './tipos';

/** Multiplicadores de ataque e defesa por estilo de jogo. */
export const ESTILOS: Record<Estilo, { nome: string; ataque: number; defesa: number }> = {
  defensivo: { nome: 'Defensivo', ataque: 0.93, defesa: 1.07 },
  equilibrado: { nome: 'Equilibrado', ataque: 1, defesa: 1 },
  ofensivo: { nome: 'Ofensivo', ataque: 1.07, defesa: 0.93 },
};

export const FORMACOES: Record<Formacao, readonly Posicao[]> = {
  '4-4-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MC', 'MEI', 'ATA', 'ATA'],
  '4-3-3': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'],
  '3-5-2': ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'ATA', 'ATA'],
  '4-2-3-1': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'VOL', 'PE', 'MEI', 'PD', 'ATA'],
  '5-3-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'ATA', 'ATA'],
};

export function disponivel(j: Jogador): boolean {
  return j.lesao === 0 && j.suspensao === 0;
}

/** Quanto da força do jogador é aproveitada ao atuar numa posição. */
export function fatorPosicao(j: Jogador, posicao: Posicao): number {
  if (j.posicao === posicao) return 1;
  if (j.posicoesSecundarias.includes(posicao)) return 0.95;
  if (posicao === 'GOL' || j.posicao === 'GOL') return 0.3;
  if (SETOR_DA_POSICAO[j.posicao] === SETOR_DA_POSICAO[posicao]) return 0.85;
  return 0.65;
}

export function rendimento(j: Jogador, posicao: Posicao): number {
  return j.forca * fatorPosicao(j, posicao);
}

/** Ordem de preenchimento: posições mais "raras" primeiro, para não desperdiçar especialistas. */
const PRIORIDADE: Posicao[] = ['GOL', 'LD', 'LE', 'ZAG', 'ATA', 'VOL', 'PE', 'PD', 'MEI', 'MC'];

/** Monta automaticamente o melhor time possível numa formação. */
export function escalarAutomatico(elenco: readonly Jogador[], formacao: Formacao): Escalacao {
  const vagas = FORMACOES[formacao]
    .map((pos, slot) => ({ pos, slot }))
    .sort((a, b) => PRIORIDADE.indexOf(a.pos) - PRIORIDADE.indexOf(b.pos));
  const livres = elenco.filter(disponivel);
  const titulares: string[] = new Array(11);
  const usados = new Set<string>();

  for (const { pos, slot } of vagas) {
    let melhor: Jogador | undefined;
    let melhorValor = -1;
    for (const j of livres) {
      if (usados.has(j.id)) continue;
      // Cansado rende menos: a escalação automática poupa quem está sem energia.
      const v = rendimento(j, pos) * fatorEscolha(j.energia ?? 100);
      if (v > melhorValor) {
        melhor = j;
        melhorValor = v;
      }
    }
    if (melhor) {
      usados.add(melhor.id);
      titulares[slot] = melhor.id;
    }
  }
  const ids = titulares.filter(Boolean);
  return { formacao, titulares: ids, reservas: montarBanco(elenco, ids) };
}

/** Quantos jogadores vão para o banco em cada jogo; os demais ficam fora da partida. */
export const MAX_RESERVAS = 11;

/**
 * Completa o banco com os melhores aptos que não são titulares: primeiro um goleiro
 * e um de cada setor (defesa, meio, ataque), depois os mais fortes. `fixos` já estão no banco.
 */
export function montarBanco(elenco: readonly Jogador[], titulares: readonly string[], fixos: readonly string[] = []): string[] {
  const usados = new Set([...titulares, ...fixos]);
  const banco = [...fixos];
  const livres = elenco
    .filter((j) => disponivel(j) && !usados.has(j.id))
    .sort((a, b) => b.forca * fatorEscolha(b.energia ?? 100) - a.forca * fatorEscolha(a.energia ?? 100));
  const tem = (setor: Setor) => banco.some((id) => elenco.find((j) => j.id === id && SETOR_DA_POSICAO[j.posicao] === setor));
  for (const setor of ['GOL', 'DEF', 'MEI', 'ATA'] as Setor[]) {
    if (banco.length >= MAX_RESERVAS || tem(setor)) continue;
    const j = livres.find((x) => SETOR_DA_POSICAO[x.posicao] === setor && !banco.includes(x.id));
    if (j) banco.push(j.id);
  }
  for (const j of livres) {
    if (banco.length >= MAX_RESERVAS) break;
    if (!banco.includes(j.id)) banco.push(j.id);
  }
  return banco;
}

/** Escalação válida = 11 jogadores distintos, do elenco e disponíveis. */
export function escalacaoValida(esc: Escalacao, elenco: readonly Jogador[]): boolean {
  const porId = new Map(elenco.map((j) => [j.id, j]));
  return (
    esc.titulares.length === 11 &&
    new Set(esc.titulares).size === 11 &&
    esc.titulares.every((id) => {
      const j = porId.get(id);
      return j !== undefined && disponivel(j);
    })
  );
}

export interface ForcaTime {
  ataque: number;
  defesa: number;
  geral: number;
  setores: Record<Setor, number>;
}

/** Força efetiva de um time em campo, por setor, a partir da escalação. */
/**
 * Força do time em campo. A energia de cada um (a do jogo ao vivo, se informada,
 * ou a de antes da partida) reduz o rendimento de quem está cansado.
 */
export function forcaDoTime(esc: Escalacao, jogadores: Record<string, Jogador>, energias?: Record<string, number>): ForcaTime {
  const posicoes = FORMACOES[esc.formacao];
  const soma: Record<Setor, number> = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
  const qtd: Record<Setor, number> = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };

  esc.titulares.forEach((id, i) => {
    const j = jogadores[id];
    const pos = posicoes[i];
    if (!j || !pos) return;
    const setor = SETOR_DA_POSICAO[pos];
    soma[setor] +=
      (rendimento(j, pos) + bonusCaracteristicas(j, pos) + bonusEstrela(j) * fatorPosicao(j, pos)) *
      fatorEnergia(energias?.[id] ?? j.energia ?? 100);
    qtd[setor]++;
  });

  const media = (s: Setor) => (qtd[s] ? soma[s] / qtd[s] : 20);
  const setores: Record<Setor, number> = { GOL: media('GOL'), DEF: media('DEF'), MEI: media('MEI'), ATA: media('ATA') };
  // Time com menos de 11 (expulsão, lesão sem substituto) perde força proporcionalmente.
  const completo = Math.min(1, esc.titulares.filter((id) => jogadores[id]).length / 11);

  const modAtaque = 1 + 0.04 * (qtd.ATA - 2) + 0.015 * (qtd.MEI - 4);
  const modDefesa = 1 + 0.04 * (qtd.DEF - 4) + 0.015 * (qtd.MEI - 4);

  const estilo = ESTILOS[esc.estilo ?? 'equilibrado'];
  const ataque = (0.6 * setores.ATA + 0.4 * setores.MEI) * modAtaque * completo * estilo.ataque;
  const defesa = (0.45 * setores.DEF + 0.25 * setores.MEI + 0.3 * setores.GOL) * modDefesa * completo * estilo.defesa;
  return { ataque, defesa, geral: (ataque + defesa) / 2, setores };
}

/**
 * Corrige uma escalação do usuário que ficou inválida (lesão, suspensão, venda):
 * mantém quem pode jogar no mesmo lugar e preenche só as vagas abertas.
 */
export function completarEscalacao(esc: Escalacao, elenco: readonly Jogador[]): Escalacao {
  const porId = new Map(elenco.map((j) => [j.id, j]));
  const posicoes = FORMACOES[esc.formacao];
  const titulares: (string | undefined)[] = posicoes.map((_, i) => {
    const j = porId.get(esc.titulares[i] ?? '');
    return j && disponivel(j) ? j.id : undefined;
  });
  // Repetidos ficam só na primeira vaga.
  titulares.forEach((id, i) => {
    if (id && titulares.indexOf(id) !== i) titulares[i] = undefined;
  });
  const usados = new Set(titulares.filter(Boolean));
  posicoes.forEach((pos, i) => {
    if (titulares[i]) return;
    let melhor: Jogador | undefined;
    for (const j of elenco) {
      if (usados.has(j.id) || !disponivel(j)) continue;
      if (!melhor || rendimento(j, pos) > rendimento(melhor, pos)) melhor = j;
    }
    if (melhor) {
      titulares[i] = melhor.id;
      usados.add(melhor.id);
    }
  });
  const ids = titulares.filter((id): id is string => !!id);
  // Banco: mantém quem o técnico escolheu e ainda pode jogar; as vagas abertas são preenchidas.
  const fixos = [...new Set(esc.reservas ?? [])]
    .filter((id) => {
      const j = porId.get(id);
      return j && disponivel(j) && !ids.includes(id);
    })
    .slice(0, MAX_RESERVAS);
  return { ...esc, titulares: ids, reservas: montarBanco(elenco, ids, fixos) };
}

/**
 * Distribui jogadores nas vagas de uma formação sem trazer ninguém de fora
 * (usado ao mudar o esquema durante o jogo). Vagas sem jogador ficam com ''.
 */
export function encaixar(jogadores: readonly Jogador[], formacao: Formacao): string[] {
  const vagas = FORMACOES[formacao]
    .map((pos, slot) => ({ pos, slot }))
    .sort((a, b) => PRIORIDADE.indexOf(a.pos) - PRIORIDADE.indexOf(b.pos));
  const titulares: string[] = new Array(11).fill('');
  const usados = new Set<string>();
  // Com menos de 11, a vaga que sobra é a de menor prioridade (meio/ataque), nunca o gol.
  for (const { pos, slot } of vagas) {
    let melhor: Jogador | undefined;
    for (const j of jogadores) {
      if (usados.has(j.id)) continue;
      if (!melhor || rendimento(j, pos) > rendimento(melhor, pos)) melhor = j;
    }
    if (melhor) {
      usados.add(melhor.id);
      titulares[slot] = melhor.id;
    }
  }
  return titulares;
}
