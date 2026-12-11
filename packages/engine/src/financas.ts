import { calcularClassificacao } from './classificacao';
import { ocupacaoEsperada, precoDoIngresso } from './clube';
import { ehUsuario } from './confianca';
import type { Clube, EstadoJogo, Partida } from './tipos';

/**
 * Dinheiro do clube: toda entrada e saída passa por `movimentar`, que mexe no
 * caixa e, para os clubes dos técnicos humanos, guarda o lançamento no extrato.
 *
 * Receitas: bilheteria (público × ingresso), cota de TV (por rodada do
 * campeonato), patrocínios (os da IA são automáticos; os dos humanos vêm de
 * contratos com metas, ver patrocinio.ts), premiações e vendas.
 * Despesas: salários, manutenção do estádio, obras e contratações.
 */

export type TipoLancamento =
  | 'bilheteria'
  | 'tv'
  | 'patrocinio'
  | 'premiacao'
  | 'vendas'
  | 'emprestimos'
  | 'multas'
  | 'salarios'
  | 'manutencao'
  | 'obras'
  | 'contratacoes';

export const NOME_LANCAMENTO: Record<TipoLancamento, string> = {
  bilheteria: 'Bilheteria',
  tv: 'Cota de TV',
  patrocinio: 'Patrocínios',
  premiacao: 'Premiações',
  vendas: 'Venda de jogadores',
  emprestimos: 'Empréstimos',
  multas: 'Multas',
  salarios: 'Salários',
  manutencao: 'Manutenção do estádio',
  obras: 'Obras no estádio',
  contratacoes: 'Contratações e luvas',
};

export interface Lancamento {
  ano: number;
  rodada: number;
  clubeId: string;
  tipo: TipoLancamento;
  valor: number;
  descricao?: string;
}

const LIMITE_LANCAMENTOS = 4000;

/** Entra (valor positivo) ou sai (negativo) dinheiro do caixa do clube. */
export function movimentar(estado: EstadoJogo, clubeId: string, tipo: TipoLancamento, valor: number, descricao?: string) {
  const clube = estado.clubes[clubeId];
  if (!clube || !valor) return;
  const v = Math.round(valor);
  clube.caixa += v;
  if (!ehUsuario(estado, clubeId)) return;
  estado.lancamentos ??= [];
  estado.lancamentos.push({
    ano: estado.ano,
    rodada: estado.rodadaAtual,
    clubeId,
    tipo,
    valor: v,
    ...(descricao ? { descricao } : {}),
  });
  if (estado.lancamentos.length > LIMITE_LANCAMENTOS) {
    // Guarda só a temporada atual e a anterior.
    estado.lancamentos = estado.lancamentos.filter((l) => l.ano >= estado.ano - 1);
  }
}

/** Nível da divisão do clube (1 = Série A). Fora dos campeonatos conta como o último nível. */
export function nivelDo(estado: EstadoJogo, clubeId: string): number {
  const camp = estado.campeonatos.find((c) => c.clubeIds.includes(clubeId));
  return camp?.nivel ?? Math.max(...estado.campeonatos.map((c) => c.nivel));
}

/** Quanto cada divisão recebe, em relação à Série A. */
const FATOR_TV: Record<number, number> = { 1: 1, 2: 0.3, 3: 0.1 };
const FATOR_PATROCINIO: Record<number, number> = { 1: 1, 2: 0.5, 3: 0.2 };
const fator = (tabela: Record<number, number>, nivel: number) => tabela[nivel] ?? tabela[3]!;

/** Parte da receita que vai para a folha num clube equilibrado. */
const FOLHA_SOBRE_RECEITA = 0.85;

/**
 * Orçamento do clube no começo do jogo: a receita é a que sustenta a folha atual
 * (como na vida real, cada clube monta o elenco que consegue pagar). O que não
 * vem da bilheteria se divide entre TV e patrocínio, guardados como valores de
 * Série A para mudar quando o clube sobe ou cai.
 */
