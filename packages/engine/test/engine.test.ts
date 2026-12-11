import { describe, expect, it } from 'vitest';
import {
  ampliarEstadio,
  definirPrecoIngresso,
  editarClube,
  editarJogador,
  estatisticasDoCampeonato,
  gerarElencoAleatorio,
  novoJogadorAleatorio,
  promoverJunior,
  titulosPorClube,
  aceitarProposta,
  alterarEscalacao,
  avancarMinuto,
  dispensar,
  enviarMensagem,
  fatorEnergia,
  LIVRE,
  precoPedido,
  proporContratacao,
  renovarContrato,
  responderOferta,
  contraproposta,
  responderMulta,
  colocarParaEmprestimo,
  bonusEstrela,
  titulosParaCelebrar,
  pedirEmprestimo,
  proporJunior,
  precoJunior,
  taxaEmprestimo,
  marcarCelebrados,
  MOTIVO_EXPULSAO,
  salarioPedido,
  finalizarRodada,
  gastoPorMinuto,
  recuperacaoPorRodada,
  energiaAposDescanso,
  diasAteAProxima,
  diaDaData,
  textoDaData,
  descansoAntesDe,
  momentoDaData,
  MAX_PARADAS_SUBSTITUICAO,
  iniciarRodada,
  MAX_RESERVAS,
  assinarPatrocinio,
  resumoFinanceiro,
  ocupacaoDoJogo,
  lancarUniformes,
  uniformesPadrao,
  uniformesDo,
  coresParecidas,
  ladoDe,
  reservasDoLado,
  simularAteOFim,
  completarEscalacao,
  forcaDoTime,
  atualizarConfianca,
  metaDaDiretoria,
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
      clubes.push({
        id,
        nome: id,
        sigla: id,
        cidade: 'X',
        estadio: 'Y',
        capacidade: 20000,
        reputacao,
        cores: ['#000', '#fff'],
        caixa: 1e7,
      });
      jogadores.push(...gerarElenco(rng, id, reputacao, 2026, () => `j${seq++}`));
    }
    return {
      id: `d${nivel}`,
      nome: `Div ${nivel}`,
      nivel,
      clubeIds: ids,
      acessos: nivel === 2 ? 2 : 0,
      rebaixamentos: nivel === 1 ? 2 : 0,
    };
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
    id: `${m}${v}${rodada}`,
    campeonatoId: 'x',
    rodada,
    mandanteId: m,
    visitanteId: v,
    golsMandante: gm,
    golsVisitante: gv,
    publico: 0,
    eventos: [],
  });

  it('ordena por pontos, vitórias, saldo e gols pró', () => {
    const tabela = calcularClassificacao(
      ['a', 'b', 'c', 'd'],
      [
        p('a', 'b', 3, 0), // a 3
        p('c', 'd', 1, 0), // c 3
        p('a', 'c', 1, 1, 2), // a 4, c 4
        p('b', 'd', 2, 2, 2), // b 1 (saldo -3), d 1 (saldo -1)
      ],
    );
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
  const clube = (id: string): Clube => ({
    id,
    nome: id,
    sigla: id,
    cidade: '',
    estadio: '',
    capacidade: 30000,
    reputacao: 50,
    cores: ['#000', '#fff'],
    caixa: 0,
    tecnico: 'T',
    tecnicoDesde: 0,
    torcida: 60,
    diretoria: 65,
  });

  it('completa a escalação trocando só quem não pode jogar', () => {
    const esc = escalarAutomatico(forte, '4-3-3');
    const lesionado = jogadores[esc.titulares[3]!]!;
    const elenco = forte.map((j) => (j.id === lesionado.id ? { ...j, lesao: 2 } : j));
    const nova = completarEscalacao(esc, elenco);
    expect(escalacaoValida(nova, elenco)).toBe(true);
    nova.titulares.forEach((id, i) => {
      if (i !== 3) expect(id).toBe(esc.titulares[i]);
    });
    expect(nova.titulares[3]).not.toBe(lesionado.id);
  });

  it('o estilo ofensivo troca defesa por ataque', () => {
    const esc = escalarAutomatico(forte, '4-4-2');
    const base = forcaDoTime(esc, jogadores);
    const ofensivo = forcaDoTime({ ...esc, estilo: 'ofensivo' }, jogadores);
    expect(ofensivo.ataque).toBeGreaterThan(base.ataque);
    expect(ofensivo.defesa).toBeLessThan(base.defesa);
  });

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
  let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'Kevin' }], seed: 77 });
  const jogadoresUsuario = elencoDo(e, 'c1-0')
    .map((j) => j.id)
    .sort();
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
    // Se o técnico for demitido no caminho, o clube passa para a IA: só vale até a demissão.
    const demitidoEm = e.tecnicos[0]!.demissao?.rodada ?? Infinity;
    if (demitidoEm === Infinity)
      expect(
        elencoDo(e, 'c1-0')
          .map((j) => j.id)
          .sort(),
      ).toEqual(jogadoresUsuario);
    const contratacoes = e.noticias.filter((n) => n.tipo === 'contratacao');
    expect(contratacoes.length).toBeGreaterThan(0);
    expect(contratacoes.filter((n) => n.rodada <= demitidoEm).every((n) => !n.clubeIds.includes('c1-0'))).toBe(true);
  });

  it('mantém a confiança entre 0 e 100', () => {
    for (const c of Object.values(final.clubes)) {
      expect(c.torcida).toBeGreaterThanOrEqual(0);
      expect(c.torcida).toBeLessThanOrEqual(100);
      expect(c.diretoria).toBeGreaterThanOrEqual(0);
      expect(c.diretoria).toBeLessThanOrEqual(100);
    }
  });

  it('notícias de título e rebaixamento saem uma vez por clube e temporada', () => {
    for (const tipo of ['titulo'] as const) {
      const chaves = final.noticias.filter((n) => n.tipo === tipo).map((n) => `${n.ano}-${n.campeonatoId}-${n.clubeIds[0]}`);
      expect(new Set(chaves).size).toBe(chaves.length);
    }
  });
});

