import { ocupacaoDoJogo } from './financas';
import { camisaContra, uniformesDo } from './uniformes';
import {
  disponivel,
  encaixar,
  escalarAutomatico,
  forcaDoTime,
  notaFuncao,
  posicoesDa,
  posicoesValidas,
  quemExerce,
  completarEscalacao,
  rendimento,
  ESTILOS,
} from './escalacao';
import { ehMarcador, pesoAssistencia, pesoGol, tem } from './caracteristicas';
import { clubesHumanos } from './confianca';
import { disputarPenaltis, vantagemTrazida } from './copa';
import { ENERGIA_CANSADO, fatorEnergia, gastoPorMinuto } from './energia';
import { Rng } from './rng';
import { fatorMando, golsEsperados, pressaoDaTorcida } from './simulacao';
import {
  SETOR_DA_POSICAO,
  type Escalacao,
  type EstadoJogo,
  type EventoPartida,
  type Jogador,
  type MotivoExpulsao,
  type Posicao,
} from './tipos';

/**
 * Partida minuto a minuto, como no Brasfoot: o placar e os lances aparecem ao
 * longo dos 90 minutos, o jogo para no intervalo e o técnico pode substituir,
 * mudar o esquema e a postura durante a partida.
 *
 * O mesmo motor roda a rodada inteira (todos os jogos de todas as divisões);
 * `jogarRodada` simplesmente o executa do início ao fim sem pausas.
 */

export const MAX_SUBSTITUICOES = 5;
/** Paradas para substituir (como no Brasileirão e na Copa do Brasil): o intervalo não conta. */
export const MAX_PARADAS_SUBSTITUICAO = 3;

export type TipoLance =
  | 'inicio'
  | 'gol'
  | 'amarelo'
  | 'vermelho'
  | 'lesao'
  | 'substituicao'
  | 'cansaco'
  | 'tatica'
  | 'chance'
  | 'defesa'
  | 'trave'
  | 'intervalo'
  | 'fim';

export interface Lance {
  /** Texto do minuto, ex.: "37'" ou "45+2'". */
  quando: string;
  tipo: TipoLance;
  texto: string;
  clubeId?: string;
}

export interface EstatisticasJogo {
  /** Minutos (fracionados) com a bola. */
  posse: number;
  finalizacoes: number;
  noGol: number;
  desarmes: number;
  faltas: number;
}

/** Posse de bola em % de cada lado. */
export function possePercentual(a: EstatisticasJogo | undefined, b: EstatisticasJogo | undefined): [number, number] {
  const t = (a?.posse ?? 0) + (b?.posse ?? 0);
  if (!t) return [50, 50];
  const pa = Math.round(((a?.posse ?? 0) / t) * 100);
  return [pa, 100 - pa];
}

export interface LadoAoVivo {
  clubeId: string;
  /** Escalação em campo agora (vagas vazias = ''). */
  esc: Escalacao;
  /** Escalação com que o time começou (é a que fica salva para a próxima rodada). */
  escInicial: Escalacao;
  /** Saíram do jogo (substituídos, expulsos ou lesionados): não voltam. */
  sairam: string[];
  expulsos: string[];
  substituicoes: number;
  /** Paradas já usadas para substituir (o intervalo não conta). */
  paradasSubst?: number;
  /** Momento (fase e minuto) da última parada usada: várias trocas no mesmo minuto contam uma vez. */
  ultimaParada?: string;
  amarelos: Record<string, number>;
  gols: number;
  /** Controlado pelo usuário (a IA não substitui por ele). */
  controlado: boolean;
  /** Lesionados ainda em campo esperando o técnico (só times controlados). */
  lesionados: string[];
  /** Números do jogo (posse em minutos com a bola). */
  stats: EstatisticasJogo;
}

/** Algo que para o jogo até o técnico humano mexer no time. */
export interface Parada {
  motivo: 'lesao' | 'expulsao';
  jogadorId: string;
  clubeId: string;
}

export interface PartidaAoVivo {
  partidaId: string;
  campeonatoId: string;
  mandante: LadoAoVivo;
  visitante: LadoAoVivo;
  publico: number;
  eventos: EventoPartida[];
  /** Narração lance a lance (só nos jogos narrados). */
  lances: Lance[];
  narrar: boolean;
  /** Jogo decisivo de copa: gols que mandante e visitante trazem da ida (jogo único = [0, 0]). */
  vantagem?: [number, number];
  /** Resultado da disputa de pênaltis, quando houve. */
  penaltis?: [number, number];
  /** Pressão da torcida do mandante (0–1): estádio cheio e grande pesa mais a favor da casa. */
  mando?: number;
}

export type Fase = 'pre' | 'primeiro' | 'intervalo' | 'segundo' | 'fim';

export interface RodadaAoVivo {
  ano: number;
  rodada: number;
  fase: Fase;
  /** Minuto corrido do tempo atual (1–45 no 1º tempo, 46–90 no 2º), contando acréscimos. */
  minuto: number;
  acrescimos: [number, number];
  partidas: PartidaAoVivo[];
  rng: number;
  /** Energia de cada jogador dos times em campo nesta rodada (0–100). */
  energia: Record<string, number>;
  /** Lesões e expulsões nos times dos usuários: o jogo para até eles ajustarem. */
  paradas: Parada[];
}

// ------------------------------------------------------------------ início

export interface OpcoesRodada {
  /** Clubes cujos jogos são narrados e cujos times os usuários controlam. */
  usuarioIds?: string[];
}

