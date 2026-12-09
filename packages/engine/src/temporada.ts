import { gerarCalendario } from './calendario';
import { calcularClassificacao } from './classificacao';
import { completarEscalacao, escalacaoValida, escalarAutomatico } from './escalacao';
import { forcaMediaPorReputacao, gerarJogador, gerarNomePessoa, limitar, salarioPara, valorDeMercado } from './gerador';
import {
  atualizarConfianca,
  CONFIANCA_INICIAL,
  confiancaFimDeTemporada,
  ehUsuario,
  gerarPropostas,
  renovarConfianca,
  verificarDemissoes,
} from './confianca';
import {
  lideresAtuais,
  marco,
  movimentarMercado,
  noticiasDaRodada,
  noticiasFimDeTemporada,
  type LesaoRodada,
} from './noticias';
import { Rng } from './rng';
import { simularPartida } from './simulacao';
import type { BancoDeDados, Escalacao, EstadoJogo, Jogador, Partida } from './tipos';

export const VERSAO_ESTADO = 3;

export interface OpcoesNovoJogo {
  clubeId: string;
  nomeTecnico: string;
  seed?: number;
}

export function novoJogo(db: BancoDeDados, opcoes: OpcoesNovoJogo): EstadoJogo {
  if (!db.clubes.some((c) => c.id === opcoes.clubeId)) {
    throw new Error(`Clube inexistente: ${opcoes.clubeId}`);
  }
  const rng = new Rng(opcoes.seed ?? Date.now());
  const estado: EstadoJogo = {
    versao: VERSAO_ESTADO,
    ano: db.ano,
    seqId: db.jogadores.length + 1,
    rodadaAtual: 1,
    rng: 0,
    clubeUsuarioId: opcoes.clubeId,
    nomeTecnico: opcoes.nomeTecnico,
    clubes: Object.fromEntries(
      db.clubes.map((c) => [
        c.id,
        {
          ...structuredClone(c),
          tecnico: c.id === opcoes.clubeId ? opcoes.nomeTecnico : (c.tecnico ?? gerarNomePessoa(rng)),
          tecnicoDesde: marco(db.ano, 0),
          torcida: c.torcida ?? CONFIANCA_INICIAL.torcida,
          diretoria: c.diretoria ?? CONFIANCA_INICIAL.diretoria,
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
    demissao: null,
  };
  iniciarTemporada(estado, rng);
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
  return { ...estado, escalacoes: { ...estado.escalacoes, [clubeId]: structuredClone(esc) } };
}

/** Joga a rodada atual de todos os campeonatos. Retorna um novo estado (o original não é alterado). */
export function jogarRodada(anterior: EstadoJogo): EstadoJogo {
  if (temporadaEncerrada(anterior)) throw new Error('Temporada encerrada: chame encerrarTemporada()');
  const estado = structuredClone(anterior);
  const rng = new Rng(estado.rng);
  const elencos = agruparElencos(estado);
  const lideresAntes = lideresAtuais(estado);
  const lesoes: LesaoRodada[] = [];

  // 1) Ajusta escalações: IA sempre escala o melhor; usuário só é corrigido se ficou inválida.
  for (const clubeId of Object.keys(estado.clubes)) {
    const elenco = elencos.get(clubeId) ?? [];
    const atual = estado.escalacoes[clubeId];
    const formacao = atual?.formacao ?? '4-4-2';
    if (!ehUsuario(estado, clubeId) || !atual) {
      estado.escalacoes[clubeId] = escalarAutomatico(elenco, formacao);
    } else if (!escalacaoValida(atual, elenco)) {
      estado.escalacoes[clubeId] = completarEscalacao(atual, elenco);
    }
  }

  // 2) Cumprimento de suspensões/lesões é contado ao fim da rodada (abaixo).
  const punicoes: { jogadorId: string; tipo: 'suspensao' | 'lesao'; rodadas: number }[] = [];

  // 3) Simula as partidas.
  for (const p of estado.partidas) {
    if (p.rodada !== estado.rodadaAtual) continue;
    const mandante = estado.clubes[p.mandanteId]!;
    const visitante = estado.clubes[p.visitanteId]!;
    const r = simularPartida(
      rng,
      mandante,
      visitante,
      estado.escalacoes[p.mandanteId]!,
      estado.escalacoes[p.visitanteId]!,
      estado.jogadores,
    );
    p.golsMandante = r.golsMandante;
    p.golsVisitante = r.golsVisitante;
    p.publico = r.publico;
    p.eventos = r.eventos;

    mandante.caixa += r.publico * precoIngresso(mandante.reputacao);

    for (const e of r.eventos) {
      const j = estado.jogadores[e.jogadorId];
      if (!j) continue;
      if (e.tipo === 'amarelo') {
        j.amarelos++;
        if (j.amarelos >= 3) {
          j.amarelos = 0;
          punicoes.push({ jogadorId: j.id, tipo: 'suspensao', rodadas: 1 });
        }
      } else if (e.tipo === 'vermelho') {
        punicoes.push({ jogadorId: j.id, tipo: 'suspensao', rodadas: 1 });
      } else if (e.tipo === 'lesao') {
        const rodadas = rng.int(1, 6);
        punicoes.push({ jogadorId: j.id, tipo: 'lesao', rodadas });
        lesoes.push({ jogadorId: j.id, rodadas });
      }
    }
  }

  // 4) Quem estava fora cumpriu mais uma rodada; depois aplica as novas punições.
  for (const j of Object.values(estado.jogadores)) {
    if (j.suspensao > 0) j.suspensao--;
    if (j.lesao > 0) j.lesao--;
  }
  for (const pu of punicoes) {
    const j = estado.jogadores[pu.jogadorId]!;
    j[pu.tipo] = Math.max(j[pu.tipo], pu.rodadas);
  }

  // 5) Folha salarial (aprox. 4 rodadas por mês).
  for (const [clubeId, elenco] of elencos) {
    const clube = estado.clubes[clubeId];
    if (clube) clube.caixa -= Math.round(elenco.reduce((s, j) => s + j.salario, 0) / 4);
  }

  // 6) Fora de campo: notícias, confiança (torcida e diretoria), demissões e mercado da IA.
  const jaDesempregado = estado.demissao !== null;
  noticiasDaRodada(estado, lideresAntes, lesoes);
  atualizarConfianca(estado);
  verificarDemissoes(estado, rng);
  movimentarMercado(estado, rng);
  // Desempregado aguardando: a cada rodada chegam novas propostas.
  if (jaDesempregado && estado.demissao) estado.demissao.propostas = gerarPropostas(estado, rng, estado.demissao.clubeId);

  estado.rodadaAtual++;
  estado.rng = rng.estado;
  return estado;
}

/** Fecha a temporada: campeões, acesso/rebaixamento, evolução dos jogadores e novo calendário. */
export function encerrarTemporada(anterior: EstadoJogo): EstadoJogo {
  if (!temporadaEncerrada(anterior)) throw new Error('A temporada ainda não terminou');
  const estado = structuredClone(anterior);
  const rng = new Rng(estado.rng);
  const jaDesempregado = estado.demissao !== null;
  noticiasFimDeTemporada(estado);
  confiancaFimDeTemporada(estado);
  verificarDemissoes(estado, rng, true);

  // Campeões e acesso/rebaixamento entre níveis consecutivos.
  const tabelas = new Map(estado.campeonatos.map((c) => [c.id, classificacaoDe(estado, c.id).map((l) => l.clubeId)]));
  for (const c of estado.campeonatos) {
    const campeao = tabelas.get(c.id)?.[0];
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
    const sobem = tabelaBaixo.slice(0, qtd);
    novasListas.set(cima.id, novasListas.get(cima.id)!.filter((id) => !caem.includes(id)).concat(sobem));
    novasListas.set(baixo.id, novasListas.get(baixo.id)!.filter((id) => !sobem.includes(id)).concat(caem));
  }
  for (const c of estado.campeonatos) c.clubeIds = novasListas.get(c.id) ?? c.clubeIds;

  estado.ano++;
  renovarConfianca(estado);
  if (jaDesempregado && estado.demissao) estado.demissao.propostas = gerarPropostas(estado, rng, estado.demissao.clubeId);
  evoluirJogadores(estado, rng);
  iniciarTemporada(estado, rng);
  estado.rng = rng.estado;
  return estado;
}

// ---------------------------------------------------------------- internos

function iniciarTemporada(estado: EstadoJogo, rng: Rng) {
  estado.rodadaAtual = 1;
  estado.partidas = estado.campeonatos.flatMap((c) =>
    gerarCalendario(c.id, rng.embaralhar([...c.clubeIds]), !c.turnoUnico),
  );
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
        nomesUsados: new Set(Object.values(estado.jogadores).filter((o) => o.clubeId === j.clubeId).map((o) => o.nome)),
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

function precoIngresso(reputacao: number): number {
  return Math.round(20 + reputacao * 0.6);
}
