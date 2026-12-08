// Escudos disponíveis em src/assets/clubes (o nome do arquivo segue o padrão do projeto original).
const arquivos = import.meta.glob<string>('../assets/clubes/*.webp', { eager: true, import: 'default' });

const ARQUIVO_POR_CLUBE: Record<string, string> = {
  'atletico-mg': 'AtleticoMineiro',
  bahia: 'Bahia',
  botafogo: 'Botafogo',
  ceara: 'Ceara',
  corinthians: 'Corinthians',
  cruzeiro: 'Cruzeiro',
  flamengo: 'Flamengo',
  fluminense: 'Fluminense',
  fortaleza: 'Fortaleza',
  gremio: 'Gremio',
  internacional: 'Inter',
  juventude: 'Juventude',
  mirassol: 'Mirassol',
  palmeiras: 'Palmeiras',
  bragantino: 'Redbull',
  santos: 'Santos',
  'sao-paulo': 'SaoPaulo',
  sport: 'Sport',
  vasco: 'Vasco',
  vitoria: 'Vitoria',
};

export function escudoDe(clubeId: string): string | undefined {
  const nome = ARQUIVO_POR_CLUBE[clubeId];
  return nome ? arquivos[`../assets/clubes/${nome}.webp`] : undefined;
}
