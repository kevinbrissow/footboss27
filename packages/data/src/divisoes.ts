/** Composição das divisões na temporada inicial do jogo (2027). */
export const ANO_INICIAL = 2027;

// prettier-ignore
export const DIVISOES_2027 = [
  {
    id: 'serie-a', nome: 'Brasileirão Série A', nivel: 1, acessos: 0, rebaixamentos: 4,
    clubeIds: ['athletico-pr', 'atletico-mg', 'bahia', 'corinthians', 'coritiba', 'cruzeiro', 'flamengo', 'fluminense', 'fortaleza', 'gremio',
      'juventude', 'mirassol', 'novorizontino', 'palmeiras', 'bragantino', 'santos', 'sao-paulo', 'vasco', 'vila-nova', 'vitoria'],
  },
  {
    id: 'serie-b', nome: 'Brasileirão Série B', nivel: 2, acessos: 4, rebaixamentos: 4, faseFinal: 'playoff' as const,
    clubeIds: ['athletic', 'atletico-go', 'botafogo', 'botafogo-sp', 'ceara', 'chapecoense', 'crb', 'criciuma', 'cuiaba', 'ferroviaria',
      'goias', 'internacional', 'inter-de-limeira', 'maringa', 'nautico', 'operario-pr', 'remo', 'santa-cruz', 'sao-bernardo', 'sport'],
  },
  {
    // 24 clubes em turno único (23 rodadas) e 2ª fase em 2 grupos de 4 (6 rodadas) + final: cabe no calendário da Série A.
    id: 'serie-c', nome: 'Brasileirão Série C', nivel: 3, acessos: 4, rebaixamentos: 0, turnoUnico: true, faseFinal: 'grupos' as const,
    clubeIds: ['abc', 'amazonas', 'america-mg', 'anapolis', 'asa', 'avai', 'barra-sc', 'botafogo-pb', 'brusque', 'caxias', 'figueirense', 'floresta',
      'gama', 'goiatuba', 'guarani', 'ituano', 'londrina', 'maranhao', 'nacional-am', 'paysandu', 'ponte-preta', 'uberlandia', 'volta-redonda', 'ypiranga'],
  },
];
