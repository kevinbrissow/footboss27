import { titulosReais } from './titulos-reais';
import { movimentar } from './financas';
import { escalarAutomatico } from './escalacao';
import { COMPOSICAO_ELENCO, forcaMediaPorReputacao, gerarJogador, limitar, salarioPara, valorDeMercado } from './gerador';
import { enviarMensagem, MAX_ELENCO, type Resultado } from './mercado';
import { dinheiroCurto, publicar } from './noticias';
import type { Rng } from './rng';
import type { Clube, EstadoJogo, Jogador, Partida, Posicao } from './tipos';

/**
 * Gestão do clube fora de campo: estádio (ingresso e ampliação), categorias
 * de base (juniores) e o editor de clubes e jogadores.
 */

// ------------------------------------------------------------------ estádio

export const PRECO_MIN = 10;
export const PRECO_MAX = 400;
export const CAPACIDADE_MAX = 100_000;
export const CUSTO_POR_LUGAR = 2_500;

/** Preço "justo" do ingresso para a reputação do clube. */
export function precoPadrao(reputacao: number): number {
  return Math.round(20 + reputacao * 0.6);
}

export function precoDoIngresso(clube: Clube): number {
  return clube.precoIngresso ?? precoPadrao(clube.reputacao);
}

/** Quanto o preço mexe na ocupação: mais barato enche, mais caro esvazia. */
export function fatorPreco(clube: Clube): number {
  const razao = precoPadrao(clube.reputacao) / precoDoIngresso(clube);
  return Math.min(1.35, Math.max(0.25, Math.pow(razao, 0.85)));
}

/** Ocupação esperada (sem o acaso de cada jogo), de 0 a 1. */
export function ocupacaoEsperada(clube: Clube): number {
  return Math.min(1, Math.max(0.08, (0.25 + clube.reputacao / 140) * fatorPreco(clube)));
}

export function definirPrecoIngresso(anterior: EstadoJogo, tecnico: number, preco: number): EstadoJogo {
  const t = anterior.tecnicos[tecnico];
  if (!t || t.demissao) return anterior;
  const estado = structuredClone(anterior);
  estado.clubes[t.clubeId]!.precoIngresso = Math.round(Math.min(PRECO_MAX, Math.max(PRECO_MIN, preco)));
  return estado;
}

/** Datas que uma obra de ampliação leva. */
export const duracaoObra = (lugares: number) => 3 + Math.ceil(lugares / 2_500);

export function ampliarEstadio(anterior: EstadoJogo, tecnico: number, lugares: number): Resultado {
  const t = anterior.tecnicos[tecnico];
  if (!t || t.demissao) return { estado: anterior, ok: false, texto: 'Sem clube.' };
  const c0 = anterior.clubes[t.clubeId]!;
  if (c0.obra) return { estado: anterior, ok: false, texto: 'Já existe uma obra em andamento.' };
  if (lugares <= 0 || c0.capacidade + lugares > CAPACIDADE_MAX)
    return {
      estado: anterior,
      ok: false,
      texto: `O estádio pode ter no máximo ${CAPACIDADE_MAX.toLocaleString('pt-BR')} lugares.`,
    };
  const custo = lugares * CUSTO_POR_LUGAR;
  if (custo > c0.caixa) return { estado: anterior, ok: false, texto: 'O clube não tem caixa para essa obra.' };
  const estado = structuredClone(anterior);
  const c = estado.clubes[t.clubeId]!;
  movimentar(estado, c.id, 'obras', -custo, `Ampliação: +${lugares.toLocaleString('pt-BR')} lugares`);
  c.obra = { lugares, restantes: duracaoObra(lugares) };
  publicar(estado, {
    tipo: 'bastidores',
    campeonatoId: estado.campeonatos.find((x) => x.clubeIds.includes(c.id))?.id,
    clubeIds: [c.id],
    titulo: `${c.nome} inicia obras em ${c.estadio}`,
    texto: `${c.feminino ? 'A' : 'O'} ${c.nome} vai gastar ${dinheiroCurto(custo)} para ganhar ${lugares.toLocaleString('pt-BR')} lugares. A obra deve levar ${c.obra.restantes} datas.`,
  });
  return { estado, ok: true, texto: `Obra iniciada: +${lugares.toLocaleString('pt-BR')} lugares em ${c.obra.restantes} datas.` };
}

