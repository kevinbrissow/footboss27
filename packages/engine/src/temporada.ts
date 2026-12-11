import { fecharHistoriaDaTemporada } from './historia';
import { mensagensDaRodada, suspensaoDaExpulsao } from './vestiario';
import { eventosAleatorios, eventosDaIA } from './eventos';
import { bastidoresDaRodada, bastidoresDaTemporada } from './bastidores';
import { CONFIANCA_ESTREIA, pontuarRodada, renovarRanking } from './ranking';
import { convitesDaRodada, pontuarTemporada } from './tecnicos';
import { avancarFaseFinal, campeaoDe, confrontosFinais, faseFinalDe, promovidosDe, tabelaDoGrupo } from './fasefinal';
import { financasDaData, premiacaoDosCampeonatos } from './financas';
import { acertarPatrocinios, ofertasDePatrocinio, prazoDosPatrocinios } from './patrocinio';
import { avisoInicialDaJanela, devolverEmprestados, encerrarContratos, enviarMensagem, LIVRE, mercadoDaRodada } from './mercado';
import { ENERGIA_CHEIA, energiaAposDescanso } from './energia';
import { diasAteAProxima } from './datas';
import { calcularNotas } from './notas';
import { gerarCalendario } from './calendario';
import { avancarObras, revelarJuniores, temporadaDaBase } from './clube';
import { avancarCopa, dataDaRodada, gerarCopa } from './copa';
import { calcularClassificacao } from './classificacao';
import { escalarAutomatico, FOCOS, MARCACOES, MAX_RESERVAS, posicoesValidas } from './escalacao';
import {
  COMPOSICAO_ELENCO,
  forcaMediaPorReputacao,
  gerarJogador,
  gerarNomePessoa,
  limitar,
  salarioPara,
  valorDeMercado,
} from './gerador';
import {
  atualizarConfianca,
  CONFIANCA_INICIAL,
  metaDaDiretoria,
  confiancaFimDeTemporada,
  gerarPropostas,
  renovarConfianca,
  verificarDemissoes,
} from './confianca';
import {
  lideresAtuais,
  marco,
  movimentarMercado,
  publicar,
  noticiasDaRodada,
  noticiasFimDeTemporada,
  type LesaoRodada,
} from './noticias';
import { Rng } from './rng';
import { iniciarRodada, simularAteOFim, type RodadaAoVivo } from './partida';
import {
  estatisticasZeradas,
  type BancoDeDados,
  type Escalacao,
  type EstadoJogo,
  type Estatisticas,
  type Jogador,
  type Partida,
  type Posicao,
} from './tipos';

export const VERSAO_ESTADO = 6;

export interface OpcoesNovoJogo {
  /** Um técnico por jogador humano, cada um num clube diferente. */
  tecnicos: { nome: string; clubeId: string }[];
  seed?: number;
}

