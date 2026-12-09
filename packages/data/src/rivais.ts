/** Clássicos e rivalidades regionais (pares, nos dois sentidos). */
// prettier-ignore
export const RIVALIDADES: [string, string][] = [
  ['flamengo', 'fluminense'], ['flamengo', 'vasco'], ['flamengo', 'botafogo'],
  ['fluminense', 'vasco'], ['fluminense', 'botafogo'], ['vasco', 'botafogo'],
  ['palmeiras', 'corinthians'], ['palmeiras', 'sao-paulo'], ['palmeiras', 'santos'],
  ['corinthians', 'sao-paulo'], ['corinthians', 'santos'], ['sao-paulo', 'santos'],
  ['atletico-mg', 'cruzeiro'], ['america-mg', 'atletico-mg'], ['america-mg', 'cruzeiro'],
  ['gremio', 'internacional'], ['juventude', 'caxias'],
  ['athletico-pr', 'coritiba'],
  ['bahia', 'vitoria'], ['ceara', 'fortaleza'],
  ['sport', 'nautico'], ['sport', 'santa-cruz'], ['nautico', 'santa-cruz'],
  ['goias', 'vila-nova'], ['goias', 'atletico-go'], ['atletico-go', 'vila-nova'],
  ['remo', 'paysandu'], ['ponte-preta', 'guarani'], ['avai', 'figueirense'],
  ['amazonas', 'nacional-am'], ['criciuma', 'avai'], ['mirassol', 'novorizontino'],
];

export function rivaisDe(clubeId: string): string[] {
  return RIVALIDADES.flatMap(([a, b]) => (a === clubeId ? [b] : b === clubeId ? [a] : []));
}
