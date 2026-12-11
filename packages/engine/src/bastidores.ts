import { CAPACIDADE_MAX, CUSTO_POR_LUGAR, duracaoObra } from './clube';
import { ehUsuario } from './confianca';
import { rodadaEquivalente } from './copa';
import { movimentar } from './financas';
import { dinheiroCurto, janelaAberta, NOME_POSICAO, publicar } from './noticias';
import type { Rng } from './rng';
import type { Clube, EstadoJogo, PadraoCamisa } from './tipos';
import { PADROES, uniformesDo } from './uniformes';

/**
 * Bastidores: o que vaza para a imprensa fora das quatro linhas. Camisas novas
 * dos clubes da IA, obras nos estádios e sondagens de mercado viram notícia.
 */

const campeonatoDe = (estado: EstadoJogo, clubeId: string) => estado.campeonatos.find((c) => c.clubeIds.includes(clubeId))?.id;
const o = (c: Clube) => (c.feminino ? 'a' : 'o');

/** Clubes da IA que disputam algum campeonato nesta temporada. */
function clubesDaIA(estado: EstadoJogo): Clube[] {
  const ids = new Set(estado.campeonatos.flatMap((c) => c.clubeIds));
  return Object.values(estado.clubes).filter((c) => ids.has(c.id) && !ehUsuario(estado, c.id));
}

/** Começo de temporada: vazam camisas novas e alguns clubes anunciam obras no estádio. */
export function bastidoresDaTemporada(estado: EstadoJogo, rng: Rng) {
  const ia = clubesDaIA(estado);

  // Camisas: alguns clubes (os maiores com mais frequência) mudam o desenho da 1ª camisa.
  const lancam = new Set<Clube>();
  for (let k = 0; k < Math.min(6, ia.length); k++) lancam.add(rng.pickPeso(ia, (c) => c.reputacao));
  for (const c of lancam) {
    const atuais = uniformesDo(c);
    const opcoes = (Object.keys(PADROES) as PadraoCamisa[]).filter((p) => p !== atuais[0].padrao);
    const padrao = rng.pick(opcoes);
    c.uniformes = [{ ...atuais[0], padrao }, atuais[1], atuais[2]];
    c.uniformesAno = estado.ano;
    publicar(estado, {
      tipo: 'bastidores',
      campeonatoId: campeonatoDe(estado, c.id),
      clubeIds: [c.id],
      titulo: `Vaza a nova camisa d${o(c)} ${c.nome}`,
      texto: `Fotos da 1ª camisa de ${estado.ano} caíram nas redes antes do lançamento: o modelo ${PADROES[padrao].toLowerCase()} divide a torcida d${o(c)} ${c.nome}.`,
    });
  }

  // Obras: clubes com caixa sobrando e estádio pequeno para a torcida ampliam.
  for (const c of ia) {
    if (c.obra || c.capacidade >= 45_000 || !rng.chance(0.06)) continue;
    const lugares = Math.min(CAPACIDADE_MAX - c.capacidade, rng.int(3, 10) * 1_000);
    const custo = lugares * CUSTO_POR_LUGAR;
    if (lugares <= 0 || c.caixa < custo * 3) continue;
    movimentar(estado, c.id, 'obras', -custo, `Ampliação: +${lugares.toLocaleString('pt-BR')} lugares`);
    c.obra = { lugares, restantes: duracaoObra(lugares) };
    publicar(estado, {
      tipo: 'bastidores',
      campeonatoId: campeonatoDe(estado, c.id),
      clubeIds: [c.id],
      titulo: `${c.nome} vai ampliar ${c.estadio}`,
      texto: `Documentos obtidos pela reportagem mostram que ${o(c)} ${c.nome} investe ${dinheiroCurto(custo)} para abrir mais ${lugares.toLocaleString('pt-BR')} lugares. A obra deve levar ${c.obra.restantes} datas.`,
    });
  }
}

/** Com a janela aberta, vazam sondagens: um clube da IA de olho num bom jogador de outro. */
export function bastidoresDaRodada(estado: EstadoJogo, rng: Rng) {
  if (!janelaAberta(rodadaEquivalente(estado, estado.rodadaAtual + 1)) || !rng.chance(0.6)) return;
  const ia = clubesDaIA(estado).filter((c) => c.caixa > 5_000_000);
  if (!ia.length) return;
  const interessado = rng.pickPeso(ia, (c) => c.reputacao ** 2);
  const alvos = Object.values(estado.jogadores).filter(
    (j) =>
      j.clubeId !== interessado.id && estado.clubes[j.clubeId] && !j.emprestimo && j.forca >= 68 && j.valor < interessado.caixa,
  );
  if (!alvos.length) return;
  const j = rng.pickPeso(alvos, (x) => x.forca - 60);
  const dono = estado.clubes[j.clubeId]!;
  publicar(estado, {
    tipo: 'bastidores',
    campeonatoId: campeonatoDe(estado, interessado.id),
    clubeIds: [interessado.id, dono.id],
    titulo: `${interessado.nome} sonda ${j.nome}, d${o(dono)} ${dono.nome}`,
    texto: `Nos bastidores, a diretoria d${o(interessado)} ${interessado.nome} já perguntou pelo ${NOME_POSICAO[j.posicao]} ${j.nome}, avaliado em ${dinheiroCurto(j.valor)}. Por enquanto, nenhuma proposta oficial.`,
  });
}
