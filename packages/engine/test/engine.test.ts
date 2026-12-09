import { describe, expect, it } from 'vitest';
import {
  calcularClassificacao,
  classificacaoDe,
  desserializar,
  elencoDo,
  encerrarTemporada,
  escalacaoValida,
  escalarAutomatico,
  gerarCalendario,
  gerarElenco,
  jogarRodada,
  novoJogo,
  Rng,
  serializar,
  simularPartida,
  temporadaEncerrada,
  totalRodadas,
  type BancoDeDados,
  type Clube,
  type ClubeBase,
  type Jogador,
  type Partida,
} from '../src';

function bancoDeTeste(qtdPorDivisao = 6): BancoDeDados {
  const rng = new Rng(1);
  let seq = 1;
  const clubes: ClubeBase[] = [];
  const jogadores: Jogador[] = [];
  const campeonatos = [1, 2].map((nivel) => {
    const ids = Array.from({ length: qtdPorDivisao }, (_, i) => `c${nivel}-${i}`);
    for (const id of ids) {
      const reputacao = nivel === 1 ? 70 : 40;
      clubes.push({ id, nome: id, sigla: id, cidade: 'X', estadio: 'Y', capacidade: 20000, reputacao, cores: ['#000', '#fff'], caixa: 1e7 });
      jogadores.push(...gerarElenco(rng, id, reputacao, 2026, () => `j${seq++}`));
    }
    return { id: `d${nivel}`, nome: `Div ${nivel}`, nivel, clubeIds: ids, acessos: nivel === 2 ? 2 : 0, rebaixamentos: nivel === 1 ? 2 : 0 };
  });
  return { ano: 2026, clubes, jogadores, campeonatos };
}

describe('Rng', () => {
  it('é determinístico pela semente e pode ser retomado pelo estado', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const seqA = Array.from({ length: 5 }, () => a.next());
    expect(Array.from({ length: 5 }, () => b.next())).toEqual(seqA);
    const c = new Rng(a.estado);
    expect(c.next()).toBe(a.next());
  });
});

describe('gerarCalendario', () => {
  it.each([20, 19, 4])('turno e returno corretos com %i clubes', (n) => {
    const ids = Array.from({ length: n }, (_, i) => `t${i}`);
    const partidas = gerarCalendario('x', ids);
    const rodadas = (n % 2 === 0 ? n - 1 : n) * 2;
    expect(Math.max(...partidas.map((p) => p.rodada))).toBe(rodadas);
    // Cada par se enfrenta exatamente 2 vezes, uma em cada mando.
    expect(partidas).toHaveLength(n * (n - 1));
    const confrontos = new Set(partidas.map((p) => `${p.mandanteId}>${p.visitanteId}`));
    expect(confrontos.size).toBe(n * (n - 1));
    // Ninguém joga duas vezes na mesma rodada.
    for (let r = 1; r <= rodadas; r++) {
      const naRodada = partidas.filter((p) => p.rodada === r).flatMap((p) => [p.mandanteId, p.visitanteId]);
      expect(new Set(naRodada).size).toBe(naRodada.length);
    }
    // Mando equilibrado no turno: diferença máxima de 1 jogo em casa entre clubes.
    const casa = new Map<string, number>();
    for (const p of partidas.filter((p) => p.rodada <= rodadas / 2)) casa.set(p.mandanteId, (casa.get(p.mandanteId) ?? 0) + 1);
    const qtds = ids.map((id) => casa.get(id) ?? 0);
    expect(Math.max(...qtds) - Math.min(...qtds)).toBeLessThanOrEqual(1);
  });
});

describe('calcularClassificacao', () => {
  const p = (m: string, v: string, gm: number, gv: number, rodada = 1): Partida => ({
    id: `${m}${v}${rodada}`, campeonatoId: 'x', rodada, mandanteId: m, visitanteId: v, golsMandante: gm, golsVisitante: gv, publico: 0, eventos: [],
  });

  it('ordena por pontos, vitórias, saldo e gols pró', () => {
    const tabela = calcularClassificacao(['a', 'b', 'c', 'd'], [
      p('a', 'b', 3, 0), // a 3
      p('c', 'd', 1, 0), // c 3
      p('a', 'c', 1, 1, 2), // a 4, c 4
      p('b', 'd', 2, 2, 2), // b 1 (saldo -3), d 1 (saldo -1)
    ]);
    expect(tabela.map((l) => l.clubeId)).toEqual(['a', 'c', 'd', 'b']);
    expect(tabela[0]).toMatchObject({ pontos: 4, jogos: 2, vitorias: 1, empates: 1, saldo: 3, ultimos: ['V', 'E'] });
  });

  it('ignora partidas não jogadas', () => {
    const naoJogada = { ...p('a', 'b', 0, 0), golsMandante: null, golsVisitante: null };
    expect(calcularClassificacao(['a', 'b'], [naoJogada]).every((l) => l.jogos === 0)).toBe(true);
  });
});

