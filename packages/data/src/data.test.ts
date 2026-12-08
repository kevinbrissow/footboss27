import { describe, expect, it } from 'vitest';
import { encerrarTemporada, jogarRodada, novoJogo, temporadaEncerrada, classificacaoDe } from '@footboss/engine';
import { criarBancoDeDados } from './index';

describe('banco de dados inicial', () => {
  const db = criarBancoDeDados();

  it('tem 3 divisões com 20 clubes e ids únicos', () => {
    expect(db.campeonatos.map((c) => c.clubeIds.length)).toEqual([20, 20, 20]);
    expect(new Set(db.clubes.map((c) => c.id)).size).toBe(60);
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
    let e = novoJogo(db, { clubeId: 'flamengo', nomeTecnico: 'Teste', seed: 1 });
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    const tabela = classificacaoDe(e, 'serie-a');
    expect(tabela[0]!.jogos).toBe(38);
    e = encerrarTemporada(e);
    expect(e.ano).toBe(2027);
    expect(performance.now() - inicio).toBeLessThan(10_000);
  });
});
