import { describe, expect, it } from 'vitest';
import {
  adicionarTecnico,
  eventosDaIA,
  noticiaDeRecusa,
  rankingDeTecnicos,
  responderConvite,
  convitesDaRodada,
  alterarEscalacao,
  contraproposta,
  ladoDe,
  avancarMinuto,
  dividirRodada,
  finalizarRodada,
  iniciarRodada,
  juntarRodada,
  campeaoDe,
  chegouHaPouco,
  confrontosFinais,
  definirEscalacao,
  encerrarTemporada,
  escalarAutomatico,
  fatorMando,
  forcaDoTime,
  gerarElenco,
  jogarRodada,
  LIVRE,
  novoJogo,
  precoPedido,
  promovidosDe,
  proporContratacao,
  responderEvento,
  responderMulta,
  enviarMensagem,
  salarioPedido,
  tabelaDoGrupo,
  temporadaEncerrada,
  Rng,
  cobrarPenalti,
  fecharHistoriaDaTemporada,
  gramadoDaPartida,
  posicoesDa,
  posicoesValidas,
  simularAteOFim,
  timeDaRodada,
  datasJogadas,
  titulosReais,
  type BancoDeDados,
  type ClubeBase,
  type EstadoJogo,
  type Jogador,
} from '../src';

function banco(): BancoDeDados {
  const rng = new Rng(3);
  let seq = 1;
  const clubes: ClubeBase[] = [];
  const jogadores: Jogador[] = [];
  const divs = [
    { nivel: 1, n: 8, acessos: 0, rebaixamentos: 4 },
    { nivel: 2, n: 8, acessos: 4, rebaixamentos: 4, faseFinal: 'playoff' as const },
    { nivel: 3, n: 10, acessos: 4, rebaixamentos: 0, turnoUnico: true, faseFinal: 'grupos' as const },
  ];
  const campeonatos = divs.map(({ n, ...d }) => {
    const ids = Array.from({ length: n }, (_, i) => `c${d.nivel}-${i}`);
    for (const id of ids) {
      const reputacao = 80 - d.nivel * 12;
      clubes.push({
        id,
        nome: id,
        sigla: id,
        cidade: 'X',
        estadio: 'Y',
        capacidade: 20000,
        reputacao,
        cores: ['#000', '#fff'],
        caixa: 5e7,
      });
      jogadores.push(...gerarElenco(rng, id, reputacao, 2026, () => `j${seq++}`));
    }
    return { id: `d${d.nivel}`, nome: `Div ${d.nivel}`, clubeIds: ids, ...d };
  });
  return { ano: 2026, clubes, jogadores, campeonatos };
}

const jogarTudo = (e: EstadoJogo) => {
  while (!temporadaEncerrada(e)) e = jogarRodada(e);
  return e;
};

describe('fase final das Séries B e C', () => {
  const inicio = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 9 });
  const fim = jogarTudo(inicio);

  it('Série B: 3º x 6º e 4º x 5º em ida e volta; sobem 1º, 2º e os vencedores', () => {
    const b = fim.campeonatos.find((c) => c.id === 'd2')!;
    const conf = confrontosFinais(fim, b, 'playoff');
    expect(conf).toHaveLength(2);
    for (const c of conf) {
      expect(c.jogos).toHaveLength(2);
      expect(c.jogos.every((p) => p.golsMandante !== null)).toBe(true);
      expect(c.vencedorId === c.a || c.vencedorId === c.b).toBe(true);
      // A volta é na casa de quem fez a melhor campanha.
      expect(c.jogos[1]!.mandanteId).toBe(c.a);
    }
    const sobem = promovidosDe(fim, b);
    expect(sobem).toHaveLength(4);
    expect(new Set(sobem).size).toBe(4);
    // Os jogos do playoff não entram na tabela dos pontos corridos.
    expect(fim.partidas.filter((p) => p.campeonatoId === 'd2').every((p) => !p.fase)).toBe(true);
  });

  it('Série C: dois grupos de 4 com 6 rodadas, final entre os líderes e 2 de cada grupo sobem', () => {
    const c = fim.campeonatos.find((x) => x.id === 'd3')!;
    const grupos = fim.partidas.filter((p) => p.campeonatoId === 'd3:final' && p.fase?.tipo === 'grupo');
    expect(grupos).toHaveLength(24);
    const final = confrontosFinais(fim, c, 'final')[0]!;
    expect(final.jogos).toHaveLength(2);
    const lideres = [tabelaDoGrupo(fim, c, 0)[0]!.clubeId, tabelaDoGrupo(fim, c, 1)[0]!.clubeId];
    expect(lideres.sort()).toEqual([final.a, final.b].sort());
    expect(campeaoDe(fim, c)).toBe(final.vencedorId);
    const sobem = promovidosDe(fim, c);
    expect(sobem).toHaveLength(4);
    expect(sobem).toContain(lideres[0]);
  });

  it('no fim da temporada sobem os definidos na fase final', () => {
    const b = fim.campeonatos.find((c) => c.id === 'd2')!;
    const c = fim.campeonatos.find((x) => x.id === 'd3')!;
    const sobemB = promovidosDe(fim, b);
    const sobemC = promovidosDe(fim, c);
    const prox = encerrarTemporada(fim);
    for (const id of sobemB) expect(prox.campeonatos.find((x) => x.id === 'd1')!.clubeIds).toContain(id);
    for (const id of sobemC) expect(prox.campeonatos.find((x) => x.id === 'd2')!.clubeIds).toContain(id);
    expect(prox.historico.find((h) => h.campeonatoId === 'd3')!.campeaoId).toBe(campeaoDe(fim, c));
  });
});