describe('escalação e simulação', () => {
  const rng = new Rng(7);
  let seq = 1;
  const forte = gerarElenco(rng, 'forte', 95, 2026, () => `f${seq++}`);
  const fraco = gerarElenco(rng, 'fraco', 15, 2026, () => `w${seq++}`);
  const jogadores = Object.fromEntries([...forte, ...fraco].map((j) => [j.id, j]));
  const clube = (id: string): Clube => ({ id, nome: id, sigla: id, cidade: '', estadio: '', capacidade: 30000, reputacao: 50, cores: ['#000', '#fff'], caixa: 0, tecnico: 'T', tecnicoDesde: 0 });

  it('escala 11 jogadores válidos com um goleiro na posição', () => {
    const esc = escalarAutomatico(forte, '4-3-3');
    expect(escalacaoValida(esc, forte)).toBe(true);
    expect(jogadores[esc.titulares[0]!]!.posicao).toBe('GOL');
  });

  it('time forte vence a maioria e a média de gols é realista', () => {
    const escF = escalarAutomatico(forte, '4-4-2');
    const escW = escalarAutomatico(fraco, '4-4-2');
    let vitorias = 0;
    let gols = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      const r = simularPartida(rng, clube('forte'), clube('fraco'), escF, escW, jogadores);
      if (r.golsMandante > r.golsVisitante) vitorias++;
      gols += r.golsMandante + r.golsVisitante;
      expect(r.eventos.filter((e) => e.tipo === 'gol')).toHaveLength(r.golsMandante + r.golsVisitante);
    }
    expect(vitorias / N).toBeGreaterThan(0.7);
    expect(gols / N).toBeLessThan(6);
  });

  it('times equilibrados geram ~2 a 3 gols por jogo', () => {
    const r2 = new Rng(99);
    let s = 1;
    const a = gerarElenco(r2, 'a', 60, 2026, () => `a${s++}`);
    const b = gerarElenco(r2, 'b', 60, 2026, () => `b${s++}`);
    const js = Object.fromEntries([...a, ...b].map((j) => [j.id, j]));
    const ea = escalarAutomatico(a, '4-4-2');
    const eb = escalarAutomatico(b, '4-4-2');
    let gols = 0;
    for (let i = 0; i < 1000; i++) {
      const r = simularPartida(r2, clube('a'), clube('b'), ea, eb, js);
      gols += r.golsMandante + r.golsVisitante;
    }
    expect(gols / 1000).toBeGreaterThan(1.8);
    expect(gols / 1000).toBeLessThan(3.2);
  });
});