/** Prepara a rodada atual: escalações, público e acréscimos. Não altera o estado. */
export function iniciarRodada(estado: EstadoJogo, opcoes: OpcoesRodada = {}): RodadaAoVivo {
  const rng = new Rng(estado.rng);
  const elencos = new Map<string, Jogador[]>();
  for (const j of Object.values(estado.jogadores)) {
    const l = elencos.get(j.clubeId);
    if (l) l.push(j);
    else elencos.set(j.clubeId, [j]);
  }
  const humanos = new Set(clubesHumanos(estado));
  const controlados = new Set(opcoes.usuarioIds ?? []);

  const escDe = (clubeId: string): Escalacao => {
    const elenco = elencos.get(clubeId) ?? [];
    const atual = estado.escalacoes[clubeId];
    if (!humanos.has(clubeId) || !atual) return escalarAutomatico(elenco, atual?.formacao ?? '4-4-2');
    return completarEscalacao(atual, elenco);
  };
  const lado = (clubeId: string): LadoAoVivo => {
    const esc = escDe(clubeId);
    return {
      clubeId,
      esc: structuredClone(esc),
      escInicial: esc,
      sairam: [],
      expulsos: [],
      substituicoes: 0,
      amarelos: {},
      gols: 0,
      controlado: controlados.has(clubeId),
      lesionados: [],
      stats: { posse: 0, finalizacoes: 0, noGol: 0, desarmes: 0, faltas: 0 },
    };
  };

  const partidas: PartidaAoVivo[] = [];
  for (const p of estado.partidas) {
    if (p.rodada !== estado.rodadaAtual) continue;
    const mandante = estado.clubes[p.mandanteId]!;
    const ocupacao = Math.min(1, Math.max(0.05, ocupacaoDoJogo(estado, p) * (1 + rng.normal(0, 0.07))));
    const narrar = controlados.has(p.mandanteId) || controlados.has(p.visitanteId);
    const ladoM = lado(p.mandanteId);
    const ladoV = lado(p.visitanteId);
    // Visitante da IA escolhe a camisa que não se confunde com a do mandante.
    if (!humanos.has(p.visitanteId)) {
      const camisa = camisaContra(
        estado.clubes[p.visitanteId]!,
        uniformesDo(mandante)[ladoM.esc.camisa ?? 0] ?? uniformesDo(mandante)[0],
      );
      ladoV.esc.camisa = ladoV.escInicial.camisa = camisa;
    }
    const publico = Math.round(mandante.capacidade * ocupacao);
    partidas.push({
      partidaId: p.id,
      campeonatoId: p.campeonatoId,
      mandante: ladoM,
      visitante: ladoV,
      publico,
      mando: pressaoDaTorcida(publico, mandante.capacidade),
      eventos: [],
      lances: [],
      narrar,
      vantagem: vantagemTrazida(estado, p),
    });
  }
  const ao: RodadaAoVivo = {
    ano: estado.ano,
    rodada: estado.rodadaAtual,
    fase: 'pre',
    minuto: 0,
    acrescimos: [rng.int(0, 3), rng.int(2, 6)],
    partidas,
    rng: rng.estado,
    energia: Object.fromEntries(
      partidas
        .flatMap((p) => [...(elencos.get(p.mandante.clubeId) ?? []), ...(elencos.get(p.visitante.clubeId) ?? [])])
        .map((j) => [j.id, j.energia ?? 100]),
    ),
    paradas: [],
  };
  return ao;
}

// ------------------------------------------------------------------ andamento

const PESO_GOL: Record<Posicao, number> = {
  ATA: 6,
  PE: 4,
  PD: 4,
  MEI: 3,
  MC: 1.5,
  VOL: 1,
  LD: 0.6,
  LE: 0.6,
  ZAG: 0.5,
  GOL: 0.01,
};
const PESO_ASSIST: Record<Posicao, number> = {
  MEI: 5,
  PE: 4,
  PD: 4,
  MC: 3,
  ATA: 2.5,
  LD: 2,
  LE: 2,
  VOL: 1.5,
  ZAG: 0.5,
  GOL: 0.1,
};

export function tempoDeJogo(ao: RodadaAoVivo): { minuto: number; acrescimo: number; texto: string } {
  const m = ao.minuto;
  if (ao.fase === 'primeiro' && m > 45) return { minuto: 45, acrescimo: m - 45, texto: `45+${m - 45}'` };
  if (ao.fase === 'segundo' && m > 90) return { minuto: 90, acrescimo: m - 90, texto: `90+${m - 90}'` };
  if (ao.fase === 'intervalo') return { minuto: 45, acrescimo: 0, texto: 'Intervalo' };
  if (ao.fase === 'fim') return { minuto: 90, acrescimo: 0, texto: 'Fim' };
  return { minuto: m, acrescimo: 0, texto: `${m}'` };
}

