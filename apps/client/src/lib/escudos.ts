/**
 * Escudos dos clubes: basta colocar um arquivo em src/assets/clubes com o id
 * do clube como nome (ex.: "athletico-pr.webp"). Aceita webp, png, svg e jpg.
 * Clube sem arquivo recebe um distintivo com as cores e a sigla.
 */
const arquivos = import.meta.glob<string>('../assets/clubes/*.{webp,png,svg,jpg}', { eager: true, import: 'default' });

const porId = new Map(
  Object.entries(arquivos).map(([caminho, url]) => [caminho.split('/').pop()!.replace(/\.\w+$/, ''), url]),
);

export function escudoDe(clubeId: string): string | undefined {
  return porId.get(clubeId);
}
