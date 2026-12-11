import { bonusCaracteristicas, bonusEstrela } from './caracteristicas';
import { fatorEnergia, fatorEscolha } from './energia';
import {
  SETOR_DA_POSICAO,
  type Escalacao,
  type Estilo,
  type FocoAtaque,
  type Formacao,
  type Gramado,
  type Jogador,
  type Marcacao,
  type Posicao,
  type Setor,
} from './tipos';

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
  return j.lesao === 0 && j.suspensao === 0 && !(j.ausencia && j.ausencia > 0);
}

/**
 * Marcação: defesa (multiplica a defesa), desarme, cartões, vermelho direto, pênaltis cometidos e cansaço.
 * Mais pesada protege mais, mas o time leva mais cartão e cansa mais.
 */
export const MARCACOES: Record<
  Marcacao,
  { nome: string; defesa: number; desarme: number; cartao: number; vermelho: number; penalti: number; cansaco: number }
> = {
  leve: { nome: 'Leve', defesa: 0.97, desarme: 0.85, cartao: 0.7, vermelho: 0.6, penalti: 0.85, cansaco: 0.95 },
  normal: { nome: 'Normal', defesa: 1, desarme: 1, cartao: 1, vermelho: 1, penalti: 1, cansaco: 1 },
  pesada: { nome: 'Pesada', defesa: 1.035, desarme: 1.2, cartao: 1.3, vermelho: 1.5, penalti: 1.15, cansaco: 1.06 },
  'muito-pesada': { nome: 'Muito pesada', defesa: 1.06, desarme: 1.4, cartao: 1.6, vermelho: 2.5, penalti: 1.35, cansaco: 1.12 },
};

export const FOCOS: Record<FocoAtaque, { nome: string; dica: string }> = {
  meio: {
    nome: 'Pelo meio',
    dica: 'Tabelas e passes pelo centro: rende com meias de passe, armação, drible e finalização; sofre contra muitos zagueiros e volantes e em gramado ruim.',
  },
  equilibrado: { nome: 'Equilibrado', dica: 'Ataca por onde houver espaço.' },
  laterais: {
    nome: 'Pelas laterais',
    dica: 'Jogo aberto e cruzamentos: rende com laterais, pontas e bons cruzadores e com cabeceadores na área; melhor ainda em gramado ruim.',
  },
};

export const GRAMADOS: Record<Gramado, { nome: string; dica: string }> = {
  bom: { nome: 'Bom', dica: 'A bola rola bem: favorece o toque de bola pelo meio.' },
  medio: { nome: 'Médio', dica: 'Alguns buracos: a bola corre um pouco menos.' },
  ruim: {
    nome: 'Ruim',
    dica: 'Gramado pesado e irregular: passe curto e drible sofrem; cruzamento e bola aérea ganham força, e as divididas rendem mais cartões.',
  },
};

/** Vagas do posicionamento livre: posição e lugar no campinho (x da esquerda, y do ataque ao gol, em %). */
export const VAGAS_LIVRES: Record<string, { pos: Posicao; x: number; y: number }> = {
  ATE: { pos: 'ATA', x: 31, y: 13 },
  ATC: { pos: 'ATA', x: 50, y: 13 },
  ATD: { pos: 'ATA', x: 69, y: 13 },
  PTE: { pos: 'PE', x: 12, y: 24 },
  SAE: { pos: 'MEI', x: 31, y: 30 },
  SAC: { pos: 'MEI', x: 50, y: 30 },
  SAD: { pos: 'MEI', x: 69, y: 30 },
  PTD: { pos: 'PD', x: 88, y: 24 },
  MOE: { pos: 'MC', x: 31, y: 45 },
  MOC: { pos: 'MC', x: 50, y: 45 },
  MOD: { pos: 'MC', x: 69, y: 45 },
  LAE: { pos: 'LE', x: 12, y: 59 },
  VOE: { pos: 'VOL', x: 31, y: 60 },
  VOC: { pos: 'VOL', x: 50, y: 60 },
  VOD: { pos: 'VOL', x: 69, y: 60 },
  LAD: { pos: 'LD', x: 88, y: 59 },
  LE: { pos: 'LE', x: 12, y: 72 },
  ZAE: { pos: 'ZAG', x: 31, y: 75 },
  ZAC: { pos: 'ZAG', x: 50, y: 75 },
  ZAD: { pos: 'ZAG', x: 69, y: 75 },
  LD: { pos: 'LD', x: 88, y: 72 },
  ZGE: { pos: 'ZAG', x: 31, y: 83 },
  ZGC: { pos: 'ZAG', x: 50, y: 83 },
  ZGD: { pos: 'ZAG', x: 69, y: 83 },
  G: { pos: 'GOL', x: 50, y: 92 },
};