/** Avança um minuto em todos os jogos. Retorna false quando não há o que avançar (intervalo ou fim). */
export function avancarMinuto(ao: RodadaAoVivo, estado: EstadoJogo): boolean {
  if (ao.fase === 'fim') return false;
  if (ao.fase === 'intervalo') {
    ao.fase = 'segundo';
    ao.minuto = 45;
    for (const p of ao.partidas) narrar(p, ao, 'inicio', 'Começa o segundo tempo!', undefined, "46'");
  }
  const rng = new Rng(ao.rng);
  if (ao.fase === 'pre') {
    ao.fase = 'primeiro';
    for (const p of ao.partidas) {
      const m = estado.clubes[p.mandante.clubeId]!;
      const v = estado.clubes[p.visitante.clubeId]!;
      narrar(
        p,
        ao,
        'inicio',
        `Rola a bola no ${m.estadio}! ${m.nome} x ${v.nome}, com ${p.publico.toLocaleString('pt-BR')} torcedores.${
          (p.mando ?? 0.6) >= 0.75
            ? ' A casa está cheia e a torcida empurra o time da casa!'
            : (p.mando ?? 0.6) < 0.3
              ? ' Estádio vazio: pouca pressão da torcida.'
              : ''
        }`,
        undefined,
        "0'",
      );
      for (const l of [p.mandante, p.visitante]) {
        const c = quemExerce(l.esc, estado.jogadores, 'capitao');
        if (c)
          narrar(
            p,
            ao,
            'inicio',
            `${c.nome} é o capitão ${estado.clubes[l.clubeId]!.feminino ? 'da' : 'do'} ${estado.clubes[l.clubeId]!.nome}.`,
            l.clubeId,
            "0'",
          );
      }
    }
  }
  ao.minuto++;
  for (const p of ao.partidas) jogarMinuto(p, ao, estado, rng);

  const fimDoTempo = ao.fase === 'primeiro' ? 45 + ao.acrescimos[0] : 90 + ao.acrescimos[1];
  if (ao.minuto >= fimDoTempo) {
    const primeiro = ao.fase === 'primeiro';
    for (const p of ao.partidas) {
      const placar = placarTexto(p, estado);
      narrar(p, ao, primeiro ? 'intervalo' : 'fim', primeiro ? `Fim do primeiro tempo: ${placar}.` : `Fim de jogo! ${placar}.`);
    }
    if (!primeiro) for (const p of ao.partidas) decidirNosPenaltis(p, ao, estado, rng);
    ao.fase = primeiro ? 'intervalo' : 'fim';
  }
  ao.rng = rng.estado;
  return true;
}

/** Joga a rodada até o fim, sem pausas (IA comanda todos os times sem controle). */
export function simularAteOFim(ao: RodadaAoVivo, estado: EstadoJogo) {
  while (ao.fase !== 'fim') avancarMinuto(ao, estado);
}

/** Mata-mata empatado no agregado: disputa de pênaltis com quem terminou em campo. */
function decidirNosPenaltis(p: PartidaAoVivo, ao: RodadaAoVivo, estado: EstadoJogo, rng: Rng) {
  if (!p.vantagem) return;
  const totalM = p.mandante.gols + p.vantagem[0];
  const totalV = p.visitante.gols + p.vantagem[1];
  if (totalM !== totalV) return;
  const lado = (l: LadoAoVivo) => {
    const jogadores = emCampo(l, estado).map((x) => x.j);
    return { clubeId: l.clubeId, batedores: jogadores, goleiro: jogadores.find((j) => j.posicao === 'GOL') };
  };
  const { placar, cobrancas } = disputarPenaltis(rng, [lado(p.mandante), lado(p.visitante)]);
  p.penaltis = placar;
  const nome = (id: string) => estado.clubes[id]!.nome;
  const agregado = p.vantagem[0] || p.vantagem[1] ? ` no agregado (${totalM} x ${totalV})` : '';
  narrar(p, ao, 'fim', `Empate${agregado}! A vaga será decidida nos pênaltis.`, undefined, 'Pên');
  const parcial: [number, number] = [0, 0];
  for (const c of cobrancas) {
    const i = c.clubeId === p.mandante.clubeId ? 0 : 1;
    if (c.convertida) parcial[i]++;
    const j = estado.jogadores[c.jogadorId]!;
    narrar(
      p,
      ao,
      c.convertida ? 'gol' : 'defesa',
      `${j.nome} (${nome(c.clubeId)}) ${c.convertida ? 'converte' : rng.chance(0.6) ? 'para no goleiro' : 'manda para fora'}! ${parcial[0]} x ${parcial[1]}.`,
      c.clubeId,
      'Pên',
    );
  }
  const venc = placar[0] > placar[1] ? p.mandante.clubeId : p.visitante.clubeId;
  narrar(
    p,
    ao,
    'fim',
    `${nome(venc)} vence nos pênaltis por ${Math.max(...placar)} a ${Math.min(...placar)} e se classifica!`,
    venc,
    'Pên',
  );
}

function placarTexto(p: PartidaAoVivo, estado: EstadoJogo) {
  return `${estado.clubes[p.mandante.clubeId]!.nome} ${p.mandante.gols} x ${p.visitante.gols} ${estado.clubes[p.visitante.clubeId]!.nome}`;
}

function narrar(p: PartidaAoVivo, ao: RodadaAoVivo, tipo: TipoLance, texto: string, clubeId?: string, quando?: string) {
  if (!p.narrar) return;
  p.lances.push({ quando: quando ?? tempoDeJogo(ao).texto, tipo, texto, clubeId });
}

const emCampo = (l: LadoAoVivo, estado: EstadoJogo): { j: Jogador; pos: Posicao; i: number }[] =>
  l.esc.titulares.flatMap((id, i) => {
    const j = estado.jogadores[id];
    return j && !l.lesionados.includes(id) ? [{ j, pos: posicoesDa(l.esc)[i]!, i }] : [];
  });