describe('mercado e vestiário', () => {
  const base = () => novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 4 });

  it('o jogador mais valioso de um clube custa mais do dobro do valor', () => {
    const e = base();
    const elenco = Object.values(e.jogadores)
      .filter((j) => j.clubeId === 'c1-3')
      .sort((a, b) => b.valor - a.valor);
    expect(precoPedido(e, elenco[0]!)).toBeGreaterThanOrEqual(elenco[0]!.valor * 2.2);
    expect(precoPedido(e, elenco[0]!) / elenco[0]!.valor).toBeGreaterThan(precoPedido(e, elenco.at(-1)!) / elenco.at(-1)!.valor);
  });

  it('quem foi contratado fica ao menos um ano no clube', () => {
    let e = base();
    const alvo = Object.values(e.jogadores)
      .filter((j) => j.clubeId === 'c2-1')
      .sort((a, b) => a.valor - b.valor)[0]!;
    const r = proporContratacao(e, 0, alvo.id, precoPedido(e, alvo), salarioPedido(e, alvo, 'c1-0'), 3);
    expect(r.ok).toBe(true);
    e = r.estado;
    expect(chegouHaPouco(e, e.jogadores[alvo.id]!)).toBe(true);
    // Ninguém mais consegue tirá-lo antes de um ano.
    e = { ...e, tecnicos: [...e.tecnicos, { nome: 'B', clubeId: 'c1-1', demissao: null }] };
    const r2 = proporContratacao(e, 1, alvo.id, 1e8, 1e6, 3);
    expect(r2.ok).toBe(false);
    expect(r2.texto).toMatch(/menos de um ano/);
  });

  it('proposta recusada vira notícia de negociação', () => {
    const e = base();
    const alvo = Object.values(e.jogadores).find((j) => j.clubeId === 'c1-4')!;
    const r = proporContratacao(e, 0, alvo.id, 1000, 1000, 1);
    expect(r.ok).toBe(false);
    expect(r.estado.noticias.at(-1)!.tipo).toBe('negociacao');
  });

  it('renovação: quem foi mal aceita ganhar menos; quem foi bem pede mais, sem exagero', () => {
    const e = base();
    const j = Object.values(e.jogadores).find((x) => x.clubeId === 'c1-0' && x.salario > 20000)!;
    const com = (nota: number): Jogador => ({
      ...j,
      estatisticas: { ...j.estatisticas, temporada: { ...j.estatisticas.temporada, jogos: 20, somaNotas: nota * 20 } },
    });
    const mal = salarioPedido(e, com(6.1), 'c1-0');
    const bem = salarioPedido(e, com(7.3), 'c1-0');
    expect(mal).toBeLessThan(j.salario);
    expect(bem).toBeGreaterThan(j.salario);
    expect(bem).toBeLessThan(j.salario * 1.5);
  });

  it('perdoar expulsão grave irrita a torcida', () => {
    let e = base();
    const j = Object.values(e.jogadores).find((x) => x.clubeId === 'c1-0')!;
    enviarMensagem(e, 0, { assunto: 'x', texto: 'y', multa: { jogadorId: j.id, valor: 1000 } });
    const id = e.mensagens.at(-1)!.id;
    const antes = e.clubes['c1-0']!.torcida;
    e = responderMulta(e, id, false).estado;
    expect(e.clubes['c1-0']!.torcida).toBeLessThan(antes);
  });

  it('acontecimento com escolha: liberar o jogador tira-o do próximo jogo', () => {
    let e = base();
    const j = Object.values(e.jogadores).find((x) => x.clubeId === 'c1-0' && x.posicao === 'ATA')!;
    enviarMensagem(e, 0, {
      assunto: 'x',
      texto: 'y',
      evento: {
        tipo: 'esposa-gravida',
        jogadorId: j.id,
        opcoes: [
          { id: 'liberar', nome: 'Liberar' },
          { id: 'negar', nome: 'Negar' },
        ],
      },
    });
    const id = e.mensagens.at(-1)!.id;
    const r = responderEvento(e, id, 'liberar');
    expect(r.ok).toBe(true);
    e = r.estado;
    expect(e.jogadores[j.id]!.ausencia).toBe(1);
    const esc = escalarAutomatico(
      Object.values(e.jogadores).filter((x) => x.clubeId === 'c1-0'),
      '4-4-2',
    );
    expect(esc.titulares).not.toContain(j.id);
    expect(responderEvento(e, id, 'negar').ok).toBe(false);
  });
});

