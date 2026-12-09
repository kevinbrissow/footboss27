import { gerarElenco, Rng, type BancoDeDados, type Campeonato, type ClubeBase, type Jogador } from '@footboss/engine';
import { CLUBES } from './clubes';
import { ANO_INICIAL, DIVISOES_2027 } from './divisoes';

export { ANO_INICIAL, CLUBES, DIVISOES_2027 };

/**
 * Monta o banco de dados inicial. Os elencos são gerados de forma
 * determinística pela semente: a mesma semente gera os mesmos jogadores.
 *
 * Próximo passo: substituir a geração por um arquivo JSON de elencos reais,
 * produzido por uma ferramenta de importação offline (ver README).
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
      clubes.push({ ...c, caixa: Math.round(c.reputacao ** 2 * 20_000) });
      jogadores.push(...gerarElenco(rng, c.id, c.reputacao, ANO_INICIAL, proximoId));
    }
  }
  return { ano: ANO_INICIAL, clubes, jogadores, campeonatos };
}
