import { describe, expect, it } from 'vitest';
import { encerrarTemporada, jogarRodada, novoJogo, temporadaEncerrada, classificacaoDe } from '@footboss/engine';
import { CLUBES, criarBancoDeDados } from './index';

describe('banco de dados inicial', () => {
  const db = criarBancoDeDados();

  it('tem a composição de 2027: Série A e B com 20 clubes, Série C com 24, sem repetições', () => {
    expect(db.ano).toBe(2027);
    expect(db.campeonatos.map((c) => c.clubeIds.length)).toEqual([20, 20, 24]);
    expect(new Set(db.clubes.map((c) => c.id)).size).toBe(64);
    expect(CLUBES).toHaveLength(64);
    expect(new Set(db.jogadores.map((j) => j.id)).size).toBe(db.jogadores.length);
  });

  it('não tem homônimos dentro do mesmo elenco', () => {
    for (const c of db.clubes) {
      const nomes = db.jogadores.filter((j) => j.clubeId === c.id).map((j) => j.nome);
      expect(new Set(nomes).size).toBe(nomes.length);
    }
  });

  it('roda uma temporada inteira do Brasileirão rapidamente', () => {
    const inicio = performance.now();
    let e = novoJogo(db, { tecnicos: [{ clubeId: 'flamengo', nome: 'Teste' }], seed: 1 });
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    expect(classificacaoDe(e, 'serie-a')[0]!.jogos).toBe(38);
    expect(classificacaoDe(e, 'serie-c')[0]!.jogos).toBe(23);
    e = encerrarTemporada(e);
    expect(e.ano).toBe(2028);
    // Série C em turno único: 23 jogos, e as divisões mantêm o tamanho após acesso/rebaixamento.
    expect(e.campeonatos.map((c) => c.clubeIds.length)).toEqual([20, 20, 24]);
    expect(performance.now() - inicio).toBeLessThan(10_000);
  });
});