describe('escalação: posições, capitão e mando', () => {
  const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'T' }], seed: 6 });
  const elenco = Object.values(e.jogadores).filter((j) => j.clubeId === 'c1-0');

  it('escalação automática escolhe capitão e cobradores entre os titulares', () => {
    const esc = escalarAutomatico(elenco, '4-4-2');
    for (const f of [esc.capitao, esc.cobradorFalta, esc.cobradorEscanteio, esc.cobradorPenalti])
      expect(esc.titulares).toContain(f);
    expect(forcaDoTime(esc, e.jogadores).geral).toBeGreaterThan(forcaDoTime({ ...esc, capitao: undefined }, e.jogadores).geral);
  });

  it('dá para mudar a posição de uma vaga, só para as posições vizinhas', () => {
    const esc = escalarAutomatico(elenco, '4-4-2');
    const posicoes = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'MEI', 'ATA', 'ATA'] as const;
    expect(() => definirEscalacao(e, 'c1-0', { ...esc, posicoes: [...posicoes] })).not.toThrow();
    const errada = [...posicoes];
    errada[0] = 'ATA';
    expect(() => definirEscalacao(e, 'c1-0', { ...esc, posicoes: errada })).toThrow();
  });

  it('casa cheia empurra o mandante; estádio vazio quase não pesa', () => {
    expect(fatorMando(1, true)).toBeGreaterThan(fatorMando(0.3, true));
    expect(fatorMando(1, false)).toBeLessThan(fatorMando(0.3, false));
    expect(fatorMando(0, true)).toBe(1);
  });

  it('jogador livre não tem trava de um ano', () => {
    const livre = Object.values(e.jogadores).find((j) => j.clubeId === LIVRE)!;
    expect(chegouHaPouco(e, livre)).toBe(false);
  });
});