export function definirOrcamento(estado: EstadoJogo, clubeId: string) {
  const c = estado.clubes[clubeId];
  if (!c || (c.cotaTvBase !== undefined && c.patrocinioBase !== undefined)) return;
  const nivel = nivelDo(estado, clubeId);
  const folha = Object.values(estado.jogadores).reduce((s, j) => (j.clubeId === clubeId ? s + j.salario : s), 0) * 12;
  const emCasa =
    estado.partidas.filter((p) => p.mandanteId === clubeId && p.campeonatoId !== estado.copa?.id && !p.fase).length || 19;
  const bilheteria = c.capacidade * ocupacaoEsperada(c) * precoDoIngresso(c) * emCasa;
  const receita = folha / FOLHA_SOBRE_RECEITA + custoPorJogo(c) * emCasa;
  const minimo =
    (nivel <= 1 ? 25_000_000 : nivel === 2 ? 6_000_000 : 1_500_000) + c.reputacao * c.reputacao * 1_000 * fator(FATOR_TV, nivel);
  const resto = Math.max(minimo, receita - bilheteria);
  c.cotaTvBase = Math.round((resto * 0.6) / fator(FATOR_TV, nivel));
  c.patrocinioBase = Math.round((resto * 0.4) / fator(FATOR_PATROCINIO, nivel));
}

/** Cota de TV da temporada na divisão atual. */
export function cotaTv(estado: EstadoJogo, clubeId: string): number {
  definirOrcamento(estado, clubeId);
  return (estado.clubes[clubeId]?.cotaTvBase ?? 0) * fator(FATOR_TV, nivelDo(estado, clubeId));
}

/** Patrocínio anual (soma dos três espaços) na divisão atual. */
export function patrocinioDoClube(estado: EstadoJogo, clubeId: string): number {
  definirOrcamento(estado, clubeId);
  return (estado.clubes[clubeId]?.patrocinioBase ?? 0) * fator(FATOR_PATROCINIO, nivelDo(estado, clubeId));
}

/** Custo de abrir o estádio num jogo em casa (segurança, limpeza, gramado, energia). */
export const custoPorJogo = (clube: Pick<Clube, 'capacidade'>) => Math.round(clube.capacidade * 5);

/** Premiação pela posição final no campeonato. */
export function premioPorPosicao(nivel: number, posicao: number, total: number): number {
  const [primeiro, ultimo] = nivel <= 1 ? [20_000_000, 1_000_000] : nivel === 2 ? [4_000_000, 300_000] : [1_000_000, 100_000];
  if (total <= 1) return primeiro;
  const t = (posicao - 1) / (total - 1);
  // Cai mais rápido no topo: ser campeão vale muito mais que ser vice.
  return Math.round(ultimo + (primeiro - ultimo) * Math.pow(1 - t, 2.2));
}

/** Rodadas do campeonato do clube (para dividir as receitas anuais). */
function rodadasDoCampeonato(estado: EstadoJogo, campeonatoId: string): number {
  return estado.partidas.reduce((m, p) => (p.campeonatoId === campeonatoId ? Math.max(m, p.rodadaCamp ?? p.rodada) : m), 0) || 1;
}

/**
 * Receitas e despesas de uma data jogada: bilheteria e manutenção nos jogos em
 * casa; cota de TV (e patrocínio automático da IA) a cada rodada do campeonato.
 */
