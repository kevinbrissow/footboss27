import type { EstadoJogo } from './tipos';

/**
 * Títulos reais conquistados antes do jogo começar (Brasileirão desde 1959, com Taça Brasil e
 * Robertão unificados pela CBF, e Copa do Brasil desde 1989). Só clubes que existem no jogo.
 * Formato: "ano clube" separados por ponto e vírgula.
 */
const BRASILEIRAO =
  '1959 bahia;1960 palmeiras;1961 santos;1962 santos;1963 santos;1964 santos;1965 santos;1966 cruzeiro;1967 palmeiras;1967 palmeiras;1968 santos;1968 botafogo;1969 palmeiras;1970 fluminense;1971 atletico-mg;1972 palmeiras;1973 palmeiras;1974 vasco;1975 internacional;1976 internacional;1977 sao-paulo;1978 guarani;1979 internacional;1980 flamengo;1981 gremio;1982 flamengo;1983 flamengo;1984 fluminense;1985 coritiba;1986 sao-paulo;1987 sport;1988 bahia;1989 vasco;1990 corinthians;1991 sao-paulo;1992 flamengo;1993 palmeiras;1994 palmeiras;1995 botafogo;1996 gremio;1997 vasco;1998 corinthians;1999 corinthians;2000 vasco;2001 athletico-pr;2002 santos;2003 cruzeiro;2004 santos;2005 corinthians;2006 sao-paulo;2007 sao-paulo;2008 sao-paulo;2009 flamengo;2010 fluminense;2011 corinthians;2012 fluminense;2013 cruzeiro;2014 cruzeiro;2015 corinthians;2016 palmeiras;2017 corinthians;2018 palmeiras;2019 flamengo;2020 flamengo;2021 atletico-mg;2022 palmeiras;2023 palmeiras;2024 botafogo;2025 flamengo;2026 flamengo';
const COPA =
  '1989 gremio;1990 flamengo;1991 criciuma;1992 internacional;1993 cruzeiro;1994 gremio;1995 corinthians;1996 cruzeiro;1997 gremio;1998 palmeiras;1999 juventude;2000 cruzeiro;2001 gremio;2002 corinthians;2003 cruzeiro;2005 paulista;2006 flamengo;2007 fluminense;2008 sport;2009 corinthians;2010 santos;2011 vasco;2012 palmeiras;2013 flamengo;2014 atletico-mg;2015 palmeiras;2016 gremio;2017 cruzeiro;2018 cruzeiro;2019 athletico-pr;2020 palmeiras;2021 atletico-mg;2022 flamengo;2023 sao-paulo;2024 flamengo;2025 corinthians;2026 palmeiras';

export interface TituloReal {
  ano: number;
  campeonatoId: string;
  campeaoId: string;
}

const ler = (txt: string, campeonatoId: string): TituloReal[] =>
  txt.split(';').map((x) => {
    const [ano, campeaoId] = x.trim().split(' ');
    return { ano: Number(ano), campeonatoId, campeaoId: campeaoId! };
  });

const TODOS: TituloReal[] = [...ler(BRASILEIRAO, 'serie-a'), ...ler(COPA, 'copa-do-brasil')];

/** Títulos reais anteriores ao primeiro ano do save, dos clubes que estão no jogo. */
export function titulosReais(estado: Pick<EstadoJogo, 'clubes' | 'historico'> & { anoInicial?: number }): TituloReal[] {
  const primeiro = Math.min(estado.anoInicial ?? Infinity, ...estado.historico.map((h) => h.ano));
  return TODOS.filter((t) => estado.clubes[t.campeaoId] && (!Number.isFinite(primeiro) || t.ano < primeiro));
}