export function novoJogo(db: BancoDeDados, opcoes: OpcoesNovoJogo): EstadoJogo {
  if (opcoes.tecnicos.length === 0) throw new Error('Informe ao menos um técnico');
  for (const t of opcoes.tecnicos) {
    if (!db.clubes.some((c) => c.id === t.clubeId)) throw new Error(`Clube inexistente: ${t.clubeId}`);
    if (!t.nome.trim()) throw new Error('Todo técnico precisa de um nome');
  }
  if (new Set(opcoes.tecnicos.map((t) => t.clubeId)).size !== opcoes.tecnicos.length) {
    throw new Error('Dois técnicos não podem treinar o mesmo clube');
  }
  const humano = new Map(opcoes.tecnicos.map((t) => [t.clubeId, t.nome.trim()]));
  const rng = new Rng(opcoes.seed ?? Date.now());
  const estado: EstadoJogo = {
    versao: VERSAO_ESTADO,
    ano: db.ano,
    seqId: db.jogadores.length + 1,
    rodadaAtual: 1,
    rng: 0,
    tecnicos: opcoes.tecnicos.map((t) => ({ nome: t.nome.trim(), clubeId: t.clubeId, demissao: null })),
    clubes: Object.fromEntries(
      db.clubes.map((c) => [
        c.id,
        {
          ...structuredClone(c),
          tecnico: humano.get(c.id) ?? c.tecnico ?? gerarNomePessoa(rng),
          tecnicoDesde: marco(db.ano, 0),
          // O técnico humano estreia com crédito: 80% de torcida e de diretoria.
          torcida: humano.has(c.id) ? CONFIANCA_ESTREIA : (c.torcida ?? CONFIANCA_INICIAL.torcida),
          diretoria: humano.has(c.id) ? CONFIANCA_ESTREIA : (c.diretoria ?? CONFIANCA_INICIAL.diretoria),
        },
      ]),
    ),
    jogadores: Object.fromEntries(db.jogadores.map((j) => [j.id, structuredClone(j)])),
    campeonatos: structuredClone(db.campeonatos),
    partidas: [],
    escalacoes: {},
    historico: [],
    noticias: [],
    seqNoticia: 1,
    mensagens: [],
    seqMensagem: 1,
  };
  gerarLivres(estado, rng, 80);
  revelarJuniores(estado, rng, 6);
  iniciarTemporada(estado, rng);
  estado.tecnicos.forEach((t, i) => {
    const c = estado.clubes[t.clubeId]!;
    enviarMensagem(estado, i, {
      assunto: `Bem-vindo ${c.feminino ? 'à' : 'ao'} ${c.nome}`,
      texto: `Olá, ${t.nome}! Aqui você recebe as mensagens da diretoria: propostas pelos seus jogadores, contratos terminando e outros avisos. Boa sorte e muitas vitórias!`,
    });
  });
  avisoInicialDaJanela(estado);
  noticiaInicioDeTemporada(estado);
  bastidoresDaTemporada(estado, rng);
  // Cada técnico humano assume o lugar de alguém: a imprensa anuncia a chegada.
  for (const t of estado.tecnicos) {
    const c = estado.clubes[t.clubeId]!;
    const anterior = db.clubes.find((x) => x.id === c.id)?.tecnico;
    const meta = metaDaDiretoria(estado, c.id);
    publicar(estado, {
      tipo: 'novo-tecnico',
      clubeIds: [c.id],
      titulo: `${t.nome} é o novo técnico ${c.feminino ? 'da' : 'do'} ${c.nome}`,
      texto: `${anterior && anterior !== t.nome ? `Substituto de ${anterior}, o novo comandante` : 'O novo comandante'} chega para a temporada ${estado.ano} com uma meta definida pela diretoria: ${meta ? meta.texto.toLowerCase() : 'fazer uma boa campanha'}. A torcida está na expectativa.`,
    });
  }
  estado.rng = rng.estado;
  return estado;
}

// ---------------------------------------------------------------- consultas

export function elencoDo(estado: EstadoJogo, clubeId: string): Jogador[] {
  return Object.values(estado.jogadores).filter((j) => j.clubeId === clubeId);
}

export function campeonatoDo(estado: EstadoJogo, clubeId: string) {
  return estado.campeonatos.find((c) => c.clubeIds.includes(clubeId));
}

export function totalRodadas(estado: EstadoJogo): number {
  return estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
}

export function temporadaEncerrada(estado: EstadoJogo): boolean {
  return estado.rodadaAtual > totalRodadas(estado);
}

export function partidasDaRodada(estado: EstadoJogo, rodada: number, campeonatoId?: string): Partida[] {
  return estado.partidas.filter((p) => p.rodada === rodada && (!campeonatoId || p.campeonatoId === campeonatoId));
}

export function classificacaoDe(estado: EstadoJogo, campeonatoId: string) {
  const camp = estado.campeonatos.find((c) => c.id === campeonatoId);
  if (!camp) throw new Error(`Campeonato inexistente: ${campeonatoId}`);
  return calcularClassificacao(
    camp.clubeIds,
    estado.partidas.filter((p) => p.campeonatoId === campeonatoId),
  );
}

// ---------------------------------------------------------------- ações