/** Avança as obras (uma data). Com `concluirTudo`, termina todas (pré-temporada). */
export function avancarObras(estado: EstadoJogo, concluirTudo = false) {
  for (const c of Object.values(estado.clubes)) {
    if (!c.obra) continue;
    c.obra.restantes = concluirTudo ? 0 : c.obra.restantes - 1;
    if (c.obra.restantes > 0) continue;
    c.capacidade += c.obra.lugares;
    const lugares = c.obra.lugares;
    delete c.obra;
    publicar(estado, {
      tipo: 'bastidores',
      campeonatoId: estado.campeonatos.find((x) => x.clubeIds.includes(c.id))?.id,
      clubeIds: [c.id],
      titulo: `${c.estadio} ganha ${lugares.toLocaleString('pt-BR')} lugares`,
      texto: `Terminou a ampliação do estádio ${c.feminino ? 'da' : 'do'} ${c.nome}, que agora comporta ${c.capacidade.toLocaleString('pt-BR')} torcedores.`,
    });
    estado.tecnicos.forEach((t, i) => {
      if (!t.demissao && t.clubeId === c.id)
        enviarMensagem(estado, i, {
          assunto: 'Obra concluída no estádio',
          texto: `${c.estadio} ganhou ${lugares.toLocaleString('pt-BR')} lugares e agora comporta ${c.capacidade.toLocaleString('pt-BR')} torcedores.`,
        });
    });
  }
}

// ------------------------------------------------------------------ juniores

export const MAX_JUNIORES = 12;
export const IDADE_LIMITE_JUNIORES = 20;

/**
 * Novos garotos na base de todos os clubes (início de jogo e de cada temporada).
 * Os clubes dos técnicos humanos revelam mais; os da IA, um pouco menos.
 */
export function revelarJuniores(estado: EstadoJogo, rng: Rng, qtd = 4) {
  estado.juniores ??= {};
  const posicoes = COMPOSICAO_ELENCO.flatMap(([pos, n]) => Array<Posicao>(n).fill(pos));
  const humanos = new Set(estado.tecnicos.filter((t) => !t.demissao).map((t) => t.clubeId));
  for (const clube of Object.values(estado.clubes)) {
    const base = (estado.juniores[clube.id] ??= []);
    const novos = Math.min(humanos.has(clube.id) ? qtd : Math.ceil(qtd * 0.6), MAX_JUNIORES - base.length);
    for (let i = 0; i < novos; i++) {
      const idade = rng.int(15, 17);
      const j = gerarJogador(rng, {
        id: `j${estado.seqId++}`,
        clubeId: clube.id,
        posicao: rng.pick(posicoes),
        idade,
        forca: forcaMediaPorReputacao(clube.reputacao) - 24 + rng.normal(0, 6),
        ano: estado.ano,
        numero: 0,
      });
      // Talento escondido: alguns garotos têm teto de craque.
      j.potencial = limitar(j.forca + rng.int(12, 26) + (rng.chance(0.12) ? rng.int(8, 15) : 0));
      j.salario = 0;
      j.valor = valorDeMercado(j.forca, idade);
      base.push(j);
    }
  }
}

/** Fim de temporada: a base treina; quem passou da idade sobe ou é dispensado. */
export function temporadaDaBase(estado: EstadoJogo, rng: Rng) {
  if (!estado.juniores) return;
  for (const [clubeId, base] of Object.entries(estado.juniores)) {
    const ficam: Jogador[] = [];
    for (const j of base) {
      j.forca = Math.min(j.potencial, j.forca + rng.int(3, 8));
      const idade = estado.ano + 1 - j.nascimento;
      j.valor = valorDeMercado(j.forca, idade);
      if (idade <= IDADE_LIMITE_JUNIORES) ficam.push(j);
      else if (Object.values(estado.jogadores).filter((x) => x.clubeId === clubeId).length < MAX_ELENCO)
        subir(estado, clubeId, j);
    }
    estado.juniores[clubeId] = ficam;
  }
}