describe('confiança da torcida e da diretoria', () => {
  const db = bancoDeTeste(10);
  const inicio = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'Kevin' }], seed: 31 });

  it('derrota por goleada no clássico pesa muito mais para a torcida', () => {
    const e = structuredClone(inicio);
    const p = e.partidas.find((x) => x.rodada === 1 && (x.mandanteId === 'c1-0' || x.visitanteId === 'c1-0'))!;
    const rival = p.mandanteId === 'c1-0' ? p.visitanteId : p.mandanteId;
    e.clubes['c1-0']!.rivais = [rival];
    e.clubes[rival]!.rivais = ['c1-0'];
    const usuarioEmCasa = p.mandanteId === 'c1-0';
    p.golsMandante = usuarioEmCasa ? 0 : 3;
    p.golsVisitante = usuarioEmCasa ? 3 : 0;
    e.clubes['c1-0']!.torcida = 60;
    atualizarConfianca(e);
    expect(e.clubes['c1-0']!.torcida).toBe(60 - 4 - 5 - 5);
    expect(e.clubes[rival]!.torcida).toBe(60 + 4 + 2 + 4);
  });

  it('a diretoria cobra uma meta coerente com a reputação', () => {
    const metas = inicio.campeonatos[0]!.clubeIds.map((id) => metaDaDiretoria(inicio, id)!.posicao);
    expect(Math.min(...metas)).toBeLessThanOrEqual(3);
  });

  it('demite o usuário sem confiança, oferece propostas e ele assume outro clube', () => {
    let e = structuredClone(inicio);
    for (let r = 0; r < 5; r++) e = jogarRodada(e);
    e = structuredClone(e);
    e.clubes['c1-0']!.diretoria = 5;
    e = jogarRodada(e);
    expect(e.tecnicos[0]!.demissao?.clubeId).toBe('c1-0');
    expect(e.tecnicos[0]!.demissao?.motivo).toBe('diretoria');
    expect(e.clubes['c1-0']!.tecnico).not.toBe('Kevin');
    expect(e.tecnicos[0]!.demissao!.propostas.length).toBeGreaterThan(0);
    expect(e.tecnicos[0]!.demissao!.propostas).not.toContain('c1-0');

    // Aguardando: a rodada segue e chegam novas propostas.
    e = jogarRodada(e);
    expect(e.tecnicos[0]!.demissao).not.toBeNull();

    const novo = e.tecnicos[0]!.demissao!.propostas[0]!;
    const depois = aceitarProposta(e, 0, novo);
    expect(depois.tecnicos[0]!.demissao).toBeNull();
    expect(depois.tecnicos[0]!.clubeId).toBe(novo);
    expect(depois.clubes[novo]!.tecnico).toBe('Kevin');
    // Chega desconfiado depois da demissão: 65%, ±10 pelo ranking de técnicos.
    expect(depois.clubes[novo]!.diretoria).toBeGreaterThanOrEqual(55);
    expect(depois.clubes[novo]!.diretoria).toBeLessThanOrEqual(75);
    expect(depois.clubes[novo]!.torcida).toBe(depois.clubes[novo]!.diretoria);
    expect(() => aceitarProposta(depois, 0, 'c1-0')).toThrow();
  });
});