function jogarMinuto(p: PartidaAoVivo, ao: RodadaAoVivo, estado: EstadoJogo, rng: Rng) {
  const { minuto, acrescimo } = tempoDeJogo(ao);
  const lados = [p.mandante, p.visitante] as const;
  const forcas = lados.map((l) => forcaDoTime(l.esc, estado.jogadores, ao.energia));
  const nome = (l: LadoAoVivo) => estado.clubes[l.clubeId]!.nome;

  lados.forEach((l, k) => {
    const adv = lados[1 - k]!;
    const f = forcas[k]!;
    const fa = forcas[1 - k]!;
    const jogadores = emCampo(l, estado);
    if (jogadores.length === 0) return;
    const linha = jogadores.filter((x) => x.pos !== 'GOL');
    const evento = (e: Omit<EventoPartida, 'minuto' | 'clubeId'>) =>
      p.eventos.push({ minuto, ...(acrescimo ? { acrescimo } : {}), clubeId: l.clubeId, ...e });

    const s = (l.stats ??= { posse: 0, finalizacoes: 0, noGol: 0, desarmes: 0, faltas: 0 });
    // Posse: quem tem meio-campo e ataque melhores fica mais com a bola.
    const peso = (x: typeof f) => x.setores.MEI * 1.4 + x.ataque * 0.6;
    s.posse += peso(f) ** 3 / (peso(f) ** 3 + peso(fa) ** 3);
    const meusMarcadores = jogadores.filter((x) => x.pos !== 'GOL' && ehMarcador(x.j)).length;
    if (rng.chance(0.16 * Math.sqrt(f.defesa / Math.max(fa.ataque, 1)) * (1 + 0.06 * (meusMarcadores - 3)))) s.desarmes++;
    if (rng.chance(0.15)) s.faltas++;

    // Gol: mesma média de gols do modelo de Poisson, distribuída pelos minutos.
    // O mando depende da torcida: casa cheia empurra o mandante; estádio vazio quase não pesa.
    const mando = fatorMando(p.mando ?? 0.6, k === 0);
    const idsEmCampo = jogadores.map((x) => x.j.id);
    const batedorFalta = quemExerce(l.esc, estado.jogadores, 'falta', idsEmCampo);
    const batedorEscanteio = quemExerce(l.esc, estado.jogadores, 'escanteio', idsEmCampo);
    // Bons cobradores rendem um pouco mais na bola parada.
    const bolaParada =
      1 +
      ((batedorFalta ? notaFuncao(batedorFalta, 'falta') : 60) +
        (batedorEscanteio ? notaFuncao(batedorEscanteio, 'escanteio') : 60) -
        140) /
        2500;
    // Desarme e marcação do adversário: cada marcador acima da média (4,5) corta 2,5% das chances; abaixo, sobra espaço.
    const defensores = emCampo(adv, estado).filter((x) => x.pos !== 'GOL' && x.pos !== 'ATA');
    const marcadores = defensores.filter((x) => ehMarcador(x.j)).length;
    const fatorMarcacao = Math.max(0.88, Math.min(1.08, 1 - 0.025 * (marcadores - 4.5)));
    // Cabeceio na defesa: zagueiros e volantes bons pelo alto afastam os escanteios.
    const cabeceioDefesa = defensores.filter((x) => tem(x.j, 'cabeceio')).length;
    const lambda = (golsEsperados(f.ataque, fa.defesa, mando) * Math.max(0.95, Math.min(1.05, bolaParada)) * fatorMarcacao) / 90;
    if (rng.chance(lambda)) {
      s.finalizacoes++;
      s.noGol++;
      const tipoGol = rng.next();
      const chanceFalta = batedorFalta ? 0.03 + Math.max(0, notaFuncao(batedorFalta, 'falta') - 65) / 500 : 0;
      const pegar = (j: Jogador | undefined) => (j ? jogadores.find((x) => x.j.id === j.id) : undefined);
      let autor = rng.pickPeso(jogadores, (x) => PESO_GOL[x.pos] * (x.j.forca / 60) ** 2 * pesoGol(x.j));
      let assist: (typeof jogadores)[number] | undefined;
      let texto: string | undefined;
      let afastado = false;
      const batedorPenalti = pegar(quemExerce(l.esc, estado.jogadores, 'penalti', idsEmCampo));
      if (tipoGol < chanceFalta && pegar(batedorFalta)) {
        autor = pegar(batedorFalta)!;
        texto = `GOOOOL DE FALTA! ${autor.j.nome} cobra com categoria, a bola passa por cima da barreira e morre no ângulo! ${'{placar}'}.`;
      } else if (tipoGol < chanceFalta + 0.07 && batedorPenalti) {
        autor = batedorPenalti;
        texto = `PÊNALTI PARA O ${nome(l).toUpperCase()}! ${autor.j.nome} bate, desloca o goleiro e marca! ${'{placar}'}.`;
      } else if (tipoGol < chanceFalta + 0.21 && pegar(batedorEscanteio)) {
        const cobrador = pegar(batedorEscanteio)!;
        const area = linha.filter((x) => x.j.id !== cobrador.j.id);
        // Cada defensor bom de cabeça afasta 12% dos escanteios perigosos (até 45%).
        const cabeceiosAtaque = area.filter((x) => tem(x.j, 'cabeceio')).length;
        if (rng.chance(Math.min(0.45, 0.12 * cabeceioDefesa) * (cabeceiosAtaque ? 0.8 : 1))) {
          const zagueiro = rng.pick(defensores.filter((x) => tem(x.j, 'cabeceio')));
          if (p.narrar)
            narrar(
              p,
              ao,
              'defesa',
              `Escanteio para o ${nome(l)}: ${cobrador.j.nome} cobra fechado, mas ${zagueiro.j.nome} sobe mais alto e afasta de cabeça!`,
              l.clubeId,
            );
          afastado = true;
        } else if (area.length) {
          autor = rng.pickPeso(
            area,
            (x) =>
              (x.pos === 'ZAG' ? 3 : x.pos === 'ATA' ? 3.5 : x.pos === 'VOL' ? 1.5 : 1) *
              ((x.j.caracteristicas ?? []).includes('cabeceio') ? 2.5 : 1),
          );
          assist = cobrador;
          texto = `GOOOOL DE ESCANTEIO! ${cobrador.j.nome} cobra na medida e ${autor.j.nome} sobe mais que todo mundo para cabecear! ${'{placar}'}.`;
        }
      }
      if (afastado) {
        // O escanteio foi afastado: conta só como finalização bloqueada.
        s.noGol--;
      } else {
        if (!texto) {
          const outros = linha.filter((x) => x.j.id !== autor.j.id);
          // Cruzamento: quem cruza bem dá mais assistências, ainda mais se o autor (ou a área) é bom de cabeça.
          const cabeceadores = linha.filter((x) => tem(x.j, 'cabeceio')).length;
          const pesoPasse = (x: (typeof outros)[number]) =>
            PESO_ASSIST[x.pos] *
            pesoAssistencia(x.j) *
            (tem(x.j, 'cruzamento') ? (tem(autor.j, 'cabeceio') ? 2 : 1) * (1 + 0.1 * Math.min(3, cabeceadores)) : 1);
          assist = outros.length && rng.chance(0.6) ? rng.pickPeso(outros, pesoPasse) : undefined;
          if (assist && tem(assist.j, 'cruzamento') && tem(autor.j, 'cabeceio') && rng.chance(0.7))
            texto = `GOOOOL DO ${nome(l).toUpperCase()}! ${assist.j.nome} cruza na medida e ${autor.j.nome} testa firme para o fundo da rede! ${'{placar}'}.`;
        }
        l.gols++;
        evento({ tipo: 'gol', jogadorId: autor.j.id, ...(assist ? { outroJogadorId: assist.j.id } : {}) });
        narrar(
          p,
          ao,
          'gol',
          texto
            ? texto.replace('{placar}', placarTexto(p, estado))
            : textoGol(rng, autor.j.nome, assist?.j.nome, nome(l), placarTexto(p, estado)),
          l.clubeId,
        );
      }
    } else if (rng.chance(0.105 * Math.min(2.2, (f.ataque / Math.max(fa.defesa, 1)) ** 2))) {
      // Finalização que não entrou: defesa do goleiro, trave ou para fora.
      s.finalizacoes++;
      const r = rng.next();
      if (r >= 0.07 && r < 0.42) s.noGol++;
      if (p.narrar && rng.chance(0.42)) {
        const autor = rng.pickPeso(jogadores, (x) => PESO_GOL[x.pos] * pesoGol(x.j));
        const goleiro = emCampo(adv, estado).find((x) => x.pos === 'GOL')?.j.nome ?? 'o goleiro';
        if (r < 0.07) narrar(p, ao, 'trave', `NA TRAVE! ${autor.j.nome} acerta o poste e o ${nome(l)} quase marca!`, l.clubeId);
        else if (r < 0.42)
          narrar(p, ao, 'defesa', rng.pick(DEFESAS).replace('{j}', autor.j.nome).replace('{g}', goleiro), l.clubeId);
        else narrar(p, ao, 'chance', rng.pick(CHANCES).replace('{j}', autor.j.nome).replace('{t}', nome(l)), l.clubeId);
      }
    }

    // Disciplina.
    // Quem marca (zagueiros, volantes, bons de desarme) leva mais cartão; quem já tem amarelo se cuida.
    const pesoCartao = (x: (typeof linha)[number]) =>
      (x.pos === 'ZAG' || x.pos === 'VOL' ? 1.4 : x.pos === 'ATA' || x.pos === 'MEI' ? 0.75 : 1) *
      (x.j.caracteristicas?.some((c) => c === 'marcacao' || c === 'desarme') ? 1.25 : 1) *
      (l.amarelos[x.j.id] ? 0.3 : 1);
    if (linha.length && rng.chance(2.1 / 90)) {
      const x = rng.pickPeso(linha, pesoCartao);
      const n = (l.amarelos[x.j.id] ?? 0) + 1;
      l.amarelos[x.j.id] = n;
      evento({ tipo: 'amarelo', jogadorId: x.j.id });
      if (n >= 2) {
        evento({ tipo: 'vermelho', jogadorId: x.j.id, motivo: 'segundo-amarelo' });
        retirar(l, x.j.id, true);
        if (l.controlado) ao.paradas.push({ motivo: 'expulsao', jogadorId: x.j.id, clubeId: l.clubeId });
        narrar(
          p,
          ao,
          'vermelho',
          `Segundo amarelo para ${x.j.nome}! Está expulso e o ${nome(l)} fica com um a menos.`,
          l.clubeId,
        );
      } else {
        narrar(p, ao, 'amarelo', rng.pick(AMARELOS).replace('{j}', x.j.nome).replace('{t}', nome(l)), l.clubeId);
      }
    } else if (linha.length && rng.chance(0.06 / 90)) {
      const x = rng.pickPeso(linha, pesoCartao);
      const motivo = rng.pickPeso(MOTIVOS_DIRETO, (m) => m[1] * (m[0] === 'ultimo-homem' && x.pos !== 'ZAG' ? 0.3 : 1))[0];
      evento({ tipo: 'vermelho', jogadorId: x.j.id, motivo });
      retirar(l, x.j.id, true);
      if (l.controlado) ao.paradas.push({ motivo: 'expulsao', jogadorId: x.j.id, clubeId: l.clubeId });
      narrar(
        p,
        ao,
        'vermelho',
        `VERMELHO DIRETO! ${NARRACAO_EXPULSAO[motivo].replace('{j}', x.j.nome)} O ${nome(l)} fica com um a menos.`,
        l.clubeId,
      );
    }

    // Cansaço: cada minuto em campo gasta energia (mais nos veteranos).
    for (const x of emCampo(l, estado)) {
      const antes = ao.energia[x.j.id] ?? 100;
      const depois = Math.max(0, antes - gastoPorMinuto(x.j, ao.ano, x.pos, l.esc.estilo) * (0.85 + rng.next() * 0.3));
      ao.energia[x.j.id] = depois;
      if (antes >= ENERGIA_CANSADO && depois < ENERGIA_CANSADO) {
        narrar(p, ao, 'cansaco', rng.pick(CANSACO).replace('{j}', x.j.nome).replace('{t}', nome(l)), l.clubeId);
      }
    }

    // Lesão: quem está esgotado se machuca com mais facilidade.
    const atuais = emCampo(l, estado);
    const risco = atuais.reduce((s, x) => s + Math.max(0, 40 - (ao.energia[x.j.id] ?? 100)), 0) / 40 / 11;
    if (atuais.length && rng.chance((0.1 / 90) * (1 + 2 * risco))) {
      const x = rng.pickPeso(atuais, (y) => 1 + Math.max(0, 40 - (ao.energia[y.j.id] ?? 100)) / 10);
      evento({ tipo: 'lesao', jogadorId: x.j.id });
      narrar(p, ao, 'lesao', `${x.j.nome} sente uma lesão e não tem condições de continuar.`, l.clubeId);
      if (l.controlado) {
        // Fica caído em campo (com o "+") até o técnico decidir quem entra.
        l.lesionados.push(x.j.id);
        ao.paradas.push({ motivo: 'lesao', jogadorId: x.j.id, clubeId: l.clubeId });
      } else if (!substituirIA(p, ao, l, estado, x.i)) {
        retirar(l, x.j.id, false);
      }
    }

    // Substituições da IA no segundo tempo: tira primeiro quem está mais cansado.
    // Guarda sempre uma parada para o caso de lesão.
    if (!l.controlado && ao.fase === 'segundo' && [60, 70, 80].includes(minuto) && !acrescimo && paradasRestantes(l) > 1) {
      const candidatos = emCampo(l, estado).filter((x) => x.pos !== 'GOL');
      const energia = (x: (typeof candidatos)[number]) => ao.energia[x.j.id] ?? 100;
      // Até dois esgotados por vez; se ninguém está mal, às vezes mexe por opção.
      const exaustos = candidatos
        .filter((x) => energia(x) < 45)
        .sort((a, b) => energia(a) - energia(b))
        .slice(0, 2);
      if (exaustos.length) for (const x of exaustos) substituirIA(p, ao, l, estado, x.i);
      else if (candidatos.length && rng.chance(0.35)) {
        const cansado = candidatos.reduce((a, b) => (energia(b) < energia(a) ? b : a));
        substituirIA(p, ao, l, estado, energia(cansado) < 65 ? cansado.i : rng.pick(candidatos).i);
      }
    }
  });
}