/** Define a escalação de um clube. Lança erro se for inválida. */
export function definirEscalacao(estado: EstadoJogo, clubeId: string, esc: Escalacao): EstadoJogo {
  // Lesionados/suspensos podem ficar salvos: na hora do jogo a vaga é preenchida automaticamente.
  const ids = new Set(elencoDo(estado, clubeId).map((j) => j.id));
  if (esc.titulares.length !== 11 || new Set(esc.titulares).size !== 11 || !esc.titulares.every((id) => ids.has(id))) {
    throw new Error('Escalação inválida');
  }
  const r = esc.reservas;
  if (
    r &&
    (r.length > MAX_RESERVAS || new Set(r).size !== r.length || r.some((id) => !ids.has(id) || esc.titulares.includes(id)))
  ) {
    throw new Error('Banco de reservas inválido');
  }
  if (esc.camisa !== undefined && ![0, 1, 2].includes(esc.camisa)) throw new Error('Camisa inválida');
  if (!posicoesValidas(esc)) throw new Error('Posição inválida para uma das vagas');
  if (esc.marcacao && !MARCACOES[esc.marcacao]) throw new Error('Marcação inválida');
  if (esc.foco && !FOCOS[esc.foco]) throw new Error('Foco de ataque inválido');
  for (const f of [esc.capitao, esc.cobradorFalta, esc.cobradorEscanteio, esc.cobradorPenalti])
    if (f && !ids.has(f)) throw new Error('Capitão ou cobrador inválido');
  return { ...estado, escalacoes: { ...estado.escalacoes, [clubeId]: structuredClone(esc) } };
}

/** Joga a rodada atual de todos os campeonatos, sem pausas. Retorna um novo estado (o original não é alterado). */
export function jogarRodada(anterior: EstadoJogo): EstadoJogo {
  if (temporadaEncerrada(anterior)) throw new Error('Temporada encerrada: chame encerrarTemporada()');
  const ao = iniciarRodada(anterior);
  simularAteOFim(ao, anterior);
  return finalizarRodada(anterior, ao);
}

/**
 * Grava o resultado de uma rodada jogada (ao vivo ou simulada) e roda tudo o
 * que vem depois: punições, finanças, notícias, confiança, demissões e mercado.
 */
