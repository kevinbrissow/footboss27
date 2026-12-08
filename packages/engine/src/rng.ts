/**
 * Gerador pseudoaleatório determinístico (mulberry32).
 * O estado é um único inteiro de 32 bits, salvo junto do jogo: a mesma
 * semente sempre produz o mesmo campeonato. Isso é essencial para o modo
 * online (servidor autoritativo e replays) e para testes.
 */
export class Rng {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0;
  }

  get estado(): number {
    return this.s;
  }

  /** Número em [0, 1). */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Inteiro em [min, max] (inclusivo). */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(itens: readonly T[]): T {
    if (itens.length === 0) throw new Error('pick em lista vazia');
    return itens[Math.floor(this.next() * itens.length)]!;
  }

  /** Escolha ponderada pelos pesos (>= 0). */
  pickPeso<T>(itens: readonly T[], peso: (item: T) => number): T {
    const total = itens.reduce((s, i) => s + peso(i), 0);
    if (total <= 0) return this.pick(itens);
    let r = this.next() * total;
    for (const item of itens) {
      r -= peso(item);
      if (r < 0) return item;
    }
    return itens[itens.length - 1]!;
  }

  /** Amostra de uma distribuição de Poisson (algoritmo de Knuth; lambda pequeno). */
  poisson(lambda: number): number {
    const l = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= this.next();
    } while (p > l);
    return k - 1;
  }

  /** Normal aproximada (Box–Muller). */
  normal(media = 0, desvio = 1): number {
    const u = 1 - this.next();
    const v = this.next();
    return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  embaralhar<T>(itens: T[]): T[] {
    for (let i = itens.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [itens[i], itens[j]] = [itens[j]!, itens[i]!];
    }
    return itens;
  }
}