/** Tira o jogador de campo, deixando a vaga vazia. */
function retirar(l: LadoAoVivo, jogadorId: string, expulso: boolean) {
  const i = l.esc.titulares.indexOf(jogadorId);
  if (i >= 0) l.esc.titulares[i] = '';
  l.sairam.push(jogadorId);
  if (expulso) l.expulsos.push(jogadorId);
}

function reservasDisponiveis(l: LadoAoVivo, estado: EstadoJogo): Jogador[] {
  const fora = new Set([...l.esc.titulares, ...l.sairam]);
  const banco = l.escInicial.reservas && new Set(l.escInicial.reservas);
  return Object.values(estado.jogadores).filter(
    (j) => j.clubeId === l.clubeId && disponivel(j) && !fora.has(j.id) && (!banco || banco.has(j.id)),
  );
}

/** Paradas para substituir que ainda restam ao time. */
export const paradasRestantes = (l: LadoAoVivo) => MAX_PARADAS_SUBSTITUICAO - (l.paradasSubst ?? 0);

/** O time pode substituir agora? No intervalo, ou numa parada já aberta neste minuto, é livre. */
export function podeParar(ao: RodadaAoVivo, l: LadoAoVivo): boolean {
  if (ao.fase === 'intervalo' || ao.fase === 'pre') return true;
  return l.ultimaParada === `${ao.fase}-${ao.minuto}` || paradasRestantes(l) > 0;
}