describe('online: relógio por jogo e técnico novo', () => {
  it('divide a rodada em grupos, cada um anda sozinho e junta no fim', () => {
    let e = novoJogo(banco(), {
      tecnicos: [
        { clubeId: 'c1-0', nome: 'A' },
        { clubeId: 'c2-0', nome: 'B' },
      ],
      seed: 5,
    });
    const ao = iniciarRodada(e, { usuarioIds: ['c1-0', 'c2-0'] });
    const grupos = dividirRodada(ao);
    expect(grupos).toHaveLength(2);
    expect(grupos.flatMap((g) => g.partidas)).toHaveLength(ao.partidas.length);
    // O grupo 2 anda até o fim enquanto o 1 fica parado no começo.
    while (grupos[1]!.fase !== 'fim') avancarMinuto(grupos[1]!, e);
    expect(grupos[0]!.fase).toBe('pre');
    while (grupos[0]!.fase !== 'fim') avancarMinuto(grupos[0]!, e);
    const junto = juntarRodada(grupos);
    expect(junto.fase).toBe('fim');
    e = finalizarRodada(e, junto);
    expect(e.partidas.filter((p) => p.rodada === ao.rodada).every((p) => p.golsMandante !== null)).toBe(true);
  });

  it('um amigo entra no meio do jogo com um clube sem técnico humano', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 6 });
    e = jogarRodada(e);
    const r = adicionarTecnico(e, 'Novo', 'c2-3');
    expect(r.indice).toBe(1);
    expect(r.estado.tecnicos[1]!.clubeId).toBe('c2-3');
    expect(r.estado.clubes['c2-3']!.tecnico).toBe('Novo');
    expect(() => adicionarTecnico(r.estado, 'Outro', 'c1-0')).toThrow();
  });
});

describe('correções de 11/12', () => {
  it('expulso sai de campo mesmo se a tela mandar a escalação antiga', () => {
    const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 7 });
    const ao = iniciarRodada(e, { usuarioIds: ['c1-0'] });
    const l = ladoDe(ao, 'c1-0')!;
    const antiga = structuredClone(l.esc);
    // Segundo amarelo: o jogador sai da vaga e o time fica com 10.
    const expulso = l.esc.titulares[5]!;
    l.esc.titulares[5] = '';
    l.sairam.push(expulso);
    l.expulsos.push(expulso);
    const r = alterarEscalacao(ao, e, 'c1-0', antiga);
    expect(r.ok).toBe(true);
    expect(l.esc.titulares).not.toContain(expulso);
    expect(l.esc.titulares.filter(Boolean)).toHaveLength(10);
  });

  it('pedir mais num empréstimo sempre aumenta a taxa ou encerra a conversa', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 8 });
    const j = Object.values(e.jogadores).find((x) => x.clubeId === 'c1-0')!;
    for (let k = 0; k < 20; k++) {
      enviarMensagem(e, 0, {
        assunto: 'Pedido de empréstimo',
        texto: '',
        oferta: { jogadorId: j.id, clubeId: 'c1-3', valor: 10_000, validaAte: e.rodadaAtual + 1, tipo: 'emprestimo' },
      });
      const id = e.mensagens[e.mensagens.length - 1]!.id;
      const r = contraproposta(e, id);
      expect(r.ok).toBe(true);
      const nova = r.estado.mensagens.find((m) => m.id > id && m.oferta);
      if (nova) expect(nova.oferta!.valor).toBeGreaterThan(10_000);
      e = r.estado;
    }
  });

  it('proposta final sem resposta expira e o clube avisa que desistiu', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 9 });
    const j = Object.values(e.jogadores).find((x) => x.clubeId === 'c1-0')!;
    enviarMensagem(e, 0, {
      assunto: 'Nova proposta',
      texto: '',
      oferta: { jogadorId: j.id, clubeId: 'c1-3', valor: 20_000, validaAte: e.rodadaAtual, tipo: 'emprestimo', contra: true },
    });
    const id = e.mensagens[e.mensagens.length - 1]!.id;
    e = jogarRodada(e);
    expect(e.mensagens.find((m) => m.id === id)!.respondida).toBe('expirada');
    expect(e.mensagens.some((m) => m.assunto.includes('desiste'))).toBe(true);
  });

  it('o jogo começa avisando até quando a janela fica aberta', () => {
    const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 10 });
    const aviso = e.mensagens.find((m) => m.assunto === 'Janela de transferências aberta');
    expect(aviso?.texto).toMatch(/aberta até \w{3} \d\d\/\d\d/);
  });
});