/** As vagas livres formam um time válido? (11, sem repetir, goleiro no gol e só ele) */
export function vagasValidas(vagas: readonly string[] | undefined): boolean {
  if (!vagas) return true;
  if (vagas.length !== 11 || new Set(vagas).size !== 11) return false;
  if (!vagas.every((v) => VAGAS_LIVRES[v])) return false;
  return vagas[0] === 'G' && vagas.slice(1).every((v) => v !== 'G');
}

/** Posição de cada vaga: a escolhida pelo técnico ou a do esquema. */
export function posicoesDa(esc: Pick<Escalacao, 'formacao' | 'posicoes' | 'vagas'>): readonly Posicao[] {
  if (esc.vagas && vagasValidas(esc.vagas)) return esc.vagas.map((v) => VAGAS_LIVRES[v]!.pos);
  const base = FORMACOES[esc.formacao];
  const p = esc.posicoes;
  if (!p || p.length !== base.length) return base;
  return p;
}

/** Para onde cada posição do esquema pode ser movida (o goleiro fica no gol). */
export const POSICOES_ALTERNATIVAS: Record<Posicao, Posicao[]> = {
  GOL: ['GOL'],
  LD: ['LD', 'ZAG', 'VOL', 'PD'],
  LE: ['LE', 'ZAG', 'VOL', 'PE'],
  ZAG: ['ZAG', 'LD', 'LE', 'VOL'],
  VOL: ['VOL', 'ZAG', 'MC', 'LD', 'LE'],
  MC: ['MC', 'VOL', 'MEI', 'PE', 'PD'],
  MEI: ['MEI', 'MC', 'PE', 'PD', 'ATA'],
  PE: ['PE', 'MEI', 'ATA', 'LE'],
  PD: ['PD', 'MEI', 'ATA', 'LD'],
  ATA: ['ATA', 'MEI', 'PE', 'PD'],
};

/** A posição de cada vaga é válida? (só move para as alternativas da posição do esquema) */
export function posicoesValidas(esc: Escalacao): boolean {
  if (esc.vagas) return vagasValidas(esc.vagas);
  if (!esc.posicoes) return true;
  const base = FORMACOES[esc.formacao];
  return esc.posicoes.length === base.length && esc.posicoes.every((p, i) => POSICOES_ALTERNATIVAS[base[i]!].includes(p));
}

/** Quanto da força do jogador é aproveitada ao atuar numa posição. */
export function fatorPosicao(j: Jogador, posicao: Posicao): number {
  if (j.posicao === posicao) return 1;
  if (j.posicoesSecundarias.includes(posicao)) return 0.97;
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
  const esc: Escalacao = { formacao, titulares: ids, reservas: montarBanco(elenco, ids) };
  return { ...esc, ...funcoesAutomaticas(esc, elenco, false) };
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
  const posicoes = posicoesDa(esc);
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
  const lider = liderancaDoCapitao(esc, jogadores);
  const ataque = (0.6 * setores.ATA + 0.4 * setores.MEI) * modAtaque * completo * estilo.ataque * lider;
  // O goleiro pesa 20% da defesa (era 30%: um goleirão segurava times fracos demais).
  const defesa =
    (0.5 * setores.DEF + 0.3 * setores.MEI + 0.2 * setores.GOL) *
    modDefesa *
    completo *
    estilo.defesa *
    lider *
    MARCACOES[esc.marcacao ?? 'normal'].defesa;
  return { ataque, defesa, geral: (ataque + defesa) / 2, setores };
}

/**
 * Corrige uma escalação do usuário que ficou inválida (lesão, suspensão, venda):
 * mantém quem pode jogar no mesmo lugar e preenche só as vagas abertas.
 */