export function subir(estado: EstadoJogo, clubeId: string, j: Jogador) {
  const usados = new Set(
    Object.values(estado.jogadores)
      .filter((x) => x.clubeId === clubeId)
      .map((x) => x.numero),
  );
  let numero = 2;
  while (usados.has(numero) && numero < 99) numero++;
  j.clubeId = clubeId;
  j.numero = numero;
  j.salario = Math.max(3_000, salarioPara(j.valor));
  j.contratoAte = estado.ano + 3;
  estado.jogadores[j.id] = j;
}

export function promoverJunior(anterior: EstadoJogo, tecnico: number, jogadorId: string): Resultado {
  const t = anterior.tecnicos[tecnico];
  const base = t && anterior.juniores?.[t.clubeId];
  if (!t || t.demissao || !base?.some((j) => j.id === jogadorId))
    return { estado: anterior, ok: false, texto: 'Jogador inválido.' };
  if (Object.values(anterior.jogadores).filter((x) => x.clubeId === t.clubeId).length >= MAX_ELENCO)
    return { estado: anterior, ok: false, texto: `O elenco já tem ${MAX_ELENCO} jogadores.` };
  const estado = structuredClone(anterior);
  const lista = estado.juniores![t.clubeId]!;
  const j = lista.find((x) => x.id === jogadorId)!;
  estado.juniores![t.clubeId] = lista.filter((x) => x.id !== jogadorId);
  subir(estado, t.clubeId, j);
  return { estado, ok: true, texto: `${j.nome} foi promovido ao time principal (contrato até ${j.contratoAte}).` };
}

export function dispensarJunior(anterior: EstadoJogo, tecnico: number, jogadorId: string): EstadoJogo {
  const t = anterior.tecnicos[tecnico];
  if (!t || !anterior.juniores?.[t.clubeId]) return anterior;
  const estado = structuredClone(anterior);
  estado.juniores![t.clubeId] = estado.juniores![t.clubeId]!.filter((j) => j.id !== jogadorId);
  return estado;
}

// ------------------------------------------------------------------ estatísticas

export interface LinhaRanking {
  jogadorId: string;
  clubeId: string;
  valor: number;
  jogos: number;
}

export interface EstatisticasCampeonato {
  jogos: number;
  gols: number;
  mediaGols: number;
  vitoriasMandante: number;
  empates: number;
  vitoriasVisitante: number;
  publicoMedio: number;
  maiorPublico?: Partida;
  goleadas: Partida[];
  assistencias: LinhaRanking[];
  notas: LinhaRanking[];
  amarelos: LinhaRanking[];
  vermelhos: LinhaRanking[];
}