export function finalizarRodada(anterior: EstadoJogo, ao: RodadaAoVivo): EstadoJogo {
  if (ao.fase !== 'fim') throw new Error('A rodada ainda está em andamento');
  if (ao.ano !== anterior.ano || ao.rodada !== anterior.rodadaAtual) throw new Error('Rodada ao vivo não corresponde ao jogo');
  const estado = structuredClone(anterior);
  const rng = new Rng(ao.rng);
  const lideresAntes = lideresAtuais(estado);
  const lesoes: LesaoRodada[] = [];
  const punicoes: { jogadorId: string; tipo: 'suspensao' | 'lesao'; rodadas: number }[] = [];

  const jogadas: Partida[] = [];
  const suspensoes = new Map<string, number>();
  for (const pa of ao.partidas) {
    const p = estado.partidas.find((x) => x.id === pa.partidaId)!;
    p.golsMandante = pa.mandante.gols;
    p.golsVisitante = pa.visitante.gols;
    p.publico = pa.publico;
    p.eventos = pa.eventos;
    if (pa.penaltis) p.penaltis = pa.penaltis;
    p.stats = [pa.mandante.stats, pa.visitante.stats];
    p.notas = calcularNotas(pa, estado, rng);
    registrarEstatisticas(estado, p);
    estado.escalacoes[pa.mandante.clubeId] = pa.mandante.escInicial;
    estado.escalacoes[pa.visitante.clubeId] = pa.visitante.escInicial;
    jogadas.push(p);

    for (const e of pa.eventos) {
      const j = estado.jogadores[e.jogadorId];
      if (!j) continue;
      if (e.tipo === 'amarelo') {
        j.amarelos++;
        if (j.amarelos >= 3) {
          j.amarelos = 0;
          punicoes.push({ jogadorId: j.id, tipo: 'suspensao', rodadas: 1 });
        }
      } else if (e.tipo === 'vermelho') {
        const rodadas = suspensaoDaExpulsao(e.motivo, rng);
        suspensoes.set(j.id, rodadas);
        punicoes.push({ jogadorId: j.id, tipo: 'suspensao', rodadas });
      } else if (e.tipo === 'lesao') {
        const rodadas = rng.int(1, 6);
        punicoes.push({ jogadorId: j.id, tipo: 'lesao', rodadas });
        lesoes.push({ jogadorId: j.id, rodadas });
      }
    }
  }

  financasDaData(estado, jogadas);
  avancarCopa(estado);
  noticiasDaFaseFinal(estado, avancarFaseFinal(estado));
  avancarObras(estado);

  // 4) Quem estava fora cumpriu mais uma rodada; depois aplica as novas punições.
  // Suspensão só é cumprida por quem tinha jogo na data (o clube jogou e ele ficou de fora).
  const jogaram = new Set(ao.partidas.flatMap((p) => [p.mandante.clubeId, p.visitante.clubeId]));
  const descanso = diasAteAProxima(estado, estado.rodadaAtual);
  for (const j of Object.values(estado.jogadores)) {
    if (j.suspensao > 0 && jogaram.has(j.clubeId)) j.suspensao--;
    if (j.ausencia && jogaram.has(j.clubeId)) j.ausencia--;
    if (j.lesao > 0) j.lesao--;
    // Energia: termina o jogo como saiu de campo e recupera nos dias até a próxima data
    // (domingo → quarta são só 3 dias: quem joga duas vezes na semana chega cansado).
    const fim = ao.energia[j.id] ?? j.energia ?? ENERGIA_CHEIA;
    j.energia = energiaAposDescanso(j, estado.ano, fim, descanso);
  }
  for (const pu of punicoes) {
    const j = estado.jogadores[pu.jogadorId]!;
    j[pu.tipo] = Math.max(j[pu.tipo], pu.rodadas);
  }

  // 5) Folha salarial: paga em financasDaData, junto com a cota de TV de cada rodada.

  // 6) Fora de campo: notícias, confiança (torcida e diretoria), demissões e mercado da IA.
  const jaDesempregados = estado.tecnicos.filter((t) => t.demissao);
  noticiasDaRodada(estado, lideresAntes, lesoes);
  pontuarRodada(estado, jogadas);
  mensagensDaRodada(estado, jogadas, suspensoes);
  eventosAleatorios(estado, rng);
  eventosDaIA(estado, rng);
  atualizarConfianca(estado);
  verificarDemissoes(estado, rng);
  prazoDosPatrocinios(estado, rng);
  movimentarMercado(estado, rng);
  bastidoresDaRodada(estado, rng);
  convitesDaRodada(estado, rng);
  mercadoDaRodada(estado, rng);
  // Desempregado aguardando: a cada rodada chegam novas propostas.
  for (const t of jaDesempregados) if (t.demissao) t.demissao.propostas = gerarPropostas(estado, rng, t.demissao.clubeId);

  estado.rodadaAtual++;
  estado.rng = rng.estado;
  return estado;
}

