import { publicar } from './noticias';
import type { Clube, EstadoJogo, PadraoCamisa, Uniforme } from './tipos';

export const PADROES: Record<PadraoCamisa, string> = {
  lisa: 'Lisa',
  listras: 'Listras',
  faixa: 'Faixa diagonal',
  metade: 'Meio a meio',
  aros: 'Listras horizontais',
  gola: 'Gola e mangas',
};

export const NOME_CAMISA = ['1ª camisa', '2ª camisa', '3ª camisa'] as const;

const BRANCO = '#ffffff';
const ESCURO = '#111827';

/** Claro ou escuro (para escolher contraste). */
function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const cheio = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(cheio.slice(i, i + 2), 16) || 0) as [number, number, number];
}

export function corClara(hex: string): boolean {
  const [r, g, b] = rgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/** Camisas padrão a partir das cores do clube: titular nas cores, reserva clara/escura e uma terceira alternativa. */
export function uniformesPadrao(clube: Pick<Clube, 'cores'>): [Uniforme, Uniforme, Uniforme] {
  const [c1, c2] = clube.cores;
  const base = c1.toLowerCase() === BRANCO ? c2 : c1;
  return [
    { padrao: 'listras', cor1: c1, cor2: c2 },
    corClara(c1) ? { padrao: 'gola', cor1: ESCURO, cor2: c1 } : { padrao: 'gola', cor1: BRANCO, cor2: base },
    { padrao: 'faixa', cor1: corClara(base) ? ESCURO : base, cor2: corClara(base) ? base : c2 },
  ];
}

export function uniformesDo(clube: Pick<Clube, 'cores' | 'uniformes'>): [Uniforme, Uniforme, Uniforme] {
  return clube.uniformes ?? uniformesPadrao(clube);
}

/** As camisas só podem ser trocadas antes da primeira rodada da temporada, uma vez por ano. */
export function podeLancarUniformes(estado: EstadoJogo, clubeId: string): boolean {
  return estado.rodadaAtual === 1 && estado.clubes[clubeId]?.uniformesAno !== estado.ano;
}

const corValida = (c: string) => /^#[0-9a-f]{6}$/i.test(c);

/** Lança as camisas da temporada do clube do técnico (vira notícia). */
export function lancarUniformes(
  anterior: EstadoJogo,
  tecnico: number,
  uniformes: [Uniforme, Uniforme, Uniforme],
): { estado: EstadoJogo; ok: boolean; texto: string } {
  const t = anterior.tecnicos[tecnico];
  if (!t || t.demissao) return { estado: anterior, ok: false, texto: 'Sem clube.' };
  if (!podeLancarUniformes(anterior, t.clubeId))
    return { estado: anterior, ok: false, texto: 'As camisas só podem ser lançadas no início da temporada.' };
  if (uniformes.length !== 3 || !uniformes.every((u) => u.padrao in PADROES && corValida(u.cor1) && corValida(u.cor2)))
    return { estado: anterior, ok: false, texto: 'Camisa inválida.' };
  const estado = structuredClone(anterior);
  const c = estado.clubes[t.clubeId]!;
  c.uniformes = structuredClone(uniformes);
  c.uniformesAno = estado.ano;
  publicar(estado, {
    tipo: 'uniforme',
    clubeIds: [c.id],
    titulo: `${c.nome} lança as camisas de ${estado.ano}`,
    texto: `${c.feminino ? 'A' : 'O'} ${c.nome} apresentou os três uniformes da temporada: ${uniformes
      .map((u, i) => `${NOME_CAMISA[i]} ${PADROES[u.padrao].toLowerCase()}`)
      .join(', ')}.`,
  });
  return { estado, ok: true, texto: 'Camisas lançadas!' };
}

function distancia(a: string, b: string): number {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!);
}

/** Cores que se confundem em campo. */
export const coresParecidas = (a: string, b: string) => distancia(a, b) < 120;

/** Camisa que o visitante (da IA) usa: a que menos se confunde com a do mandante. */
export function camisaContra(visitante: Pick<Clube, 'cores' | 'uniformes'>, mandante: Uniforme): number {
  const opcoes = uniformesDo(visitante);
  if (!coresParecidas(opcoes[0].cor1, mandante.cor1)) return 0;
  let melhor = 0;
  opcoes.forEach((u, i) => {
    if (distancia(u.cor1, mandante.cor1) > distancia(opcoes[melhor]!.cor1, mandante.cor1)) melhor = i;
  });
  return melhor;
}
