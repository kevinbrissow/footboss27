import {
  caracteristicasPadrao,
  COMPOSICAO_ELENCO,
  estatisticasZeradas,
  gerarElenco,
  gerarJogador,
  Rng,
  SECUNDARIAS,
  salarioPara,
  type BancoDeDados,
  type Caracteristica,
  type Campeonato,
  type ClubeBase,
  type Jogador,
  type Posicao,
} from '@footboss/engine';
import { CLUBES } from './clubes';
import { ANO_INICIAL, DIVISOES_2027 } from './divisoes';
import { ASTROS } from './astros';
import { ELENCOS_REAIS } from './elencos-reais';
import { rivaisDe, RIVALIDADES } from './rivais';

export { ANO_INICIAL, CLUBES, DIVISOES_2027, RIVALIDADES, rivaisDe };

/**
 * Monta o banco de dados inicial. Clubes com elenco real cadastrado em
 * `elencos-reais.ts` usam esses jogadores (completados com jovens da base
 * até a composição mínima); os demais têm elenco gerado. Tudo é
 * determinístico pela semente.
 */
export function criarBancoDeDados(seed = ANO_INICIAL): BancoDeDados {
  const rng = new Rng(seed);
  let seq = 1;
  const proximoId = () => `j${seq++}`;
  const porId = new Map(CLUBES.map((c) => [c.id, c]));

  const clubes: ClubeBase[] = [];
  const campeonatos: Campeonato[] = [];
  const jogadores: Jogador[] = [];

  for (const d of DIVISOES_2027) {
    campeonatos.push({ ...d, clubeIds: [...d.clubeIds] });
    for (const id of d.clubeIds) {
      const c = porId.get(id);
      if (!c) throw new Error(`Clube sem cadastro: ${id}`);
      const reais = REAIS_POR_CLUBE.get(id);
      const elenco = reais ? elencoReal(rng, id, reais, proximoId) : gerarElenco(rng, c.id, c.reputacao, ANO_INICIAL, proximoId);
      jogadores.push(...elenco);
      // Caixa inicial: uns meses de folha mais uma reserva conforme o tamanho e a divisão do clube.
      const folhaMensal = elenco.reduce((s, j) => s + j.salario, 0);
      const reserva = c.reputacao ** 2 * (d.nivel === 1 ? 4_000 : d.nivel === 2 ? 1_200 : 400);
      clubes.push({ ...c, caixa: Math.round((folhaMensal * 3 + reserva) / 100_000) * 100_000, rivais: rivaisDe(c.id) });
    }
  }
  return { ano: ANO_INICIAL, clubes, jogadores, campeonatos };
}

type LinhaReal = (typeof ELENCOS_REAIS)[number];
const ANO_BASE_REAIS = 2025;

const REAIS_POR_CLUBE = new Map<string, LinhaReal[]>();
for (const r of ELENCOS_REAIS) {
  const lista = REAIS_POR_CLUBE.get(r[0]);
  if (lista) lista.push(r);
  else REAIS_POR_CLUBE.set(r[0], [r]);
}

/** Números de camisa preferidos por posição (o mais forte pega o primeiro livre). */
const NUMEROS: Record<Posicao, number[]> = {
  GOL: [1, 12, 23, 31],
  LD: [2, 13, 22],
  ZAG: [3, 4, 14, 15, 25, 33],
  LE: [6, 16, 26],
  VOL: [5, 8, 15, 21, 29],
  MC: [8, 18, 20, 28],
  MEI: [10, 20, 30, 18],
  PE: [11, 17, 27],
  PD: [7, 17, 19],
  ATA: [9, 19, 99, 39],
};

function elencoReal(rng: Rng, clubeId: string, linhas: LinhaReal[], proximoId: () => string): Jogador[] {
  const usados = new Set<number>();
  const numero = (pos: Posicao) => {
    let n = NUMEROS[pos].find((x) => !usados.has(x));
    for (let x = 13; n === undefined; x++) if (!usados.has(x)) n = x;
    usados.add(n);
    return n;
  };
  const elenco: Jogador[] = [...linhas]
    .sort((a, b) => b[5] - a[5])
    .map(([, nome, posicao, idade, nacionalidade, forca, potencial, valor, contrato, carac]) => {
      const pos = posicao as Posicao;
      return {
        id: proximoId(),
        nome,
        clubeId,
        posicao: pos,
        posicoesSecundarias: SECUNDARIAS[pos].filter(() => rng.chance(0.5)),
        nascimento: ANO_BASE_REAIS - idade,
        nacionalidade,
        pe: pos === 'LE' || pos === 'PE' ? 'E' : rng.chance(0.2) ? 'E' : 'D',
        forca,
        potencial: Math.max(forca, potencial),
        ...(ASTROS.has(nome) ? { astro: true } : {}),
        numero: numero(pos),
        valor,
        salario: salarioPara(valor),
        contratoAte: Math.max(contrato, ANO_INICIAL + rng.int(0, 2)),
        energia: 100,
        lesao: 0,
        suspensao: 0,
        amarelos: 0,
        caracteristicas: carac?.length
          ? (carac as Caracteristica[])
          : caracteristicasPadrao({ id: `${clubeId}:${nome}`, nome, posicao: pos }),
        estatisticas: { temporada: estatisticasZeradas(), carreira: estatisticasZeradas() },
      };
    });

  // Completa com jovens da base onde faltar gente na posição.
  const media = elenco.reduce((s, j) => s + j.forca, 0) / elenco.length;
  const nomesUsados = new Set(elenco.map((j) => j.nome));
  for (const [pos, qtd] of COMPOSICAO_ELENCO) {
    for (let k = elenco.filter((j) => j.posicao === pos).length; k < qtd; k++) {
      elenco.push(
        gerarJogador(rng, {
          id: proximoId(),
          clubeId,
          posicao: pos,
          idade: rng.int(18, 22),
          forca: media - 9 + rng.normal(0, 3),
          ano: ANO_INICIAL,
          numero: numero(pos),
          nomesUsados,
        }),
      );
    }
  }
  return elenco;
}