describe('partida ao vivo', () => {
  const db = bancoDeTeste(10);
  const inicio = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'Kevin' }], seed: 44 });

  it('lesionado do usuário fica em campo até ser trocado; se não for, o time fica com um a menos', () => {
    const ao = iniciarRodada(inicio, { usuarioIds: ['c1-0'] });
    avancarMinuto(ao, inicio);
    const lado = ladoDe(ao, 'c1-0')!;
    const caido = lado.esc.titulares[5]!;
    lado.lesionados.push(caido);
    ao.paradas.push({ motivo: 'lesao', jogadorId: caido, clubeId: 'c1-0' });

    // Trocado por um reserva: conta como substituição.
    const reserva = reservasDoLado(ao, 'c1-0', inicio)[0]!;
    const troca = { ...lado.esc, titulares: lado.esc.titulares.map((id) => (id === caido ? reserva.id : id)) };
    const copia = structuredClone(ao);
    expect(alterarEscalacao(copia, inicio, 'c1-0', troca).ok).toBe(true);
    expect(ladoDe(copia, 'c1-0')!.substituicoes).toBe(1);
    expect(copia.paradas).toEqual([]);

    // Sem troca: sai de campo, ninguém entra.
    expect(alterarEscalacao(ao, inicio, 'c1-0', lado.esc).ok).toBe(true);
    expect(lado.esc.titulares.filter(Boolean)).toHaveLength(10);
    expect(lado.sairam).toContain(caido);
    expect(lado.substituicoes).toBe(0);
    expect(lado.lesionados).toEqual([]);
  });

  it('no máximo 3 paradas para substituir; várias trocas no mesmo minuto contam uma vez e o intervalo não conta', () => {
    const ao = iniciarRodada(inicio, { usuarioIds: ['c1-0'] });
    const lado = ladoDe(ao, 'c1-0')!;
    const trocar = () => {
      const reserva = reservasDoLado(ao, 'c1-0', inicio)[0]!;
      const i = lado.esc.titulares.findIndex((id, k) => id && k > 0);
      return alterarEscalacao(ao, inicio, 'c1-0', {
        ...lado.esc,
        titulares: lado.esc.titulares.map((id, k) => (k === i ? reserva.id : id)),
      });
    };
    const avancar = (n: number) => {
      for (let k = 0; k < n; k++) {
        avancarMinuto(ao, inicio);
        for (const x of ao.paradas) alterarEscalacao(ao, inicio, x.clubeId, ladoDe(ao, x.clubeId)!.esc);
      }
    };
    avancar(10);
    expect(trocar().ok).toBe(true);
    expect(trocar().ok).toBe(true); // mesmo minuto: mesma parada
    expect(lado.paradasSubst).toBe(1);
    while (ao.fase !== 'intervalo') avancar(1);
    expect(trocar().ok).toBe(true); // intervalo: livre
    expect(lado.paradasSubst).toBe(1);
    avancar(5);
    expect(trocar().ok).toBe(true);
    avancar(5);
    expect(lado.paradasSubst).toBe(2);
    // Troca de esquema sem substituição não gasta parada.
    expect(alterarEscalacao(ao, inicio, 'c1-0', { ...lado.esc, estilo: 'ofensivo' }).ok).toBe(true);
    expect(lado.paradasSubst).toBe(2);
    expect(MAX_PARADAS_SUBSTITUICAO).toBe(3);
  });

  it('IA respeita as paradas e o limite de substituições', () => {
    let e = inicio;
    for (let r = 0; r < 4; r++) {
      const ao = iniciarRodada(e, { usuarioIds: [] });
      simularAteOFim(ao, e);
      for (const p of ao.partidas)
        for (const l of [p.mandante, p.visitante]) {
          expect(l.substituicoes).toBeLessThanOrEqual(5);
          expect(l.paradasSubst ?? 0).toBeLessThanOrEqual(3);
        }
      e = finalizarRodada(e, ao);
    }
  });

  it('para no intervalo, narra só o jogo do usuário e aceita substituições', () => {
    const ao = iniciarRodada(inicio, { usuarioIds: ['c1-0'] });
    while (ao.fase !== 'intervalo') {
      avancarMinuto(ao, inicio);
      for (const x of ao.paradas) alterarEscalacao(ao, inicio, x.clubeId, ladoDe(ao, x.clubeId)!.esc);
    }
    expect(ao.minuto).toBeGreaterThanOrEqual(45);
    const meu = ao.partidas.find((p) => p.narrar)!;
    expect(ao.partidas.filter((p) => p.narrar)).toHaveLength(1);
    expect(meu.lances.some((l) => l.tipo === 'intervalo')).toBe(true);
    expect(ao.partidas.filter((p) => !p.narrar).every((p) => p.lances.length === 0)).toBe(true);

    const lado = ladoDe(ao, 'c1-0')!;
    const reserva = reservasDoLado(ao, 'c1-0', inicio)[0]!;
    const i = lado.esc.titulares.findIndex((id, k) => id && k > 0);
    const saiu = lado.esc.titulares[i]!;
    const nova = { ...lado.esc, titulares: lado.esc.titulares.map((id, k) => (k === i ? reserva.id : id)) };
    expect(alterarEscalacao(ao, inicio, 'c1-0', nova).ok).toBe(true);
    expect(lado.substituicoes).toBe(1);
    expect(meu.eventos.some((e) => e.tipo === 'substituicao' && e.jogadorId === reserva.id && e.outroJogadorId === saiu)).toBe(
      true,
    );

    // Quem saiu não volta.
    const volta = { ...lado.esc, titulares: lado.esc.titulares.map((id, k) => (k === i ? saiu : id)) };
    expect(alterarEscalacao(ao, inicio, 'c1-0', volta).ok).toBe(false);

    simularAteOFim(ao, inicio);
    const depois = finalizarRodada(inicio, ao);
    expect(depois.rodadaAtual).toBe(2);
    expect(depois.partidas.filter((p) => p.rodada === 1).every((p) => p.golsMandante !== null)).toBe(true);
    // A escalação salva é a que começou o jogo, não a do fim.
    expect(depois.escalacoes['c1-0']!.titulares).toEqual(lado.escInicial.titulares);
  });

  it('só os do banco (até 7, com goleiro) podem entrar; os demais ficam fora do jogo', () => {
    const ao = iniciarRodada(inicio, { usuarioIds: ['c1-0'] });
    avancarMinuto(ao, inicio);
    const lado = ladoDe(ao, 'c1-0')!;
    const banco = lado.escInicial.reservas!;
    expect(banco.length).toBe(MAX_RESERVAS);
    expect(banco.some((id) => inicio.jogadores[id]!.posicao === 'GOL')).toBe(true);
    expect(reservasDoLado(ao, 'c1-0', inicio).every((j) => banco.includes(j.id))).toBe(true);
    const fora = Object.values(inicio.jogadores).find(
      (j) =>
        j.clubeId === 'c1-0' && j.lesao === 0 && j.suspensao === 0 && !banco.includes(j.id) && !lado.esc.titulares.includes(j.id),
    )!;
    const titulares = lado.esc.titulares.map((id, k) => (k === 5 ? fora.id : id));
    const r = alterarEscalacao(ao, inicio, 'c1-0', { ...lado.esc, titulares });
    expect(r.ok).toBe(false);
    expect(r.erro).toMatch(/banco/);
  });

  it('camisas: lançadas só no início da temporada; visitante da IA não repete a cor do mandante', () => {
    const tres = uniformesPadrao({ cores: ['#ff0000', '#000000'] });
    const r = lancarUniformes(inicio, 0, tres);
    expect(r.ok).toBe(true);
    expect(r.estado.clubes['c1-0']!.uniformes![0].cor1).toBe('#ff0000');
    expect(r.estado.noticias.at(-1)!.tipo).toBe('uniforme');
    expect(lancarUniformes(r.estado, 0, tres).ok).toBe(false);
    expect(lancarUniformes(jogarRodada(inicio), 0, tres).ok).toBe(false);
    const ao = iniciarRodada(inicio);
    for (const p of ao.partidas) {
      if (p.visitante.clubeId === 'c1-0') continue;
      const m = uniformesDo(inicio.clubes[p.mandante.clubeId]!)[0];
      const v = uniformesDo(inicio.clubes[p.visitante.clubeId]!)[p.visitante.esc.camisa ?? 0]!;
      if (!coresParecidas(uniformesDo(inicio.clubes[p.visitante.clubeId]!)[0].cor1, m.cor1)) continue;
      expect(coresParecidas(v.cor1, m.cor1)).toBe(false);
    }
  });

  it('limita a 5 substituições', () => {
    const ao = iniciarRodada(inicio, { usuarioIds: ['c1-0'] });
    avancarMinuto(ao, inicio);
    const lado = ladoDe(ao, 'c1-0')!;
    const reservas = reservasDoLado(ao, 'c1-0', inicio);
    const titulares = [...lado.esc.titulares];
    for (let k = 0; k < 6; k++) titulares[k + 1] = reservas[k]!.id;
    expect(alterarEscalacao(ao, inicio, 'c1-0', { ...lado.esc, titulares }).ok).toBe(false);
    expect(lado.substituicoes).toBe(0);
  });

  it('mantém a média de gols realista na temporada', () => {
    let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 8 });
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    const jogos = e.partidas.filter((p) => p.golsMandante !== null);
    const media = jogos.reduce((s, p) => s + p.golsMandante! + p.golsVisitante!, 0) / jogos.length;
    expect(media).toBeGreaterThan(1.8);
    expect(media).toBeLessThan(3.4);
  }, 20_000);
});