/** Conta a parada (uma vez por minuto); fora do intervalo. */
function usarParada(ao: RodadaAoVivo, l: LadoAoVivo) {
  if (ao.fase === 'intervalo' || ao.fase === 'pre') return;
  const agora = `${ao.fase}-${ao.minuto}`;
  if (l.ultimaParada === agora) return;
  l.ultimaParada = agora;
  l.paradasSubst = (l.paradasSubst ?? 0) + 1;
}

function substituirIA(p: PartidaAoVivo, ao: RodadaAoVivo, l: LadoAoVivo, estado: EstadoJogo, vaga: number): boolean {
  if (l.substituicoes >= MAX_SUBSTITUICOES || !podeParar(ao, l)) return false;
  const pos = posicoesDa(l.esc)[vaga]!;
  const reservas = reservasDisponiveis(l, estado);
  if (!reservas.length) return false;
  const valor = (j: Jogador) => rendimento(j, pos) * fatorEnergia(ao.energia[j.id] ?? j.energia ?? 100);
  const entra = reservas.reduce((a, b) => (valor(b) > valor(a) ? b : a));
  if (rendimento(entra, pos) < 25 && SETOR_DA_POSICAO[pos] !== 'GOL') return false;
  const saiId = l.esc.titulares[vaga]!;
  if (saiId) l.sairam.push(saiId);
  l.esc.titulares[vaga] = entra.id;
  l.substituicoes++;
  usarParada(ao, l);
  registrarSubstituicao(p, ao, l, estado, entra.id, saiId);
  return true;
}

