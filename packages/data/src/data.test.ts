import { describe, expect, it } from 'vitest';
import { agregado, encerrarTemporada, jogarRodada, novoJogo, temporadaEncerrada, classificacaoDe } from '@footboss/engine';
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
    // Copa do Brasil: 64 clubes, seis fases, um campeão no histórico.
    expect(e.copa?.fases.map((f) => f.confrontos.length)).toEqual([32, 16, 8, 4, 2, 1]);
    expect(e.copa?.campeaoId).toBeTruthy();
    expect(e.historico.some((h) => h.campeonatoId === 'copa-do-brasil')).toBe(true);
    const copa = e.partidas.filter((p) => p.campeonatoId === 'copa-do-brasil');
    expect(copa).toHaveLength(32 + 16 + 8 * 2 + 4 * 2 + 2 * 2 + 2);
    expect(copa.every((p) => p.golsMandante !== null)).toBe(true);
    // Quem passou venceu no agregado ou, empatado, nos pênaltis do jogo decisivo.
    for (const c of e.copa!.fases.flatMap((f) => f.confrontos)) {
      if (!c.b) continue;
      const [ga, gb] = agregado(e, c);
      const decisivo = e.partidas.find((p) => p.id === c.partidas.at(-1))!;
      if (ga !== gb) {
        expect(c.vencedorId).toBe(ga > gb ? c.a : c.b);
        expect(decisivo.penaltis).toBeUndefined();
      } else {
        const [pm, pv] = decisivo.penaltis!;
        expect(pm).not.toBe(pv);
        expect(c.vencedorId).toBe(pm > pv ? decisivo.mandanteId : decisivo.visitanteId);
      }
    }
    e = encerrarTemporada(e);
    expect(e.ano).toBe(2028);
    // Série C em turno único: 23 jogos, e as divisões mantêm o tamanho após acesso/rebaixamento.
    expect(e.campeonatos.map((c) => c.clubeIds.length)).toEqual([20, 20, 24]);
    expect(performance.now() - inicio).toBeLessThan(15_000);
  }, 20_000);
});