/** Fecha a temporada: campeões, acesso/rebaixamento, evolução dos jogadores e novo calendário. */
export function encerrarTemporada(anterior: EstadoJogo): EstadoJogo {
  if (!temporadaEncerrada(anterior)) throw new Error('A temporada ainda não terminou');
  const estado = structuredClone(anterior);
  const rng = new Rng(estado.rng);
  const jaDesempregados = estado.tecnicos.filter((t) => t.demissao);
  noticiasFimDeTemporada(estado);
  fecharHistoriaDaTemporada(estado);
  premiacaoDosCampeonatos(estado);
  acertarPatrocinios(estado);
  confiancaFimDeTemporada(estado);
  pontuarTemporada(estado);
  verificarDemissoes(estado, rng, true);

  // Campeões e acesso/rebaixamento entre níveis consecutivos.
  const tabelas = new Map(estado.campeonatos.map((c) => [c.id, classificacaoDe(estado, c.id).map((l) => l.clubeId)]));
  const promovidos = new Map(estado.campeonatos.map((c) => [c.id, promovidosDe(estado, c)]));
  for (const c of estado.campeonatos) {
    const campeao = campeaoDe(estado, c);
    if (campeao) estado.historico.push({ ano: estado.ano, campeonatoId: c.id, campeaoId: campeao });
  }
  const porNivel = [...estado.campeonatos].sort((a, b) => a.nivel - b.nivel);
  const novasListas = new Map(porNivel.map((c) => [c.id, [...(tabelas.get(c.id) ?? [])]]));
  for (let i = 0; i < porNivel.length - 1; i++) {
    const cima = porNivel[i]!;
    const baixo = porNivel[i + 1]!;
    const qtd = Math.min(cima.rebaixamentos, baixo.acessos);
    if (qtd <= 0) continue;
    const tabelaCima = tabelas.get(cima.id)!;
    const tabelaBaixo = tabelas.get(baixo.id)!;
    const caem = tabelaCima.slice(-qtd);
    const sobem = (promovidos.get(baixo.id) ?? tabelaBaixo).slice(0, qtd);
    novasListas.set(
      cima.id,
      novasListas
        .get(cima.id)!
        .filter((id) => !caem.includes(id))
        .concat(sobem),
    );
    novasListas.set(
      baixo.id,
      novasListas
        .get(baixo.id)!
        .filter((id) => !sobem.includes(id))
        .concat(caem),
    );
  }
  for (const c of estado.campeonatos) c.clubeIds = novasListas.get(c.id) ?? c.clubeIds;

  devolverEmprestados(estado);
  encerrarContratos(estado, rng);
  temporadaDaBase(estado, rng);
  avancarObras(estado, true);
  estado.ano++;
  renovarConfianca(estado);
  renovarRanking(estado);
  for (const t of jaDesempregados) if (t.demissao) t.demissao.propostas = gerarPropostas(estado, rng, t.demissao.clubeId);
  evoluirJogadores(estado, rng);
  iniciarTemporada(estado, rng);
  revelarJuniores(estado, rng);
  noticiaInicioDeTemporada(estado);
  bastidoresDaTemporada(estado, rng);
  avisoInicialDaJanela(estado);
  estado.rng = rng.estado;
  return estado;
}

// ---------------------------------------------------------------- internos

/** Manchetes da fase final: playoffs marcados, grupos formados, final e quem subiu. */
function noticiasDaFaseFinal(estado: EstadoJogo, avancaram: string[]) {
  const nome = (id: string) => estado.clubes[id]?.nome ?? id;
  for (const id of avancaram) {
    const c = estado.campeonatos.find((x) => x.id === id)!;
    const tipo = faseFinalDe(c);
    if (tipo === 'playoff') {
      const conf = confrontosFinais(estado, c, 'playoff');
      publicar(estado, {
        campeonatoId: c.id,
        tipo: 'acesso',
        clubeIds: conf.flatMap((x) => [x.a, x.b]),
        titulo: `Definidos os playoffs de acesso da ${c.nome.replace('Brasileirão ', '')}`,
        texto: `${conf.map((x) => `${nome(x.a)} x ${nome(x.b)}`).join(' e ')} decidem, em ida e volta, as duas últimas vagas na divisão de cima. Quem fez a melhor campanha joga a volta em casa e avança com empate no agregado.`,
      });
    } else if (confrontosFinais(estado, c, 'final').length) {
      const f = confrontosFinais(estado, c, 'final')[0]!;
      const sobem = promovidosDe(estado, c);
      publicar(estado, {
        campeonatoId: c.id,
        tipo: 'acesso',
        clubeIds: sobem,
        titulo: `Acesso garantido: ${sobem.map(nome).join(', ')}`,
        texto: `Terminou a 2ª fase da ${c.nome.replace('Brasileirão ', '')}. ${nome(f.a)} e ${nome(f.b)}, líderes dos grupos, fazem a final pelo título.`,
      });
    } else {
      const g = [0, 1].map((k) => tabelaDoGrupo(estado, c, k).map((l) => nome(l.clubeId)));
      publicar(estado, {
        campeonatoId: c.id,
        tipo: 'acesso',
        clubeIds: [],
        titulo: `Começa a 2ª fase da ${c.nome.replace('Brasileirão ', '')}`,
        texto: `Grupo A: ${g[0]!.join(', ')}. Grupo B: ${g[1]!.join(', ')}. Os dois primeiros de cada grupo sobem e os líderes decidem o título.`,
      });
    }
  }
}