function registrarSubstituicao(
  p: PartidaAoVivo,
  ao: RodadaAoVivo,
  l: LadoAoVivo,
  estado: EstadoJogo,
  entraId: string,
  saiId: string,
) {
  const { minuto, acrescimo } = tempoDeJogo(ao);
  p.eventos.push({
    minuto: ao.fase === 'intervalo' ? 46 : minuto,
    ...(acrescimo ? { acrescimo } : {}),
    tipo: 'substituicao',
    clubeId: l.clubeId,
    jogadorId: entraId,
    ...(saiId ? { outroJogadorId: saiId } : {}),
  });
  const sai = estado.jogadores[saiId]?.nome;
  const entra = estado.jogadores[entraId]!.nome;
  narrar(
    p,
    ao,
    'substituicao',
    sai
      ? `Substituição no ${estado.clubes[l.clubeId]!.nome}: sai ${sai}, entra ${entra}.`
      : `${entra} entra no ${estado.clubes[l.clubeId]!.nome}.`,
    l.clubeId,
  );
}

// ------------------------------------------------------------------ alterações do usuário

export interface ResultadoAlteracao {
  ok: boolean;
  erro?: string;
}

/** Jogadores que podem entrar: do elenco, aptos, que não estão em campo e não saíram. */
export function reservasDoLado(ao: RodadaAoVivo, clubeId: string, estado: EstadoJogo): Jogador[] {
  const l = ladoDe(ao, clubeId);
  return l ? reservasDisponiveis(l, estado) : [];
}

export function ladoDe(ao: RodadaAoVivo, clubeId: string): LadoAoVivo | undefined {
  for (const p of ao.partidas) {
    if (p.mandante.clubeId === clubeId) return p.mandante;
    if (p.visitante.clubeId === clubeId) return p.visitante;
  }
  return undefined;
}

/** Quantos estão em campo agora no máximo (11 menos os expulsos). */
export const maximoEmCampo = (l: LadoAoVivo) => 11 - l.expulsos.length;

/**
 * Aplica a nova escalação do usuário durante o jogo: substituições (até 5),
 * troca de posições, esquema e postura. Valida tudo antes de mudar.
 */
export function alterarEscalacao(ao: RodadaAoVivo, estado: EstadoJogo, clubeId: string, nova: Escalacao): ResultadoAlteracao {
  const l = ladoDe(ao, clubeId);
  const p = ao.partidas.find((x) => x.mandante === l || x.visitante === l);
  if (!l || !p) return { ok: false, erro: 'Seu time não joga nesta rodada.' };
  // Lesionado que não foi trocado sai de campo e o time fica com um a menos; expulso nunca volta (nem por uma tela desatualizada).
  nova = {
    ...nova,
    titulares: nova.titulares.map((id) => (l.lesionados.includes(id) || l.expulsos.includes(id) ? '' : id)),
  };
  const ids = nova.titulares.filter(Boolean);
  if (new Set(ids).size !== ids.length) return { ok: false, erro: 'Jogador repetido na escalação.' };
  if (ids.length > maximoEmCampo(l))
    return { ok: false, erro: `Com ${l.expulsos.length} expulso(s), só ${maximoEmCampo(l)} podem estar em campo.` };
  const antes = new Set(l.esc.titulares.filter(Boolean));
  const saidos = new Set(l.sairam);
  for (const id of ids) {
    const j = estado.jogadores[id];
    if (!j || j.clubeId !== clubeId) return { ok: false, erro: 'Jogador de outro clube.' };
    if (saidos.has(id)) return { ok: false, erro: `${j.nome} já saiu do jogo e não pode voltar.` };
    if (!antes.has(id) && !disponivel(j)) return { ok: false, erro: `${j.nome} não está disponível.` };
    if (!antes.has(id) && l.escInicial.reservas && !l.escInicial.reservas.includes(id))
      return { ok: false, erro: `${j.nome} não está no banco de reservas.` };
  }
  const entram = ids.filter((id) => !antes.has(id));
  if (l.substituicoes + entram.length > MAX_SUBSTITUICOES) {
    return { ok: false, erro: `Restam só ${MAX_SUBSTITUICOES - l.substituicoes} substituição(ões).` };
  }
  if (entram.length && !podeParar(ao, l)) {
    return {
      ok: false,
      erro: `Seu time já usou as ${MAX_PARADAS_SUBSTITUICAO} paradas para substituir (no intervalo é livre).`,
    };
  }
  const saem = [...antes].filter((id) => !ids.includes(id));

  // Aplica.
  const esquemaMudou = nova.formacao !== l.esc.formacao;
  const posturaMudou = (nova.estilo ?? 'equilibrado') !== (l.esc.estilo ?? 'equilibrado');
  l.esc = {
    ...l.esc,
    formacao: nova.formacao,
    estilo: nova.estilo,
    titulares: [...nova.titulares],
    posicoes: nova.posicoes && posicoesValidas(nova) ? [...nova.posicoes] : undefined,
    capitao: nova.capitao ?? l.esc.capitao,
    cobradorFalta: nova.cobradorFalta ?? l.esc.cobradorFalta,
    cobradorEscanteio: nova.cobradorEscanteio ?? l.esc.cobradorEscanteio,
    cobradorPenalti: nova.cobradorPenalti ?? l.esc.cobradorPenalti,
  };
  saem.forEach((id, k) => {
    l.sairam.push(id);
    if (entram[k]) registrarSubstituicao(p, ao, l, estado, entram[k]!, id);
  });
  for (const id of entram.slice(saem.length)) registrarSubstituicao(p, ao, l, estado, id, '');
  l.substituicoes += entram.length;
  if (entram.length) usarParada(ao, l);
  if (esquemaMudou || posturaMudou) {
    const partes = [
      esquemaMudou && `passa a jogar no ${nova.formacao}`,
      posturaMudou && `adota postura ${ESTILOS[nova.estilo ?? 'equilibrado'].nome.toLowerCase()}`,
    ].filter(Boolean);
    narrar(
      p,
      ao,
      'tatica',
      `O técnico ${estado.clubes[clubeId]!.feminino ? 'da' : 'do'} ${estado.clubes[clubeId]!.nome} mexe no time: ${partes.join(' e ')}.`,
      clubeId,
    );
  }
  l.lesionados = [];
  ao.paradas = ao.paradas.filter((x) => x.clubeId !== clubeId);
  return { ok: true };
}