export function completarEscalacao(esc: Escalacao, elenco: readonly Jogador[]): Escalacao {
  const porId = new Map(elenco.map((j) => [j.id, j]));
  const posicoes = posicoesDa(esc);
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
  const completa = { ...esc, titulares: ids, reservas: montarBanco(elenco, ids, fixos) };
  return { ...completa, ...funcoesAutomaticas(completa, elenco, true) };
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

// ------------------------------------------------------------------ capitão e bola parada

/** Capitão em campo: liderança dá um pequeno empurrão ao time (até +2%). */
export function liderancaDoCapitao(esc: Escalacao, jogadores: Record<string, Jogador>): number {
  const c = esc.capitao && esc.titulares.includes(esc.capitao) ? jogadores[esc.capitao] : undefined;
  if (!c) return 1;
  return 1 + 0.008 + Math.max(0, Math.min(1, (c.forca - 60) / 25)) * 0.012;
}

/** Nota de um jogador para cada função: liderança, falta, escanteio e pênalti. */
export function notaFuncao(j: Jogador, funcao: 'capitao' | 'falta' | 'escanteio' | 'penalti'): number {
  const tem = (c: string) => (j.caracteristicas ?? []).includes(c as never);
  switch (funcao) {
    case 'capitao':
      return j.forca + (j.posicao === 'GOL' || j.posicao === 'ZAG' || j.posicao === 'VOL' ? 3 : 0) + j.potencial * 0.02;
    case 'falta':
      return (
        j.forca +
        (tem('finalizacao') ? 8 : 0) +
        (tem('passe') ? 4 : 0) +
        (tem('armacao') ? 3 : 0) -
        (j.posicao === 'GOL' ? 60 : 0)
      );
    case 'escanteio':
      return (
        j.forca +
        (tem('cruzamento') ? 10 : 0) +
        (tem('passe') ? 4 : 0) +
        (tem('armacao') ? 3 : 0) -
        (j.posicao === 'GOL' ? 60 : 0) -
        (j.posicao === 'ZAG' ? 15 : 0)
      );
    case 'penalti':
      return j.forca + (tem('finalizacao') ? 10 : 0) + (j.posicao === 'ATA' ? 3 : 0) - (j.posicao === 'GOL' ? 60 : 0);
  }
}

const CAMPO_FUNCAO = {
  capitao: 'capitao',
  falta: 'cobradorFalta',
  escanteio: 'cobradorEscanteio',
  penalti: 'cobradorPenalti',
} as const;

/**
 * Capitão e cobradores: mantém os escolhidos que estão entre os titulares e
 * escolhe os melhores para o que faltar. Com `manter`, só completa.
 */
export function funcoesAutomaticas(
  esc: Escalacao,
  elenco: readonly Jogador[],
  manter = true,
): Pick<Escalacao, 'capitao' | 'cobradorFalta' | 'cobradorEscanteio' | 'cobradorPenalti'> {
  const titulares = elenco.filter((j) => esc.titulares.includes(j.id));
  const r: Pick<Escalacao, 'capitao' | 'cobradorFalta' | 'cobradorEscanteio' | 'cobradorPenalti'> = {};
  for (const f of Object.keys(CAMPO_FUNCAO) as (keyof typeof CAMPO_FUNCAO)[]) {
    const campo = CAMPO_FUNCAO[f];
    const atual = esc[campo];
    if (manter && atual && esc.titulares.includes(atual)) {
      r[campo] = atual;
      continue;
    }
    const melhor = titulares.reduce<Jogador | undefined>(
      (a, b) => (!a || notaFuncao(b, f) > notaFuncao(a, f) ? b : a),
      undefined,
    );
    if (melhor) r[campo] = melhor.id;
  }
  return r;
}

/** Quem exerce a função agora, entre os que estão em campo (o escolhido ou o melhor substituto). */
export function quemExerce(
  esc: Escalacao,
  jogadores: Record<string, Jogador>,
  funcao: keyof typeof CAMPO_FUNCAO,
  emCampo: readonly string[] = esc.titulares,
): Jogador | undefined {
  const escolhido = esc[CAMPO_FUNCAO[funcao]];
  if (escolhido && emCampo.includes(escolhido) && jogadores[escolhido]) return jogadores[escolhido];
  return emCampo
    .map((id) => jogadores[id])
    .filter((j): j is Jogador => !!j)
    .reduce<Jogador | undefined>((a, b) => (!a || notaFuncao(b, funcao) > notaFuncao(a, funcao) ? b : a), undefined);
}