/** Números de um campeonato (ou da copa) na temporada atual. */
export function estatisticasDoCampeonato(estado: EstadoJogo, campeonatoId: string, limite = 10): EstatisticasCampeonato {
  const jogos = estado.partidas.filter((p) => p.campeonatoId === campeonatoId && p.golsMandante !== null);
  let gols = 0;
  let vm = 0;
  let emp = 0;
  let vv = 0;
  let publico = 0;
  const por = new Map<
    string,
    { clubeId: string; jogos: number; somaNotas: number; assist: number; amarelos: number; vermelhos: number }
  >();
  const reg = (id: string, clubeId: string) => {
    let r = por.get(id);
    if (!r) por.set(id, (r = { clubeId, jogos: 0, somaNotas: 0, assist: 0, amarelos: 0, vermelhos: 0 }));
    return r;
  };
  for (const p of jogos) {
    const gm = p.golsMandante!;
    const gv = p.golsVisitante!;
    gols += gm + gv;
    if (gm > gv) vm++;
    else if (gm < gv) vv++;
    else emp++;
    publico += p.publico ?? 0;
    for (const e of p.eventos) {
      if (e.tipo === 'gol' && e.outroJogadorId) reg(e.outroJogadorId, e.clubeId).assist++;
      if (e.tipo === 'amarelo') reg(e.jogadorId, e.clubeId).amarelos++;
      if (e.tipo === 'vermelho') reg(e.jogadorId, e.clubeId).vermelhos++;
    }
    for (const [id, nota] of Object.entries(p.notas ?? {})) {
      const clubeId = estado.jogadores[id]?.clubeId ?? p.mandanteId;
      const r = reg(id, clubeId);
      r.jogos++;
      r.somaNotas += nota;
    }
  }
  const lista = [...por.entries()].map(([jogadorId, r]) => ({ jogadorId, ...r }));
  const ranking = (valor: (r: (typeof lista)[number]) => number, filtro: (r: (typeof lista)[number]) => boolean = () => true) =>
    lista
      .filter(filtro)
      .map((r) => ({ jogadorId: r.jogadorId, clubeId: r.clubeId, valor: valor(r), jogos: r.jogos }))
      .filter((r) => r.valor > 0)
      .sort((a, b) => b.valor - a.valor)
      .slice(0, limite);
  const rodadas = new Set(jogos.map((p) => p.rodada)).size;
  const minimoJogos = Math.max(1, Math.ceil(rodadas * 0.4));
  return {
    jogos: jogos.length,
    gols,
    mediaGols: jogos.length ? gols / jogos.length : 0,
    vitoriasMandante: vm,
    empates: emp,
    vitoriasVisitante: vv,
    publicoMedio: jogos.length ? publico / jogos.length : 0,
    maiorPublico: jogos.reduce<Partida | undefined>((m, p) => (!m || (p.publico ?? 0) > (m.publico ?? 0) ? p : m), undefined),
    goleadas: [...jogos]
      .sort(
        (a, b) =>
          Math.abs(b.golsMandante! - b.golsVisitante!) - Math.abs(a.golsMandante! - a.golsVisitante!) ||
          b.golsMandante! + b.golsVisitante! - (a.golsMandante! + a.golsVisitante!),
      )
      .slice(0, 5),
    assistencias: ranking((r) => r.assist),
    notas: ranking(
      (r) => r.somaNotas / r.jogos,
      (r) => r.jogos >= minimoJogos,
    ),
    amarelos: ranking((r) => r.amarelos),
    vermelhos: ranking((r) => r.vermelhos),
  };
}

/** Títulos por clube em cada competição (histórico de todas as temporadas). */
export function titulosPorClube(estado: EstadoJogo): { clubeId: string; campeonatoId: string; anos: number[] }[] {
  const mapa = new Map<string, { clubeId: string; campeonatoId: string; anos: number[] }>();
  for (const h of [...titulosReais(estado), ...estado.historico]) {
    const k = `${h.campeonatoId}|${h.campeaoId}`;
    const r = mapa.get(k) ?? { clubeId: h.campeaoId, campeonatoId: h.campeonatoId, anos: [] };
    r.anos.push(h.ano);
    mapa.set(k, r);
  }
  return [...mapa.values()].sort((a, b) => b.anos.length - a.anos.length || a.anos[0]! - b.anos[0]!);
}

// ------------------------------------------------------------------ editor

export type EdicaoClube = Partial<Pick<Clube, 'nome' | 'sigla' | 'cidade' | 'estadio' | 'capacidade' | 'reputacao' | 'cores'>>;
export type EdicaoJogador = Partial<
  Pick<Jogador, 'nome' | 'posicao' | 'forca' | 'potencial' | 'nascimento' | 'numero' | 'pe' | 'caracteristicas'>
>;