export function financasDaData(estado: EstadoJogo, jogos: Partida[]) {
  for (const p of jogos) {
    const mandante = estado.clubes[p.mandanteId];
    if (!mandante) continue;
    const contra = estado.clubes[p.visitanteId]?.nome ?? '';
    if (p.publico) movimentar(estado, p.mandanteId, 'bilheteria', p.publico * precoDoIngresso(mandante), `x ${contra}`);
    movimentar(estado, p.mandanteId, 'manutencao', -custoPorJogo(mandante), `x ${contra}`);
    if (p.campeonatoId === estado.copa?.id || p.fase) continue;
    const rodadas = rodadasDoCampeonato(estado, p.campeonatoId);
    for (const id of [p.mandanteId, p.visitanteId]) {
      if (!estado.clubes[id]) continue;
      movimentar(estado, id, 'tv', cotaTv(estado, id) / rodadas);
      // A folha do ano (12 meses) é paga ao longo das rodadas do campeonato.
      const folha = Object.values(estado.jogadores).reduce((s, j) => (j.clubeId === id ? s + j.salario : s), 0);
      movimentar(estado, id, 'salarios', (-folha * 12) / rodadas);
      // Os clubes da IA têm patrocínio fixo; os dos técnicos dependem dos contratos que assinarem.
      if (!ehUsuario(estado, id)) movimentar(estado, id, 'patrocinio', patrocinioDoClube(estado, id) / rodadas);
    }
  }
}

/** Premiação do campeonato no fim da temporada. */
export function premiacaoDosCampeonatos(estado: EstadoJogo) {
  for (const camp of estado.campeonatos) {
    const tabela = calcularClassificacao(
      camp.clubeIds,
      estado.partidas.filter((p) => p.campeonatoId === camp.id),
    );
    tabela.forEach((l, i) =>
      movimentar(
        estado,
        l.clubeId,
        'premiacao',
        premioPorPosicao(camp.nivel, i + 1, tabela.length),
        `${i + 1}º lugar na ${camp.nome}`,
      ),
    );
  }
}

// ------------------------------------------------------------------ público

/** Pontos nos últimos jogos (0 a 1) antes desta data: time embalado leva mais gente. */
function momento(estado: EstadoJogo, clubeId: string, antesDe: number): number | null {
  const jogos = estado.partidas
    .filter((p) => p.rodada < antesDe && p.golsMandante !== null && (p.mandanteId === clubeId || p.visitanteId === clubeId))
    .sort((a, b) => b.rodada - a.rodada)
    .slice(0, 5);
  if (jogos.length < 2) return null;
  const pts = jogos.reduce((s, p) => {
    const meus = p.mandanteId === clubeId ? p.golsMandante! : p.golsVisitante!;
    const deles = p.mandanteId === clubeId ? p.golsVisitante! : p.golsMandante!;
    return s + (meus > deles ? 3 : meus === deles ? 1 : 0);
  }, 0);
  return pts / (3 * jogos.length);
}

export interface FatoresPublico {
  base: number;
  momento: number;
  tabela: number;
  adversario: number;
  decisao: number;
}

/**
 * Ocupação esperada para um jogo (0 a 1), sem o acaso: parte da torcida do clube
 * e do preço do ingresso e muda com a fase do time, a posição na tabela, o
 * tamanho do adversário (clássico enche) e o peso do jogo.
 */