function iniciarTemporada(estado: EstadoJogo, rng: Rng) {
  estado.rodadaAtual = 1;
  estado.partidas = estado.campeonatos.flatMap((c) => gerarCalendario(c.id, rng.embaralhar([...c.clubeIds]), !c.turnoUnico));
  // Rodadas dos campeonatos viram datas no calendário, abrindo espaço para a copa no meio de semana.
  for (const p of estado.partidas) {
    p.rodadaCamp = p.rodada;
    p.rodada = dataDaRodada(p.rodada);
  }
  delete estado.copa;
  gerarCopa(estado, rng);
  for (const j of Object.values(estado.jogadores)) {
    j.amarelos = 0;
    j.suspensao = 0;
    j.lesao = 0;
  }
  const elencos = agruparElencos(estado);
  for (const clubeId of Object.keys(estado.clubes)) {
    const formacao = estado.escalacoes[clubeId]?.formacao ?? '4-4-2';
    estado.escalacoes[clubeId] = escalarAutomatico(elencos.get(clubeId) ?? [], formacao);
  }
  ofertasDePatrocinio(estado, rng);
}

/** Manchete da abertura da temporada: competições, datas e favoritos. */
function noticiaInicioDeTemporada(estado: EstadoJogo) {
  const favoritos = [...(estado.campeonatos.find((c) => c.nivel === 1)?.clubeIds ?? [])]
    .sort((a, b) => estado.clubes[b]!.reputacao - estado.clubes[a]!.reputacao)
    .slice(0, 3)
    .map((id) => estado.clubes[id]!.nome);
  const comps = [...estado.campeonatos.map((c) => c.nome), ...(estado.copa ? [estado.copa.nome] : [])];
  publicar(estado, {
    tipo: 'temporada',
    clubeIds: [],
    titulo: `Começa a temporada ${estado.ano}!`,
    texto: `A bola vai rolar: ${comps.slice(0, -1).join(', ')} e ${comps.at(-1)}. ${
      favoritos.length ? `${favoritos.join(', ')} aparecem como favoritos ao título nacional.` : ''
    } Os jogos da copa acontecem no meio de semana.`,
  });
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    enviarMensagem(estado, i, {
      assunto: `Camisas de ${estado.ano}`,
      texto: `O departamento de marketing espera as camisas da temporada. Até a primeira rodada, você pode criar a 1ª, a 2ª e a 3ª camisa na aba Clube; depois disso, elas ficam valendo até o fim do ano.`,
    });
  });
}

/** Jogadores sem clube, disponíveis no mercado a qualquer momento. */
function gerarLivres(estado: EstadoJogo, rng: Rng, qtd: number) {
  const posicoes = COMPOSICAO_ELENCO.flatMap(([pos, n]) => Array<Posicao>(n).fill(pos));
  for (let i = 0; i < qtd; i++) {
    const idade = rng.int(19, 35);
    const j = gerarJogador(rng, {
      id: `j${estado.seqId++}`,
      clubeId: LIVRE,
      posicao: rng.pick(posicoes),
      idade,
      forca: rng.normal(58, 8) - (idade < 21 ? 5 : 0),
      ano: estado.ano,
      numero: rng.int(1, 99),
    });
    j.contratoAte = estado.ano;
    estado.jogadores[j.id] = j;
  }
}

/** Soma jogos, gols, assistências, cartões e notas na temporada e na carreira. */
function registrarEstatisticas(estado: EstadoJogo, p: Partida) {
  const somar = (id: string, f: (e: Estatisticas) => void) => {
    const j = estado.jogadores[id];
    if (!j) return;
    j.estatisticas ??= { temporada: estatisticasZeradas(), carreira: estatisticasZeradas() };
    f(j.estatisticas.temporada);
    f(j.estatisticas.carreira);
  };
  for (const [id, nota] of Object.entries(p.notas ?? {})) somar(id, (e) => ((e.jogos += 1), (e.somaNotas += nota)));
  for (const e of p.eventos) {
    if (e.tipo === 'gol') {
      somar(e.jogadorId, (s) => s.gols++);
      if (e.outroJogadorId) somar(e.outroJogadorId, (s) => s.assistencias++);
    } else if (e.tipo === 'amarelo') somar(e.jogadorId, (s) => s.amarelos++);
    else if (e.tipo === 'vermelho') somar(e.jogadorId, (s) => s.vermelhos++);
  }
}

