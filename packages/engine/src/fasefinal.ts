import { calcularClassificacao } from './classificacao';
import { gerarCalendario } from './calendario';
import type { Campeonato, EstadoJogo, FaseFinalJogo, Partida } from './tipos';

/**
 * Fases finais depois dos pontos corridos, como no regulamento atual da CBF:
 *
 * - Série B (playoff): 1º e 2º sobem direto; 3º x 6º e 4º x 5º jogam ida e
 *   volta (o de melhor campanha decide em casa) e os vencedores também sobem.
 *   Empate no agregado: avança quem teve a melhor campanha.
 * - Série C (grupos): os 8 primeiros formam 2 grupos de 4 (1º, 4º, 5º, 8º e
 *   2º, 3º, 6º, 7º), em ida e volta. Os 2 melhores de cada grupo sobem e os
 *   líderes decidem o título em dois jogos.
 *
 * Os jogos da fase final ficam num "campeonato" à parte (`<id>:final`) para
 * não entrar na tabela dos pontos corridos.
 */

export const idFaseFinal = (campeonatoId: string) => `${campeonatoId}:final`;
export const ehFaseFinal = (p: Pick<Partida, 'campeonatoId'>) => p.campeonatoId.endsWith(':final');
/** Campeonato a que pertence um jogo (o da fase final aponta para o dos pontos corridos). */
export const campeonatoBase = (campeonatoId: string) => campeonatoId.replace(/:final$/, '');

/** Tipo de fase final do campeonato (saves antigos: definido pela divisão). */
export function faseFinalDe(c: Campeonato): Campeonato['faseFinal'] {
  if (c.faseFinal) return c.faseFinal;
  if (c.id === 'serie-b') return 'playoff';
  if (c.id === 'serie-c') return 'grupos';
  return undefined;
}

/** Quantos sobem direto pela tabela (sem passar pela fase final). */
export function acessosDiretos(c: Campeonato): number {
  const f = faseFinalDe(c);
  if (f === 'playoff') return Math.max(0, c.acessos - 2);
  if (f === 'grupos') return 0;
  return c.acessos;
}

const tabelaDe = (estado: EstadoJogo, c: Campeonato) =>
  calcularClassificacao(
    c.clubeIds,
    estado.partidas.filter((p) => p.campeonatoId === c.id),
  ).map((l) => l.clubeId);

const jogosFinais = (estado: EstadoJogo, c: Campeonato) => estado.partidas.filter((p) => p.campeonatoId === idFaseFinal(c.id));
const jogado = (p: Partida) => p.golsMandante !== null;

/** Próximas datas livres depois da atual: as das rodadas dos campeonatos e, se faltar, novas datas no fim. */
function proximasDatas(estado: EstadoJogo, qtd: number): number[] {
  const ligas = new Set(estado.campeonatos.map((c) => c.id));
  const datas = [
    ...new Set(estado.partidas.filter((p) => ligas.has(p.campeonatoId) && p.rodada > estado.rodadaAtual).map((p) => p.rodada)),
  ].sort((a, b) => a - b);
  let ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), estado.rodadaAtual);
  while (datas.length < qtd) datas.push(++ultima);
  return datas.slice(0, qtd);
}

function jogo(c: Campeonato, data: number, mandanteId: string, visitanteId: string, fase: FaseFinalJogo): Partida {
  const id = idFaseFinal(c.id);
  return {
    id: `${id}-${fase.tipo}-${fase.chave}-${fase.jogo ?? 0}-${mandanteId}-${visitanteId}`,
    campeonatoId: id,
    rodada: data,
    mandanteId,
    visitanteId,
    golsMandante: null,
    golsVisitante: null,
    publico: null,
    eventos: [],
    fase,
  };
}