/** Reorganiza quem está em campo num novo esquema, sem tirar nem pôr ninguém. */
export function reorganizarEmCampo(esc: Escalacao, formacao: Escalacao['formacao'], estado: EstadoJogo): Escalacao {
  const jogadores = esc.titulares.map((id) => estado.jogadores[id]).filter((j): j is Jogador => !!j);
  const { posicoes: _p, ...resto } = esc;
  return { ...resto, formacao, titulares: encaixar(jogadores, formacao) };
}

// ------------------------------------------------------------------ textos

const CANSACO = [
  '{j} está com a língua de fora: o cansaço já pesa.',
  '{j} sente o desgaste e mal consegue acompanhar a jogada.',
  'O {t} sente o ritmo: {j} pede para respirar e está esgotado.',
  '{j} põe as mãos nos joelhos. Está sem pernas.',
];

function textoGol(rng: Rng, autor: string, assist: string | undefined, time: string, placar: string): string {
  const modelos = assist
    ? [
        `GOOOOL DO ${time.toUpperCase()}! ${assist} cruza e ${autor} manda para o fundo da rede! ${placar}.`,
        `GOOOOL! Tabela rápida, ${assist} serve e ${autor} só empurra! ${placar}.`,
        `É GOL DO ${time.toUpperCase()}! Lançamento de ${assist} e ${autor} finaliza sem chances! ${placar}.`,
      ]
    : [
        `GOOOOL DO ${time.toUpperCase()}! ${autor} arrisca de longe e acerta o ângulo! ${placar}.`,
        `GOOOOL! ${autor} aproveita o rebote e não perdoa! ${placar}.`,
        `É GOL! Jogada individual de ${autor}, que bate firme! ${placar}.`,
      ];
  return rng.pick(modelos);
}

const DEFESAS = [
  'Que defesa de {g}! {j} bateu forte e o goleiro espalmou.',
  '{j} finaliza colocado, mas {g} está atento e encaixa.',
  '{g} faz milagre na cabeçada de {j}!',
];
const CHANCES = [
  '{j} arrisca de fora da área... por cima do gol.',
  'Finalização de {j}, a bola passa raspando a trave!',
  'O {t} chega com {j}, que manda para fora.',
  '{j} recebe na cara do gol e isola! Que chance perdida!',
];
/** Motivos de vermelho direto e peso de sorteio. */
const MOTIVOS_DIRETO: [MotivoExpulsao, number][] = [
  ['falta-dura', 4],
  ['ultimo-homem', 3],
  ['mao', 1],
  ['reclamacao', 1.2],
  ['cotovelada', 1],
  ['agressao', 0.6],
];
const NARRACAO_EXPULSAO: Record<MotivoExpulsao, string> = {
  'segundo-amarelo': 'Segundo amarelo para {j}!',
  'falta-dura': '{j} entra com a sola, de forma violenta, e o árbitro não hesita.',
  'ultimo-homem': '{j} derruba o atacante que saía cara a cara: era o último homem.',
  mao: '{j} tira com a mão uma bola que ia entrar!',
  reclamacao: '{j} xinga o árbitro e leva o vermelho na hora!',
  cotovelada: '{j} dá uma cotovelada no rosto do adversário!',
  agressao: '{j} perde a cabeça e agride o adversário! Confusão em campo!',
};

const AMARELOS = [
  'Cartão amarelo para {j} ({t}) por falta dura.',
  '{j} chega atrasado e recebe o amarelo.',
  'O árbitro mostra o amarelo para {j} por reclamação.',
];