function agruparElencos(estado: EstadoJogo): Map<string, Jogador[]> {
  const m = new Map<string, Jogador[]>();
  for (const j of Object.values(estado.jogadores)) {
    const lista = m.get(j.clubeId);
    if (lista) lista.push(j);
    else m.set(j.clubeId, [j]);
  }
  return m;
}

function evoluirJogadores(estado: EstadoJogo, rng: Rng) {
  for (const j of Object.values(estado.jogadores)) {
    j.energia = ENERGIA_CHEIA; // pré-temporada: todos descansados
    if (j.estatisticas) j.estatisticas.temporada = estatisticasZeradas();
    const idade = estado.ano - j.nascimento;
    const aposenta = idade >= 39 || (idade >= 35 && rng.chance((idade - 34) * 0.2));
    if (aposenta) {
      // Substituído por um jovem da base, na mesma posição.
      const clube = estado.clubes[j.clubeId];
      const novo = gerarJogador(rng, {
        id: `j${estado.seqId++}`,
        clubeId: j.clubeId,
        posicao: j.posicao,
        idade: rng.int(17, 19),
        forca: forcaMediaPorReputacao(clube?.reputacao ?? 50) - 10 + rng.normal(0, 5),
        ano: estado.ano,
        numero: j.numero,
        nomesUsados: new Set(
          Object.values(estado.jogadores)
            .filter((o) => o.clubeId === j.clubeId)
            .map((o) => o.nome),
        ),
      });
      delete estado.jogadores[j.id];
      estado.jogadores[novo.id] = novo;
      continue;
    }
    let delta: number;
    if (idade <= 23) delta = rng.int(1, 6);
    else if (idade <= 29) delta = rng.int(-1, 2);
    else if (idade <= 32) delta = -rng.int(0, 3);
    else delta = -rng.int(2, 5);
    j.forca = delta > 0 ? Math.min(j.potencial, j.forca + delta) : limitar(j.forca + delta);
    j.valor = valorDeMercado(j.forca, idade);
    j.salario = Math.max(j.salario, salarioPara(j.valor));
  }
}

/**
 * Online: um amigo entra no meio do jogo e assume um clube que ainda não tem
 * técnico humano. Devolve o novo estado e o índice do técnico.
 */
export function adicionarTecnico(anterior: EstadoJogo, nome: string, clubeId: string): { estado: EstadoJogo; indice: number } {
  const n = nome.trim().slice(0, 30);
  if (!n) throw new Error('Todo técnico precisa de um nome');
  if (!anterior.clubes[clubeId]) throw new Error('Clube inexistente');
  if (anterior.tecnicos.some((t) => t.clubeId === clubeId && !t.demissao)) throw new Error('Esse clube já tem um técnico humano');
  if (!anterior.campeonatos.some((c) => c.clubeIds.includes(clubeId)))
    throw new Error('Esse clube não disputa campeonato nesta temporada');
  const estado = structuredClone(anterior);
  const c = estado.clubes[clubeId]!;
  const antes = c.tecnico;
  estado.tecnicos.push({ nome: n, clubeId, demissao: null });
  const indice = estado.tecnicos.length - 1;
  c.tecnico = n;
  c.tecnicoDesde = marco(estado.ano, estado.rodadaAtual);
  c.torcida = c.diretoria = CONFIANCA_ESTREIA;
  enviarMensagem(estado, indice, {
    assunto: `Bem-vindo ${c.feminino ? 'à' : 'ao'} ${c.nome}`,
    texto: `Olá, ${n}! A temporada já está em andamento: confira o elenco, a tática e a meta da diretoria. Boa sorte!`,
  });
  avisoInicialDaJanela(estado, [indice]);
  const meta = metaDaDiretoria(estado, clubeId);
  publicar(estado, {
    tipo: 'novo-tecnico',
    clubeIds: [clubeId],
    titulo: `${n} é o novo técnico ${c.feminino ? 'da' : 'do'} ${c.nome}`,
    texto: `${antes && antes !== n ? `Substituto de ${antes}, o novo comandante` : 'O novo comandante'} chega com a temporada ${estado.ano} em andamento e a meta de ${meta ? meta.texto.toLowerCase() : 'fazer uma boa campanha'}.`,
  });
  return { estado, indice };
}