describe('balanceamento e bastidores', () => {
  it('técnico estreia com 80% e o ranking soma pontos a cada rodada', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 11 });
    expect(e.clubes['c1-0']!.torcida).toBe(80);
    expect(e.clubes['c1-0']!.diretoria).toBe(80);
    e = jogarRodada(e);
    const r = rankingDeTecnicos(e);
    expect(r.length).toBeGreaterThan(10);
    expect(r[0]!.pontos).toBeGreaterThan(0);
    expect(r.find((x) => x.nome === 'A')!.jogos).toBe(1);
  });

  it('convite aceito: assume o clube novo com 100% de confiança e o antigo ganha outro técnico', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c2-0', nome: 'A' }], seed: 12 });
    for (let k = 0; k < 6; k++) e = jogarRodada(e);
    enviarMensagem(e, 0, { assunto: 'Convite', texto: '', convite: { clubeId: 'c1-2', validaAte: e.rodadaAtual + 1 } });
    const id = e.mensagens[e.mensagens.length - 1]!.id;
    const r = responderConvite(e, id, true);
    expect(r.ok).toBe(true);
    expect(r.estado.tecnicos[0]!.clubeId).toBe('c1-2');
    expect(r.estado.clubes['c1-2']!.torcida).toBe(100);
    expect(r.estado.clubes['c1-2']!.diretoria).toBe(100);
    expect(r.estado.clubes['c2-0']!.tecnico).not.toBe('A');
    expect(responderConvite(r.estado, id, true).ok).toBe(false);
  });

  it('técnico em boa fase acaba recebendo convite de clube maior', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c2-0', nome: 'A' }], seed: 13 });
    for (let k = 0; k < 6; k++) e = jogarRodada(e);
    const t = { ...e };
    // Força a boa fase: lidera e a torcida está feliz.
    t.clubes['c2-0']!.torcida = 90;
    let recebeu = false;
    for (let s = 0; s < 200 && !recebeu; s++) {
      const x = structuredClone(t);
      const pos = x.partidas.filter((p) => p.campeonatoId === 'd2' && p.golsMandante !== null);
      for (const p of pos) if (p.mandanteId === 'c2-0') [p.golsMandante, p.golsVisitante] = [5, 0];
      for (const p of pos) if (p.visitanteId === 'c2-0') [p.golsMandante, p.golsVisitante] = [0, 5];
      convitesDaRodada(x, new Rng(s));
      recebeu = x.mensagens.some((m) => m.convite);
    }
    expect(recebeu).toBe(true);
  });

  it('a IA também tem acontecimentos, e escândalos viram notícia', () => {
    const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 14 });
    const rng = new Rng(1);
    const antes = e.noticias.length;
    for (let k = 0; k < 300; k++) eventosDaIA(e, rng);
    const novas = e.noticias.slice(antes);
    expect(novas.some((n) => n.tipo === 'escandalo')).toBe(true);
    expect(novas.every((n) => !n.clubeIds.includes('c1-0'))).toBe(true);
  });

  it('notícias de negociação recusada variam o texto', () => {
    const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 15 });
    const js = Object.values(e.jogadores)
      .filter((j) => j.clubeId === 'c1-1')
      .slice(0, 8);
    for (const j of js) noticiaDeRecusa(e, 'c1-2', j, 1_000_000);
    const textos = e.noticias.filter((n) => n.tipo === 'negociacao').map((n) => n.texto.slice(0, 25));
    expect(new Set(textos).size).toBeGreaterThan(1);
  });
});