/** Confronto de ida e volta: quem passa (empate no agregado = melhor campanha, `a`). */
function vencedorConfronto(jogos: Partida[], a: string, b: string): string | null {
  if (jogos.length < 2 || !jogos.every(jogado)) return null;
  let ga = 0;
  let gb = 0;
  for (const p of jogos) {
    ga += p.mandanteId === a ? p.golsMandante! : p.golsVisitante!;
    gb += p.mandanteId === b ? p.golsMandante! : p.golsVisitante!;
  }
  return gb > ga ? b : a;
}

/** Os grupos da Série C (ordem = posição na tabela). */
function gruposDe(tabela: string[]): [string[], string[]] {
  const t = tabela.slice(0, 8);
  return [[t[0]!, t[3]!, t[4]!, t[7]!].filter(Boolean), [t[1]!, t[2]!, t[5]!, t[6]!].filter(Boolean)];
}

/** Classificação de um grupo da Série C (desempate pela campanha na 1ª fase). */
export function tabelaDoGrupo(estado: EstadoJogo, c: Campeonato, g: number) {
  const tabela = tabelaDe(estado, c);
  const clubes = gruposDe(tabela)[g]!;
  const jogos = jogosFinais(estado, c).filter((p) => p.fase?.tipo === 'grupo' && p.fase.chave === g);
  const linhas = calcularClassificacao(clubes, jogos);
  // Empate em tudo: melhor campanha na 1ª fase.
  return linhas.sort(
    (x, y) =>
      y.pontos - x.pontos ||
      y.vitorias - x.vitorias ||
      y.saldo - x.saldo ||
      y.golsPro - x.golsPro ||
      tabela.indexOf(x.clubeId) - tabela.indexOf(y.clubeId),
  );
}

/**
 * Depois de cada data: quando os pontos corridos (ou os grupos) terminam,
 * marca os jogos seguintes da fase final. Devolve os campeonatos que avançaram.
 */
export function avancarFaseFinal(estado: EstadoJogo): string[] {
  const avancou: string[] = [];
  for (const c of estado.campeonatos) {
    const tipo = faseFinalDe(c);
    if (!tipo) continue;
    const liga = estado.partidas.filter((p) => p.campeonatoId === c.id);
    if (!liga.length || !liga.every(jogado)) continue;
    const finais = jogosFinais(estado, c);
    const tabela = tabelaDe(estado, c);
    if (tipo === 'playoff') {
      if (finais.length || tabela.length < 6) continue;
      const [d1, d2] = proximasDatas(estado, 2);
      // 3º x 6º e 4º x 5º: ida na casa do pior colocado.
      [
        [tabela[2]!, tabela[5]!],
        [tabela[3]!, tabela[4]!],
      ].forEach(([melhor, pior], k) => {
        estado.partidas.push(jogo(c, d1!, pior!, melhor!, { tipo: 'playoff', chave: k, jogo: 1 }));
        estado.partidas.push(jogo(c, d2!, melhor!, pior!, { tipo: 'playoff', chave: k, jogo: 2 }));
      });
      avancou.push(c.id);
    } else {
      if (tabela.length < 8) continue;
      if (!finais.length) {
        const datas = proximasDatas(estado, 6);
        gruposDe(tabela).forEach((clubes, g) => {
          for (const p of gerarCalendario(idFaseFinal(c.id), clubes, true)) {
            estado.partidas.push(jogo(c, datas[p.rodada - 1]!, p.mandanteId, p.visitanteId, { tipo: 'grupo', chave: g }));
          }
        });
        avancou.push(c.id);
      } else if (finais.every(jogado) && !finais.some((p) => p.fase?.tipo === 'final')) {
        const lideres = [tabelaDoGrupo(estado, c, 0)[0]!, tabelaDoGrupo(estado, c, 1)[0]!];
        // Melhor campanha (pontos nos grupos e depois a 1ª fase) decide em casa.
        lideres.sort((x, y) => y.pontos - x.pontos || y.saldo - x.saldo || tabela.indexOf(x.clubeId) - tabela.indexOf(y.clubeId));
        const [melhor, pior] = [lideres[0]!.clubeId, lideres[1]!.clubeId];
        const [d1, d2] = proximasDatas(estado, 2);
        estado.partidas.push(jogo(c, d1!, pior, melhor, { tipo: 'final', chave: 0, jogo: 1 }));
        estado.partidas.push(jogo(c, d2!, melhor, pior, { tipo: 'final', chave: 0, jogo: 2 }));
        avancou.push(c.id);
      }
    }
  }
  return avancou;
}