export function fatoresDoPublico(
  estado: EstadoJogo,
  p: Pick<Partida, 'mandanteId' | 'visitanteId' | 'campeonatoId' | 'rodada'>,
): FatoresPublico {
  const casa = estado.clubes[p.mandanteId]!;
  const fora = estado.clubes[p.visitanteId];
  const base = ocupacaoEsperada(casa);
  const m = momento(estado, casa.id, p.rodada);
  const fatorMomento = m === null ? 1 : 0.8 + 0.4 * m;

  let fatorTabela = 1;
  const camp = estado.campeonatos.find((c) => c.id === p.campeonatoId);
  if (camp) {
    const jogos = estado.partidas.filter((x) => x.campeonatoId === camp.id);
    const disputadas = jogos.filter((x) => x.golsMandante !== null).length;
    if (disputadas >= camp.clubeIds.length * 2) {
      const tabela = calcularClassificacao(camp.clubeIds, jogos);
      const pos = tabela.findIndex((l) => l.clubeId === casa.id) + 1;
      const n = tabela.length;
      fatorTabela = 1.08 - 0.16 * ((pos - 1) / Math.max(1, n - 1));
      // Reta final: briga por título, acesso ou contra a queda leva a torcida ao estádio.
      const reta = disputadas / jogos.length > 0.7;
      const emBriga = pos <= Math.max(4, camp.acessos + 1) || pos > n - Math.max(4, camp.rebaixamentos + 1);
      if (reta && emBriga) fatorTabela += 0.1;
    }
  }

  const classico = !!casa.rivais?.includes(p.visitanteId);
  const fatorAdversario = classico ? 1.3 : fora ? 1 + Math.max(0, Math.min(0.15, (fora.reputacao - casa.reputacao) / 150)) : 1;

  let fatorDecisao = 1;
  const copa = estado.copa;
  if (copa && p.campeonatoId === copa.id) {
    const fase = copa.fases.findIndex((f) => f.datas.includes(p.rodada));
    fatorDecisao = 1.05 + 0.06 * Math.max(0, fase);
  }
  // Playoff, grupos e final do acesso: decisão enche o estádio.
  if (p.campeonatoId.endsWith(':final')) fatorDecisao = 1.3;
  return { base, momento: fatorMomento, tabela: fatorTabela, adversario: fatorAdversario, decisao: fatorDecisao };
}

export function ocupacaoDoJogo(
  estado: EstadoJogo,
  p: Pick<Partida, 'mandanteId' | 'visitanteId' | 'campeonatoId' | 'rodada'>,
): number {
  const f = fatoresDoPublico(estado, p);
  return Math.min(1, f.base * f.momento * f.tabela * f.adversario * f.decisao);
}

// ------------------------------------------------------------------ resumo

export interface ResumoFinanceiro {
  receitas: Partial<Record<TipoLancamento, number>>;
  despesas: Partial<Record<TipoLancamento, number>>;
  totalReceitas: number;
  totalDespesas: number;
  /** Caixa ao fim de cada data com movimento (para o gráfico). */
  evolucao: { rodada: number; caixa: number }[];
}

/** Extrato da temporada do clube agrupado por tipo, e como o caixa evoluiu. */
export function resumoFinanceiro(estado: EstadoJogo, clubeId: string, ano = estado.ano): ResumoFinanceiro {
  const todos = (estado.lancamentos ?? []).filter((l) => l.clubeId === clubeId);
  const doAno = todos.filter((l) => l.ano === ano);
  const receitas: ResumoFinanceiro['receitas'] = {};
  const despesas: ResumoFinanceiro['despesas'] = {};
  for (const l of doAno) {
    const alvo = l.valor >= 0 ? receitas : despesas;
    alvo[l.tipo] = (alvo[l.tipo] ?? 0) + Math.abs(l.valor);
  }
  // O caixa de cada momento sai do caixa atual desfazendo os lançamentos posteriores.
  const posteriores = todos.filter((l) => l.ano > ano).reduce((s, l) => s + l.valor, 0);
  let caixa = (estado.clubes[clubeId]?.caixa ?? 0) - posteriores;
  const porRodada = new Map<number, number>();
  for (const l of doAno) porRodada.set(l.rodada, (porRodada.get(l.rodada) ?? 0) + l.valor);
  const rodadas = [...porRodada.keys()].sort((a, b) => b - a);
  const evolucao: ResumoFinanceiro['evolucao'] = [];
  for (const r of rodadas) {
    evolucao.unshift({ rodada: r, caixa });
    caixa -= porRodada.get(r)!;
  }
  evolucao.unshift({ rodada: 0, caixa });
  const soma = (o: ResumoFinanceiro['receitas']) => Object.values(o).reduce((s, v) => s + (v ?? 0), 0);
  return { receitas, despesas, totalReceitas: soma(receitas), totalDespesas: soma(despesas), evolucao };
}