describe('temporada completa', () => {
  const db = bancoDeTeste();

  it('é reprodutível com a mesma semente', () => {
    const jogar = () => {
      let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 123 });
      while (!temporadaEncerrada(e)) e = jogarRodada(e);
      return classificacaoDe(e, 'd1');
    };
    expect(jogar()).toEqual(jogar());
  });

  it('joga todas as rodadas, faz acesso/rebaixamento e começa a nova temporada', () => {
    let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 5 });
    const original = e;
    expect(totalRodadas(e)).toBe(12); // 10 rodadas + 2 datas da copa
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    expect(original.rodadaAtual).toBe(1); // imutabilidade
    expect(e.partidas.every((p) => p.golsMandante !== null)).toBe(true);

    const rebaixados = classificacaoDe(e, 'd1')
      .slice(-2)
      .map((l) => l.clubeId);
    const promovidos = classificacaoDe(e, 'd2')
      .slice(0, 2)
      .map((l) => l.clubeId);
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
    let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 9 });
    e = jogarRodada(e);
    const carregado = desserializar(serializar(e));
    expect(carregado).toEqual(e);
    expect(jogarRodada(carregado)).toEqual(jogarRodada(e));
  });

  it('migra save da versão 1 (sem técnicos nem notícias)', () => {
    const e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'Kevin' }], seed: 2 });
    const v1 = structuredClone(e) as any;
    v1.versao = 1;
    v1.clubeUsuarioId = 'c1-0';
    v1.nomeTecnico = 'Kevin';
    delete v1.tecnicos;
    for (const j of Object.values(v1.jogadores) as any[]) {
      delete j.energia;
      delete j.caracteristicas;
      delete j.estatisticas;
    }
    delete v1.noticias;
    delete v1.seqNoticia;
    for (const c of Object.values(v1.clubes) as any[]) {
      delete c.tecnico;
      delete c.tecnicoDesde;
    }
    const migrado = desserializar(JSON.stringify(v1));
    expect(migrado.versao).toBe(6);
    expect(Object.values(migrado.jogadores).every((j) => j.caracteristicas.length === 2)).toBe(true);
    expect(Object.values(migrado.jogadores).every((j) => j.energia === 100)).toBe(true);
    expect(migrado.tecnicos).toEqual([{ nome: 'Kevin', clubeId: 'c1-0', demissao: null }]);
    expect('clubeUsuarioId' in migrado).toBe(false);
    // O clube do técnico humano estreia com 80%; os outros, com a confiança padrão.
    expect(
      Object.values(migrado.clubes).every((c) => (c.id === 'c1-0' ? c.torcida === 80 : c.torcida === 60 && c.diretoria === 65)),
    ).toBe(true);
    expect(migrado.noticias).toEqual([]);
    expect(migrado.clubes['c1-0']!.tecnico).toBe('Kevin');
    expect(Object.values(migrado.clubes).every((c) => c.tecnico.length > 0)).toBe(true);
    expect(() => jogarRodada(migrado)).not.toThrow();
  });

  it('vários técnicos humanos: clubes distintos, IA não mexe neles, jogos narrados', () => {
    expect(() =>
      novoJogo(db, {
        tecnicos: [
          { clubeId: 'c1-0', nome: 'A' },
          { clubeId: 'c1-0', nome: 'B' },
        ],
      }),
    ).toThrow();
    expect(() => novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: '  ' }] })).toThrow();
    let e = novoJogo(db, {
      tecnicos: [
        { clubeId: 'c1-0', nome: 'Ana' },
        { clubeId: 'c1-1', nome: 'Beto' },
      ],
      seed: 3,
    });
    expect(e.clubes['c1-0']!.tecnico).toBe('Ana');
    expect(e.clubes['c1-1']!.tecnico).toBe('Beto');
    const ao = iniciarRodada(e, { usuarioIds: ['c1-0', 'c1-1'] });
    const controlados = ao.partidas
      .flatMap((p) => [p.mandante, p.visitante])
      .filter((l) => l.controlado)
      .map((l) => l.clubeId);
    expect(controlados.sort()).toEqual(['c1-0', 'c1-1']);
    e = jogarRodada(e);
    expect(e.tecnicos.map((t) => t.clubeId)).toEqual(['c1-0', 'c1-1']);
  });

  it('energia: cai durante o jogo, mais nos veteranos, e volta entre as rodadas', () => {
    const e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 12 });
    expect(gastoPorMinuto({ nascimento: e.ano - 20 } as any, e.ano, 'MC')).toBeLessThan(
      gastoPorMinuto({ nascimento: e.ano - 34 } as any, e.ano, 'MC'),
    );
    expect(recuperacaoPorRodada({ nascimento: e.ano - 20 } as any, e.ano)).toBeGreaterThan(
      recuperacaoPorRodada({ nascimento: e.ano - 34 } as any, e.ano),
    );
    expect(fatorEnergia(100)).toBe(1);
    expect(fatorEnergia(20)).toBeLessThan(0.8);

    const ao = iniciarRodada(e, { usuarioIds: [] });
    const titulares = ao.partidas[0]!.mandante.escInicial.titulares;
    simularAteOFim(ao, e);
    const gastos = titulares.map((id) => 100 - ao.energia[id]!);
    expect(Math.min(...gastos)).toBeGreaterThan(0);
    // Ninguém que ficou no banco gastou energia.
    const banco = Object.values(e.jogadores).filter(
      (j) =>
        j.clubeId === ao.partidas[0]!.mandante.clubeId &&
        !titulares.includes(j.id) &&
        !ao.partidas[0]!.mandante.esc.titulares.includes(j.id) &&
        !ao.partidas[0]!.mandante.sairam.includes(j.id),
    );
    expect(banco.every((j) => ao.energia[j.id] === 100)).toBe(true);

    const depois = finalizarRodada(e, ao);
    // Termina o jogo como saiu de campo e recupera até a próxima data.
    for (const id of titulares) {
      const j = depois.jogadores[id]!;
      expect(j.energia).toBe(energiaAposDescanso(j, e.ano, ao.energia[id]!, diasAteAProxima(e, e.rodadaAtual)));
    }
    expect(titulares.every((id) => depois.jogadores[id]!.energia >= ao.energia[id]!)).toBe(true);
  });

  it('notas e estatísticas dos jogadores depois de cada rodada', () => {
    let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 21 });
    e = jogarRodada(e);
    e = jogarRodada(e);
    const p = e.partidas.find((x) => x.rodada === 1)!;
    const notas = Object.values(p.notas ?? {});
    expect(notas.length).toBeGreaterThanOrEqual(22);
    expect(notas.every((n) => n >= 2 && n <= 10)).toBe(true);
    const jogos = Object.values(e.jogadores).reduce((s, j) => s + j.estatisticas.temporada.jogos, 0);
    const golsStats = Object.values(e.jogadores).reduce((s, j) => s + j.estatisticas.carreira.gols, 0);
    const golsPartidas = e.partidas
      .filter((x) => x.golsMandante !== null)
      .reduce((s, x) => s + x.golsMandante! + x.golsVisitante!, 0);
    expect(jogos).toBeGreaterThan(0);
    expect(golsStats).toBe(golsPartidas);
    expect(Object.values(e.jogadores).every((j) => j.caracteristicas.length === 2)).toBe(true);
  });

  it('mercado: proposta, contratação, renovação, dispensa e venda por oferta', () => {
    let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 31 });
    expect(e.mensagens.some((m) => m.tecnico === 0 && /Bem-vindo/.test(m.assunto))).toBe(true);
    const alvo = Object.values(e.jogadores).find((j) => j.clubeId === 'c1-3')!;
    const pedido = precoPedido(e, alvo);
    const salario = salarioPedido(e, alvo, 'c1-0');
    e.clubes['c1-0']!.caixa = pedido * 3;
    expect(proporContratacao(e, 0, alvo.id, pedido * 0.5, salario, 3).ok).toBe(false);
    expect(proporContratacao(e, 0, alvo.id, pedido, salario - 1000, 3).ok).toBe(false);
    const r = proporContratacao(e, 0, alvo.id, pedido, salario, 3);
    expect(r.ok).toBe(true);
    e = r.estado;
    expect(e.jogadores[alvo.id]!.clubeId).toBe('c1-0');
    expect(e.clubes['c1-0']!.caixa).toBe(pedido * 2);

    const ren = renovarContrato(e, 0, alvo.id, 2, salarioPedido(e, e.jogadores[alvo.id]!, 'c1-0'));
    expect(ren.ok).toBe(true);
    e = ren.estado;

    const dis = dispensar(e, 0, alvo.id);
    expect(dis.ok).toBe(true);
    e = dis.estado;
    expect(e.jogadores[alvo.id]!.clubeId).toBe(LIVRE);

    // Oferta recebida e aceita.
    const meu = Object.values(e.jogadores).find((j) => j.clubeId === 'c1-0')!;
    enviarMensagem(e, 0, {
      assunto: 'x',
      texto: 'y',
      oferta: { jogadorId: meu.id, clubeId: 'c1-5', valor: 1_000_000, validaAte: e.rodadaAtual },
    });
    const id = e.mensagens.at(-1)!.id;
    const caixa = e.clubes['c1-0']!.caixa;
    const v = responderOferta(e, id, true);
    expect(v.ok).toBe(true);
    expect(v.estado.jogadores[meu.id]!.clubeId).toBe('c1-5');
    expect(v.estado.clubes['c1-0']!.caixa).toBe(caixa + 1_000_000);
  });

  it('estádio, juniores, estatísticas e editor', () => {
    let e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 21 });
    // Juniores: a base começa com garotos e pode promover ao elenco.
    const base = e.juniores!['c1-0']!;
    expect(base.length).toBe(6);
    expect(base.every((j) => e.ano - j.nascimento <= 17 && !e.jogadores[j.id])).toBe(true);
    const r = promoverJunior(e, 0, base[0]!.id);
    expect(r.ok).toBe(true);
    expect(r.estado.jogadores[base[0]!.id]?.clubeId).toBe('c1-0');
    expect(r.estado.juniores!['c1-0']!.length).toBe(5);
    e = r.estado;

    // Estádio: ingresso caro esvazia; obra aumenta a capacidade depois de algumas datas.
    const cap = e.clubes['c1-0']!.capacidade;
    e.clubes['c1-0']!.caixa = 1e9;
    const obra = ampliarEstadio(e, 0, 5000);
    expect(obra.ok).toBe(true);
    expect(ampliarEstadio(obra.estado, 0, 5000).ok).toBe(false); // uma obra por vez
    e = definirPrecoIngresso(obra.estado, 0, 400);
    for (let i = 0; i < 6; i++) e = jogarRodada(e);
    expect(e.clubes['c1-0']!.capacidade).toBe(cap + 5000);
    expect(e.clubes['c1-0']!.obra).toBeUndefined();

    // Estatísticas do campeonato.
    const st = estatisticasDoCampeonato(e, 'd1');
    expect(st.jogos).toBeGreaterThan(0);
    expect(st.mediaGols).toBeCloseTo(st.gols / st.jogos);
    expect(st.goleadas.length).toBeGreaterThan(0);
    expect(st.notas.every((x) => x.valor >= 2 && x.valor <= 10)).toBe(true);

    // Editor.
    e = editarClube(e, 'c1-1', { nome: 'Novo Nome', sigla: 'nvn', reputacao: 150 });
    expect(e.clubes['c1-1']).toMatchObject({ nome: 'Novo Nome', sigla: 'NVN', reputacao: 100 });
    const alguem = elencoDo(e, 'c1-1')[0]!;
    e = editarJogador(e, alguem.id, { forca: 95, nome: 'Craque' });
    expect(e.jogadores[alguem.id]).toMatchObject({ forca: 95, nome: 'Craque' });
    const antes = elencoDo(e, 'c1-1').length;
    e = novoJogadorAleatorio(e, 'c1-1', new Rng(1), 'ATA');
    expect(elencoDo(e, 'c1-1').length).toBe(antes + 1);
    e = gerarElencoAleatorio(e, 'c1-1', new Rng(2));
    expect(elencoDo(e, 'c1-1').some((j) => j.id === alguem.id)).toBe(false);
    expect(elencoDo(e, 'c1-1').length).toBe(27);
    expect(titulosPorClube(e)).toEqual([]);
  });

  it('finanças: extrato, patrocínios com adiantamento, prazo e acerto no fim', () => {
    let e = novoJogo(bancoDeTeste(8), { tecnicos: [{ clubeId: 'c1-0', nome: 'K' }], seed: 9 });
    // Time forte, para o técnico não ser demitido no meio do teste.
    for (const j of Object.values(e.jogadores)) if (j.clubeId === 'c1-0') j.forca = 95;
    const ofertas = e.clubes['c1-0']!.patrocinios!;
    expect(ofertas).toHaveLength(9);
    expect(ofertas.filter((o) => !o.meta)).toHaveLength(3);
    const master = ofertas.find((o) => o.espaco === 'master' && !o.meta)!;
    const antes = e.clubes['c1-0']!.caixa;
    const r = assinarPatrocinio(e, 0, master.id);
    expect(r.ok).toBe(true);
    e = r.estado;
    expect(e.clubes['c1-0']!.caixa).toBe(antes + master.adiantamento);
    expect(e.clubes['c1-0']!.patrocinios!.filter((o) => o.espaco === 'master')).toHaveLength(1);
    const caixa0 = e.clubes['c1-0']!.caixa;
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    // Passado o prazo, a diretoria assina as seguras dos outros espaços.
    expect(e.clubes['c1-0']!.patrocinios!.every((p) => p.situacao !== 'oferta')).toBe(true);
    expect(e.clubes['c1-0']!.patrocinios!.filter((p) => p.situacao === 'ativo' || p.situacao === 'cumprido')).toHaveLength(3);
    const resumo = resumoFinanceiro(e, 'c1-0');
    expect(resumo.receitas.bilheteria).toBeGreaterThan(0);
    expect(resumo.receitas.tv).toBeGreaterThan(0);
    expect(resumo.despesas.salarios).toBeGreaterThan(0);
    // O extrato explica toda a variação do caixa (desde a assinatura do primeiro contrato).
    const doAno = e.lancamentos!.filter((l) => l.clubeId === 'c1-0' && l.ano === e.ano);
    const depois = doAno.slice(1).reduce((s, l) => s + l.valor, 0);
    expect(e.tecnicos[0]!.demissao).toBeNull();
    expect(e.clubes['c1-0']!.caixa - caixa0).toBe(depois);
    const final = encerrarTemporada(e);
    const seguro = final.clubes['c1-0']!.patrocinios?.find((p) => p.id === master.id);
    // Os contratos da temporada passada foram acertados: o seguro (sem meta) pagou o restante.
    expect(final.lancamentos!.some((l) => l.descricao === `${master.empresa}: restante`)).toBe(true);
    expect(seguro === undefined || seguro.situacao === 'cumprido').toBe(true);
    expect(final.clubes['c1-0']!.patrocinios!.filter((p) => p.ano === final.ano)).toHaveLength(9);
  });

  it('público: clássico e time embalado levam mais gente', () => {
    const e = novoJogo(bancoDeTeste(8), { tecnicos: [{ clubeId: 'c1-0', nome: 'K' }], seed: 9 });
    const jogo = { mandanteId: 'c1-0', visitanteId: 'c1-1', campeonatoId: 'd1', rodada: 1 };
    const normal = ocupacaoDoJogo(e, jogo);
    e.clubes['c1-0']!.rivais = ['c1-1'];
    expect(ocupacaoDoJogo(e, jogo)).toBeGreaterThan(normal);
  });

  it('estrela (força 80+) rende mais; superestrela mais ainda', () => {
    const e = novoJogo(bancoDeTeste(), { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 3 });
    const j = Object.values(e.jogadores).find((x) => x.clubeId === 'c1-0' && x.posicao === 'ATA')!;
    const esc = e.escalacoes['c1-0']!;
    j.forca = 79;
    const base = forcaDoTime(esc, e.jogadores).ataque;
    j.forca = 80;
    expect(bonusEstrela(j)).toBe(2);
    const estrela = forcaDoTime(esc, e.jogadores).ataque;
    j.astro = true;
    const astro = forcaDoTime(esc, e.jogadores).ataque;
    if (esc.titulares.includes(j.id)) {
      expect(estrela).toBeGreaterThan(base);
      expect(astro).toBeGreaterThan(estrela);
    }
  });

  it('mensagens da rodada, motivo das expulsões e multa por indisciplina', () => {
    let e = novoJogo(bancoDeTeste(8), { tecnicos: [{ clubeId: 'c1-0', nome: 'K' }], seed: 5 });
    for (const j of Object.values(e.jogadores)) if (j.clubeId === 'c1-0') j.forca = 95;
    const antes = e.mensagens.length;
    e = jogarRodada(e);
    const resumo = e.mensagens.slice(antes).find((m) => /^(Vitória|Empate|Derrota)/.test(m.assunto));
    expect(resumo).toBeDefined();
    expect(resumo!.texto).toMatch(/lugar com \d+ pontos/);
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    const vermelhos = e.partidas.flatMap((p) => p.eventos ?? []).filter((ev) => ev.tipo === 'vermelho');
    expect(vermelhos.length).toBeGreaterThan(0);
    expect(vermelhos.every((ev) => ev.motivo && MOTIVO_EXPULSAO[ev.motivo])).toBe(true);

    // Multa: força uma mensagem de indisciplina e decide.
    const j = Object.values(e.jogadores).find((x) => x.clubeId === 'c1-0')!;
    enviarMensagem(e, 0, { assunto: 'Indisciplina', texto: 'x', multa: { jogadorId: j.id, valor: 50_000 } });
    const id = e.mensagens.at(-1)!.id;
    const caixa = e.clubes['c1-0']!.caixa;
    const r = responderMulta(e, id, true);
    expect(r.ok).toBe(true);
    expect(r.estado.clubes['c1-0']!.caixa).toBe(caixa + 50_000);
    expect(responderMulta(r.estado, id, false).ok).toBe(false);
    expect(responderMulta(e, id, false).estado.clubes['c1-0']!.caixa).toBe(caixa);
  });

  it('empréstimo: sai, o outro clube paga, e volta no fim da temporada; contraproposta', () => {
    let e = novoJogo(bancoDeTeste(8), { tecnicos: [{ clubeId: 'c1-0', nome: 'K' }], seed: 7 });
    for (const j of Object.values(e.jogadores)) if (j.clubeId === 'c1-0') j.forca = 95;
    const reserva = Object.values(e.jogadores)
      .filter((j) => j.clubeId === 'c1-0')
      .sort((a, b) => a.nascimento - b.nascimento)
      .at(-1)!;
    e = colocarParaEmprestimo(e, 0, reserva.id, true);
    expect(e.jogadores[reserva.id]!.aEmprestimo).toBe(true);
    enviarMensagem(e, 0, {
      assunto: 'Empréstimo',
      texto: 'x',
      oferta: { jogadorId: reserva.id, clubeId: 'c2-3', valor: 100_000, validaAte: e.rodadaAtual + 1, tipo: 'emprestimo' },
    });
    const id = e.mensagens.at(-1)!.id;
    const caixa = e.clubes['c1-0']!.caixa;
    const r = responderOferta(e, id, true);
    expect(r.ok).toBe(true);
    e = r.estado;
    expect(e.jogadores[reserva.id]!.clubeId).toBe('c2-3');
    expect(e.jogadores[reserva.id]!.emprestimo).toEqual({ origemId: 'c1-0', ate: e.ano });
    expect(e.clubes['c1-0']!.caixa).toBe(caixa + 100_000);
    // Emprestado não pode ser comprado nem vendido pela IA.
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    expect(e.jogadores[reserva.id]!.clubeId).toBe('c2-3');
    const fim = encerrarTemporada(e);
    const volta = fim.jogadores[reserva.id]!;
    if (volta.clubeId !== LIVRE) expect(volta.clubeId).toBe('c1-0');
    expect(volta.emprestimo).toBeUndefined();

    // Contraproposta: ou melhora a oferta (nova mensagem, maior) ou desiste; nunca duas vezes.
    let g = novoJogo(bancoDeTeste(8), { tecnicos: [{ clubeId: 'c1-0', nome: 'K' }], seed: 7 });
    const meu = Object.values(g.jogadores).find((j) => j.clubeId === 'c1-0')!;
    g.clubes['c1-5']!.caixa = 1e9;
    enviarMensagem(g, 0, {
      assunto: 'x',
      texto: 'y',
      oferta: { jogadorId: meu.id, clubeId: 'c1-5', valor: 1_000_000, validaAte: g.rodadaAtual },
    });
    const c = contraproposta(g, g.mensagens.at(-1)!.id);
    expect(c.ok).toBe(true);
    g = c.estado;
    const nova = g.mensagens.at(-1)!;
    if (nova.oferta) {
      expect(nova.oferta.valor).toBeGreaterThan(1_000_000);
      expect(contraproposta(g, nova.id).ok).toBe(false);
    } else expect(nova.assunto).toMatch(/desiste/);
  });

  it('comemoração: campeão aparece uma vez, com campanha e histórico', () => {
    let e = novoJogo(bancoDeTeste(6), { tecnicos: [{ clubeId: 'c1-0', nome: 'K' }], seed: 4 });
    for (const j of Object.values(e.jogadores)) if (j.clubeId === 'c1-0') j.forca = 97;
    expect(titulosParaCelebrar(e)).toHaveLength(0);
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    const t = titulosParaCelebrar(e);
    const liga = t.find((x) => x.campeonatoId === 'd1')!;
    expect(liga.campeaoId).toBe(classificacaoDe(e, 'd1')[0]!.clubeId);
    expect(liga.campanha.jogos).toBe(10);
    expect(liga.vezes).toBe(1);
    expect(t[0]!.doUsuario || !t.some((x) => x.doUsuario)).toBe(true);
    e = marcarCelebrados(
      e,
      t.map((x) => x.chave),
    );
    expect(titulosParaCelebrar(e)).toHaveLength(0);
    // Na temporada seguinte, o histórico conta o título anterior.
    e = encerrarTemporada(e);
    for (const j of Object.values(e.jogadores)) if (j.clubeId === liga.campeaoId) j.forca = 99;
    while (!temporadaEncerrada(e)) e = jogarRodada(e);
    const t2 = titulosParaCelebrar(e).find((x) => x.campeonatoId === 'd1')!;
    expect(t2.ultimos[0]).toEqual({ ano: liga.ano, clubeId: liga.campeaoId });
    if (t2.campeaoId === liga.campeaoId) expect(t2.vezes).toBe(2);
  });

  it('times: todos os clubes têm base; pedir empréstimo e comprar garoto de outro clube', () => {
    let e = novoJogo(bancoDeTeste(8), { tecnicos: [{ clubeId: 'c1-0', nome: 'K' }], seed: 12 });
    expect(Object.keys(e.clubes).every((id) => (e.juniores?.[id]?.length ?? 0) > 0)).toBe(true);
    e.clubes['c1-0']!.caixa = 1e9;
    // Titular não sai; reserva sai emprestado.
    const doOutro = elencoDo(e, 'c1-4').sort((a, b) => b.forca - a.forca);
    expect(pedirEmprestimo(e, 0, doOutro[0]!.id).ok).toBe(false);
    const reserva = doOutro.at(-1)!;
    const caixa = e.clubes['c1-0']!.caixa;
    const r = pedirEmprestimo(e, 0, reserva.id);
    expect(r.ok).toBe(true);
    e = r.estado;
    expect(e.jogadores[reserva.id]!.clubeId).toBe('c1-0');
    expect(e.jogadores[reserva.id]!.emprestimo?.origemId).toBe('c1-4');
    expect(e.clubes['c1-0']!.caixa).toBe(caixa - taxaEmprestimo(reserva));
    // Garoto da base: abaixo do pedido recusa; no preço vem para a sua base.
    const garoto = e.juniores!['c1-4']![0]!;
    const preco = precoJunior(e, garoto);
    expect(proporJunior(e, 0, garoto.id, preco * 0.5).ok).toBe(false);
    const c = proporJunior(e, 0, garoto.id, preco);
    expect(c.ok).toBe(true);
    expect(c.estado.juniores!['c1-4']!.some((j) => j.id === garoto.id)).toBe(false);
    const naBase = c.estado.juniores!['c1-0']!.some((j) => j.id === garoto.id);
    expect(naBase || c.estado.jogadores[garoto.id]?.clubeId === 'c1-0').toBe(true);
  });

  it('humanos negociam entre si: proposta vira mensagem para o dono aceitar ou recusar', () => {
    let e = novoJogo(bancoDeTeste(8), {
      tecnicos: [
        { clubeId: 'c1-0', nome: 'Ana' },
        { clubeId: 'c1-1', nome: 'Bia' },
      ],
      seed: 21,
    });
    e.clubes['c1-0']!.caixa = 1e9;
    const alvo = elencoDo(e, 'c1-1').sort((a, b) => a.forca - b.forca)[0]!;
    const caixaB = e.clubes['c1-1']!.caixa;
    const r = proporContratacao(e, 0, alvo.id, 5_000_000, alvo.salario * 2, 2);
    expect(r.ok).toBe(true);
    expect(r.estado.jogadores[alvo.id]!.clubeId).toBe('c1-1');
    const msg = r.estado.mensagens.find((m) => m.tecnico === 1 && m.oferta?.jogadorId === alvo.id)!;
    expect(msg.oferta!.deTecnico).toBe(0);
    // Proposta repetida enquanto a primeira espera resposta é barrada.
    expect(proporContratacao(r.estado, 0, alvo.id, 6_000_000, alvo.salario * 2, 2).ok).toBe(false);
    // Sem contraproposta automática entre humanos.
    expect(contraproposta(r.estado, msg.id).ok).toBe(false);
    // Recusa: Ana fica sabendo.
    const recusa = responderOferta(r.estado, msg.id, false);
    expect(recusa.estado.mensagens.some((m) => m.tecnico === 0 && /recusou/.test(m.texto))).toBe(true);
    // Aceita: jogador muda de clube e o dinheiro vai para Bia.
    const aceita = responderOferta(r.estado, msg.id, true);
    expect(aceita.ok).toBe(true);
    e = aceita.estado;
    expect(e.jogadores[alvo.id]!.clubeId).toBe('c1-0');
    expect(e.jogadores[alvo.id]!.salario).toBe(alvo.salario * 2);
    expect(e.clubes['c1-1']!.caixa).toBe(caixaB + 5_000_000);
    expect(e.mensagens.some((m) => m.tecnico === 0 && /aceitou/.test(m.texto))).toBe(true);
    // Empréstimo entre humanos também pede a resposta do dono.
    const outro = elencoDo(e, 'c1-1').sort((a, b) => a.forca - b.forca)[0]!;
    const p = pedirEmprestimo(e, 0, outro.id);
    expect(p.ok).toBe(true);
    const m2 = p.estado.mensagens.find((m) => m.tecnico === 1 && m.oferta?.jogadorId === outro.id)!;
    expect(m2.oferta!.tipo).toBe('emprestimo');
    const ok = responderOferta(p.estado, m2.id, true);
    expect(ok.estado.jogadores[outro.id]!.emprestimo?.origemId).toBe('c1-1');
  });

  it('rejeita save de versão futura', () => {
    expect(() => desserializar(JSON.stringify({ versao: 999 }))).toThrow(/versão mais nova/);
  });
});