describe('pênalti, táticas, posições livres e história', () => {
  it('pênalti do time controlado espera o técnico escolher o batedor', () => {
    const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 21 });
    const ao = iniciarRodada(e, { usuarioIds: ['c1-0'] });
    avancarMinuto(ao, e);
    const p = ao.partidas.find((x) => x.mandante.clubeId === 'c1-0' || x.visitante.clubeId === 'c1-0')!;
    const lado = ladoDe(ao, 'c1-0')!;
    p.penaltiPendente = { clubeId: 'c1-0', minuto: 2, quando: "2'" };
    ao.paradas.push({ motivo: 'penalti', clubeId: 'c1-0', jogadorId: '' });
    const batedor = lado.esc.titulares[9]!;
    const golsAntes = lado.gols;
    const r = cobrarPenalti(ao, e, 'c1-0', batedor);
    expect(r.ok).toBe(true);
    expect(p.penaltiPendente).toBeUndefined();
    expect(ao.paradas.some((x) => x.motivo === 'penalti')).toBe(false);
    expect(p.ultimoPenalti!.batedorId).toBe(batedor);
    expect(p.ultimoPenalti!.preparo).toContain(e.jogadores[batedor]!.nome);
    expect(lado.gols).toBe(golsAntes + (p.ultimoPenalti!.gol ? 1 : 0));
    expect(cobrarPenalti(ao, e, 'c1-0', batedor).ok).toBe(false);
  });

  it('pênalti esquecido é cobrado sozinho no minuto seguinte, e acontecem pênaltis nos jogos', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 22 });
    const ao = iniciarRodada(e, { usuarioIds: ['c1-0'] });
    avancarMinuto(ao, e);
    const p = ao.partidas[0]!;
    p.penaltiPendente = { clubeId: p.mandante.clubeId, minuto: 1, quando: "1'" };
    avancarMinuto(ao, e);
    expect(p.penaltiPendente).toBeUndefined();
    expect(p.ultimoPenalti?.n).toBeGreaterThanOrEqual(1);
    let pens = 0;
    for (let k = 0; k < 6; k++) {
      const r = iniciarRodada(e, {});
      simularAteOFim(r, e);
      pens += r.partidas.reduce((s, x) => s + (x.ultimoPenalti?.n ?? 0), 0);
      e = finalizarRodada(e, r);
    }
    expect(pens).toBeGreaterThan(0);
  });

  it('posições livres: as vagas definem as posições e precisam ter o goleiro no gol', () => {
    const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 23 });
    const esc = { ...e.escalacoes['c1-0']! };
    const vagas = ['G', 'LD', 'ZAE', 'ZAD', 'LE', 'VOC', 'MOE', 'MOD', 'SAC', 'PTE', 'ATC'];
    expect(posicoesDa({ ...esc, vagas })).toEqual(['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MC', 'MEI', 'PE', 'ATA']);
    expect(posicoesValidas({ ...esc, vagas })).toBe(true);
    expect(posicoesValidas({ ...esc, vagas: ['LD', 'G', ...vagas.slice(2)] })).toBe(false);
    expect(posicoesValidas({ ...esc, vagas: [...vagas.slice(0, 10), 'LD'] })).toBe(false);
    const r = definirEscalacao(e, 'c1-0', { ...esc, vagas, marcacao: 'pesada', foco: 'laterais' });
    expect(r.escalacoes['c1-0']!.vagas).toEqual(vagas);
    expect(r.escalacoes['c1-0']!.marcacao).toBe('pesada');
  });

  it('o gramado é fixo por jogo e varia entre os jogos', () => {
    const e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 24 });
    const g = e.partidas.map((p) => gramadoDaPartida(e, p));
    expect(e.partidas.map((p) => gramadoDaPartida(e, p))).toEqual(g);
    expect(new Set(g)).toEqual(new Set(['bom', 'medio', 'ruim']));
    const ao = iniciarRodada(e, {});
    expect(ao.partidas[0]!.gramado).toBe(gramadoDaPartida(e, e.partidas.find((p) => p.id === ao.partidas[0]!.partidaId)!));
  });

  it('história: time da rodada, e a Bola de Ouro vira estrela', () => {
    let e = novoJogo(banco(), { tecnicos: [{ clubeId: 'c1-0', nome: 'A' }], seed: 25 });
    for (let k = 0; k < 5; k++) e = jogarRodada(e);
    const datas = datasJogadas(e);
    expect(datas.length).toBeGreaterThan(0);
    expect(timeDaRodada(e, datas[0]!).length).toBe(11);
    fecharHistoriaDaTemporada(e);
    const b = e.temporadas![0]!.bolaDeOuro!;
    expect(b).toBeDefined();
    expect(e.jogadores[b.jogadorId]!.forca).toBeGreaterThanOrEqual(80);
    expect(e.noticias.some((n) => n.tipo === 'premio')).toBe(true);
    expect(e.temporadas![0]!.timeDoAno.length).toBe(11);
  });

  it('títulos reais de Brasileirão e Copa do Brasil entram na sala de troféus', () => {
    const t = titulosReais({ clubes: { flamengo: {}, palmeiras: {} } as never, historico: [] });
    const conta = (c: string, id: string) => t.filter((x) => x.campeaoId === c && x.campeonatoId === id).length;
    expect(conta('flamengo', 'serie-a')).toBe(9);
    expect(conta('palmeiras', 'serie-a')).toBe(12);
    expect(conta('palmeiras', 'copa-do-brasil')).toBe(5);
    expect(t.every((x) => ['flamengo', 'palmeiras'].includes(x.campeaoId))).toBe(true);
  });
});