export function editarClube(anterior: EstadoJogo, clubeId: string, edicao: EdicaoClube): EstadoJogo {
  if (!anterior.clubes[clubeId]) return anterior;
  const estado = structuredClone(anterior);
  const c = estado.clubes[clubeId]!;
  Object.assign(c, edicao);
  c.nome = c.nome.trim() || anterior.clubes[clubeId]!.nome;
  c.sigla = c.sigla.trim().toUpperCase().slice(0, 3) || anterior.clubes[clubeId]!.sigla;
  c.capacidade = Math.round(Math.min(CAPACIDADE_MAX, Math.max(1_000, c.capacidade)));
  c.reputacao = Math.round(Math.min(100, Math.max(1, c.reputacao)));
  return estado;
}

export function editarJogador(anterior: EstadoJogo, jogadorId: string, edicao: EdicaoJogador): EstadoJogo {
  if (!anterior.jogadores[jogadorId]) return anterior;
  const estado = structuredClone(anterior);
  const j = estado.jogadores[jogadorId]!;
  Object.assign(j, edicao);
  j.nome = j.nome.trim() || anterior.jogadores[jogadorId]!.nome;
  j.forca = limitar(Math.round(j.forca));
  j.potencial = Math.max(j.forca, limitar(Math.round(j.potencial)));
  j.valor = valorDeMercado(j.forca, estado.ano - j.nascimento);
  if (edicao.posicao) reescalar(estado, j.clubeId);
  return estado;
}

/** Cria um jogador aleatório para o clube, no nível da reputação dele. */
export function novoJogadorAleatorio(anterior: EstadoJogo, clubeId: string, rng: Rng, posicao?: Posicao): EstadoJogo {
  const clube = anterior.clubes[clubeId];
  if (!clube) return anterior;
  const estado = structuredClone(anterior);
  criarAleatorio(estado, clube, rng, posicao ?? rng.pick(COMPOSICAO_ELENCO.map(([p]) => p)));
  return estado;
}

/** Troca o elenco inteiro do clube por jogadores aleatórios. */
export function gerarElencoAleatorio(anterior: EstadoJogo, clubeId: string, rng: Rng): EstadoJogo {
  const clube = anterior.clubes[clubeId];
  if (!clube) return anterior;
  const estado = structuredClone(anterior);
  for (const j of Object.values(estado.jogadores)) if (j.clubeId === clubeId) delete estado.jogadores[j.id];
  for (const [pos, n] of COMPOSICAO_ELENCO) for (let i = 0; i < n; i++) criarAleatorio(estado, clube, rng, pos);
  reescalar(estado, clubeId);
  return estado;
}

export function removerJogador(anterior: EstadoJogo, jogadorId: string): EstadoJogo {
  const j = anterior.jogadores[jogadorId];
  if (!j) return anterior;
  const estado = structuredClone(anterior);
  delete estado.jogadores[jogadorId];
  reescalar(estado, j.clubeId);
  return estado;
}

function criarAleatorio(estado: EstadoJogo, clube: Clube, rng: Rng, posicao: Posicao) {
  const elenco = Object.values(estado.jogadores).filter((x) => x.clubeId === clube.id);
  const usados = new Set(elenco.map((x) => x.numero));
  let numero = 1;
  while (usados.has(numero) && numero < 99) numero++;
  const j = gerarJogador(rng, {
    id: `j${estado.seqId++}`,
    clubeId: clube.id,
    posicao,
    idade: rng.int(18, 34),
    forca: forcaMediaPorReputacao(clube.reputacao) + rng.normal(0, 6),
    ano: estado.ano,
    numero,
    nomesUsados: new Set(elenco.map((x) => x.nome)),
  });
  estado.jogadores[j.id] = j;
  if (elenco.length < 11) reescalar(estado, clube.id);
  return j;
}

function reescalar(estado: EstadoJogo, clubeId: string) {
  const elenco = Object.values(estado.jogadores).filter((x) => x.clubeId === clubeId);
  if (elenco.length < 11) return;
  estado.escalacoes[clubeId] = escalarAutomatico(elenco, estado.escalacoes[clubeId]?.formacao ?? '4-4-2');
}