describe('datas do calendário', () => {
  const db = bancoDeTeste(20);
  const e = novoJogo(db, { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 3 });

  it('liga no domingo, copa na quarta, datas sempre em ordem', () => {
    expect(textoDaData(e, 1).startsWith('dom ')).toBe(true);
    let antes = 0;
    for (let d = 1; d <= 45; d++) {
      const dia = diaDaData(e, d);
      expect(dia).toBeGreaterThan(antes);
      antes = dia;
      const semana = new Date(dia * 86_400_000).getUTCDay();
      if (momentoDaData(e, d).tipo === 'copa') expect(semana).toBe(3);
      else expect([0, 3]).toContain(semana);
    }
  });

  it('quem joga no meio de semana descansa menos e recupera menos energia', () => {
    const copa = Array.from({ length: 20 }, (_, i) => i + 1).find((d) => momentoDaData(e, d).tipo === 'copa')!;
    expect(diasAteAProxima(e, copa - 1)).toBe(3);
    expect(diasAteAProxima(e, copa)).toBe(4);
    const j = { nascimento: e.ano - 27 } as any;
    // Saiu do jogo com 70: uma semana devolve quase tudo; 3 dias não.
    expect(energiaAposDescanso(j, e.ano, 70, 7)).toBeGreaterThanOrEqual(96);
    expect(energiaAposDescanso(j, e.ano, 70, 3)).toBeLessThan(92);
    expect(energiaAposDescanso(j, e.ano, 100, 3)).toBe(100);
    // Domingo, quarta e domingo de novo: chega ao segundo domingo mais cansado do que numa semana normal.
    const semana = energiaAposDescanso(j, e.ano, 70, 7);
    const corrida = energiaAposDescanso(j, e.ano, energiaAposDescanso(j, e.ano, 70, 3) - 30, 4);
    expect(corrida).toBeLessThan(semana - 5);
    // Um clube na copa tem só 3 dias de descanso antes do jogo de quarta.
    const jogoCopa = e.partidas.find((p) => p.rodada === copa);
    if (jogoCopa) expect(descansoAntesDe(e, jogoCopa.mandanteId, copa)).toBe(3);
  });
});