/** Confrontos do playoff (ou da final): os dois clubes, os jogos e quem passou. */
export function confrontosFinais(estado: EstadoJogo, c: Campeonato, tipo: 'playoff' | 'final') {
  const jogos = jogosFinais(estado, c).filter((p) => p.fase?.tipo === tipo);
  const chaves = [...new Set(jogos.map((p) => p.fase!.chave))].sort();
  return chaves.map((k) => {
    const doConfronto = jogos.filter((p) => p.fase!.chave === k).sort((a, b) => (a.fase!.jogo ?? 0) - (b.fase!.jogo ?? 0));
    const volta = doConfronto.find((p) => p.fase!.jogo === 2) ?? doConfronto[0]!;
    // Quem decide em casa (volta) é o de melhor campanha.
    const a = volta.mandanteId;
    const b = volta.visitanteId;
    return { a, b, jogos: doConfronto, vencedorId: vencedorConfronto(doConfronto, a, b) };
  });
}

/** Quem sobe, na ordem: direto pela tabela e depois pela fase final (null = ainda não definido). */
export function promovidosDe(estado: EstadoJogo, c: Campeonato): string[] {
  const tabela = tabelaDe(estado, c);
  const tipo = faseFinalDe(c);
  if (!tipo || c.acessos <= 0) return tabela.slice(0, c.acessos);
  if (tipo === 'playoff') {
    const diretos = tabela.slice(0, acessosDiretos(c));
    const vencedores = confrontosFinais(estado, c, 'playoff').map((x) => x.vencedorId);
    if (vencedores.length < 2 || vencedores.some((v) => !v)) return tabela.slice(0, c.acessos);
    return [...diretos, ...(vencedores as string[])].slice(0, c.acessos);
  }
  const grupos = jogosFinais(estado, c).filter((p) => p.fase?.tipo === 'grupo');
  if (!grupos.length || !grupos.every(jogado)) return tabela.slice(0, c.acessos);
  const g0 = tabelaDoGrupo(estado, c, 0).map((l) => l.clubeId);
  const g1 = tabelaDoGrupo(estado, c, 1).map((l) => l.clubeId);
  return [g0[0]!, g1[0]!, g0[1]!, g1[1]!].slice(0, c.acessos);
}

/** Campeão: o líder dos pontos corridos ou, na Série C, o vencedor da final. */
export function campeaoDe(estado: EstadoJogo, c: Campeonato): string | undefined {
  if (faseFinalDe(c) === 'grupos') {
    const final = confrontosFinais(estado, c, 'final')[0];
    if (final?.vencedorId) return final.vencedorId;
  }
  return tabelaDe(estado, c)[0];
}

/** Texto curto do jogo da fase final: "Série B · Playoff (ida)". */
export function nomeDaFaseFinal(estado: EstadoJogo, p: Partida): string {
  const c = estado.campeonatos.find((x) => x.id === campeonatoBase(p.campeonatoId));
  const nome = c?.nome.replace('Brasileirão ', '') ?? 'Fase final';
  const f = p.fase;
  if (!f) return nome;
  const perna = f.jogo === 1 ? ' (ida)' : f.jogo === 2 ? ' (volta)' : '';
  if (f.tipo === 'playoff') return `${nome} · Playoff de acesso${perna}`;
  if (f.tipo === 'final') return `${nome} · Final${perna}`;
  return `${nome} · 2ª fase, grupo ${f.chave === 0 ? 'A' : 'B'}`;
}