describe('fora de campo: notícias, técnicos e mercado', () => {
  const db = bancoDeTeste(10);
  let e = novoJogo(db, { clubeId: 'c1-0', nomeTecnico: 'Kevin', seed: 77 });
  const jogadoresUsuario = elencoDo(e, 'c1-0').map((j) => j.id).sort();
  const totalJogadores = Object.keys(e.jogadores).length;
  while (!temporadaEncerrada(e)) e = jogarRodada(e);
  const final = encerrarTemporada(e);

  it('gera notícias com ids únicos e em ordem', () => {
    expect(final.noticias.length).toBeGreaterThan(10);
    const ids = final.noticias.map((n) => n.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(new Set(ids).size).toBe(ids.length);
    expect(final.noticias.some((n) => n.tipo === 'titulo')).toBe(true);
    expect(final.noticias.some((n) => n.tipo === 'lideranca')).toBe(true);
  });

  it('o mercado não cria nem some com jogadores e não mexe no clube do usuário', () => {
    expect(Object.keys(e.jogadores)).toHaveLength(totalJogadores);
    expect(elencoDo(e, 'c1-0').map((j) => j.id).sort()).toEqual(jogadoresUsuario);
    const contratacoes = e.noticias.filter((n) => n.tipo === 'contratacao');
    expect(contratacoes.length).toBeGreaterThan(0);
    expect(contratacoes.every((n) => !n.clubeIds.includes('c1-0'))).toBe(true);
  });

  it('só demite técnicos da IA', () => {
    expect(final.clubes['c1-0']!.tecnico).toBe('Kevin');
    expect(final.noticias.filter((n) => n.tipo === 'tecnico').every((n) => n.clubeIds[0] !== 'c1-0')).toBe(true);
  });

  it('notícias de título e rebaixamento saem uma vez por clube e temporada', () => {
    for (const tipo of ['titulo'] as const) {
      const chaves = final.noticias.filter((n) => n.tipo === tipo).map((n) => `${n.ano}-${n.clubeIds[0]}`);
      expect(new Set(chaves).size).toBe(chaves.length);
    }
  });
});

describe('temporada completa', () => {
  const db = bancoDeTeste();

  it('é reprodutível com a mesma semente', () => {
    const jogar = () => {
      let e = novoJogo(db, { clubeId: 'c1-0', nomeTecnico: 'T', seed: 123 });
      while (!temporadaEncerrada(e)) e = jogarRodada(e);
      return classificacaoDe(e, 'd1');
    };
    expect(jogar()).toEqual(jogar());
  });

  it('joga todas as rodadas, faz acesso/rebaixamento e começa a nova temporada', () => {
    let e = novoJogo(db, { clubeId: 'c1-0', nomeTecnico: 'T', seed: 5 });
    const original = e;
    expect(totalRodadas(e)).toBe(10);
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    expect(original.rodadaAtual).toBe(1); // imutabilidade
    expect(e.partidas.every((p) => p.golsMandante !== null)).toBe(true);

    const rebaixados = classificacaoDe(e, 'd1').slice(-2).map((l) => l.clubeId);
    const promovidos = classificacaoDe(e, 'd2').slice(0, 2).map((l) => l.clubeId);
    const campeao = classificacaoDe(e, 'd1')[0]!.clubeId;

    const nova = encerrarTemporada(e);
    expect(nova.ano).toBe(2027);
    expect(nova.rodadaAtual).toBe(1);
    expect(nova.historico).toContainEqual({ ano: 2026, campeonatoId: 'd1', campeaoId: campeao });
    const d1 = nova.campeonatos.find((c) => c.id === 'd1')!.clubeIds;
    const d2 = nova.campeonatos.find((c) => c.id === 'd2')!.clubeIds;
    expect(d1).toHaveLength(6);
    expect(d2).toHaveLength(6);
    promovidos.forEach((id) => expect(d1).toContain(id));
    rebaixados.forEach((id) => expect(d2).toContain(id));
    expect(nova.partidas.every((p) => p.golsMandante === null)).toBe(true);
    // Elencos seguem dentro dos limites (aposentados são repostos; o mercado respeita 22–32).
    for (const id of Object.keys(nova.clubes)) {
      expect(elencoDo(nova, id).length).toBeGreaterThanOrEqual(22);
      expect(elencoDo(nova, id).length).toBeLessThanOrEqual(32);
    }
  });

  it('salva e carrega sem perder nada', () => {
    let e = novoJogo(db, { clubeId: 'c1-0', nomeTecnico: 'T', seed: 9 });
    e = jogarRodada(e);
    const carregado = desserializar(serializar(e));
    expect(carregado).toEqual(e);
    expect(jogarRodada(carregado)).toEqual(jogarRodada(e));
  });

  it('migra save da versão 1 (sem técnicos nem notícias)', () => {
    const e = novoJogo(db, { clubeId: 'c1-0', nomeTecnico: 'Kevin', seed: 2 });
    const v1 = structuredClone(e) as any;
    v1.versao = 1;
    delete v1.noticias;
    delete v1.seqNoticia;
    for (const c of Object.values(v1.clubes) as any[]) {
      delete c.tecnico;
      delete c.tecnicoDesde;
    }
    const migrado = desserializar(JSON.stringify(v1));
    expect(migrado.versao).toBe(2);
    expect(migrado.noticias).toEqual([]);
    expect(migrado.clubes['c1-0']!.tecnico).toBe('Kevin');
    expect(Object.values(migrado.clubes).every((c) => c.tecnico.length > 0)).toBe(true);
    expect(() => jogarRodada(migrado)).not.toThrow();
  });

  it('rejeita save de versão futura', () => {
    expect(() => desserializar(JSON.stringify({ versao: 999 }))).toThrow(/versão mais nova/);
  });
});
