import { gerarElenco, Rng, type BancoDeDados, type Campeonato, type Clube, type Jogador } from '@footboss/engine';
import { SERIE_A, SERIE_B, SERIE_C } from './clubes';

export { SERIE_A, SERIE_B, SERIE_C };

export const ANO_INICIAL = 2026;

const DIVISOES = [
  { id: 'serie-a', nome: 'Brasileirão Série A', nivel: 1, clubes: SERIE_A, acessos: 0, rebaixamentos: 4 },
  { id: 'serie-b', nome: 'Brasileirão Série B', nivel: 2, clubes: SERIE_B, acessos: 4, rebaixamentos: 4 },
  { id: 'serie-c', nome: 'Brasileirão Série C', nivel: 3, clubes: SERIE_C, acessos: 4, rebaixamentos: 0 },
];

/**
 * Monta o banco de dados inicial. Os elencos são gerados de forma
 * determinística pela semente: a mesma semente gera os mesmos jogadores.
 *
 * Próximo passo: substituir a geração por um arquivo JSON de elencos reais,
 * produzido por uma ferramenta de importação offline (ver README).
 */
export function criarBancoDeDados(seed = 2026): BancoDeDados {
  const rng = new Rng(seed);
  let seq = 1;
  const proximoId = () => `j${seq++}`;

  const clubes: Clube[] = [];
  const campeonatos: Campeonato[] = [];
  const jogadores: Jogador[] = [];

  for (const d of DIVISOES) {
    campeonatos.push({
      id: d.id,
      nome: d.nome,
      nivel: d.nivel,
      clubeIds: d.clubes.map((c) => c.id),
      acessos: d.acessos,
      rebaixamentos: d.rebaixamentos,
    });
    for (const c of d.clubes) {
      clubes.push({ ...c, caixa: Math.round(c.reputacao ** 2 * 20_000) });
      jogadores.push(...gerarElenco(rng, c.id, c.reputacao, ANO_INICIAL, proximoId));
    }
  }
  return { ano: ANO_INICIAL, clubes, jogadores, campeonatos };
}
