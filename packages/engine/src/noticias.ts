import { movimentar } from './financas';
import { rodadaEquivalente } from './copa';
import { calcularArtilharia, calcularClassificacao } from './classificacao';
import { ehUsuario } from './confianca';
import { acessosDiretos, campeaoDe, faseFinalDe, promovidosDe } from './fasefinal';
import { COMPOSICAO_ELENCO, salarioPara } from './gerador';
import type { Rng } from './rng';
import type { Campeonato, EstadoJogo, Jogador, Noticia, Partida, Posicao } from './tipos';

/**
 * Tudo o que acontece "fora do campo" a cada rodada: notícias sobre os jogos,
 * demissões de técnicos e o mercado de transferências entre clubes da IA.
 * O clube do usuário nunca é afetado pela IA (não perde jogadores nem o técnico).
 */

export const LIMITE_NOTICIAS = 400;

/** Marco temporal absoluto, para comparar rodadas de temporadas diferentes. */
export const marco = (ano: number, rodada: number) => ano * 100 + rodada;

type NovaNoticia = Omit<Noticia, 'id' | 'ano' | 'rodada'>;

export function publicar(estado: EstadoJogo, n: NovaNoticia) {
  estado.noticias.push({ id: estado.seqNoticia++, ano: estado.ano, rodada: estado.rodadaAtual, ...n });
  if (estado.noticias.length > LIMITE_NOTICIAS) estado.noticias.splice(0, estado.noticias.length - LIMITE_NOTICIAS);
}

function jaPublicada(estado: EstadoJogo, tipo: Noticia['tipo'], clubeId: string, campeonatoId?: string) {
  return estado.noticias.some(
    (n) =>
      n.ano === estado.ano &&
      n.tipo === tipo &&
      n.clubeIds[0] === clubeId &&
      (campeonatoId === undefined || n.campeonatoId === campeonatoId),
  );
}

export function dinheiroCurto(v: number): string {
  if (v >= 1e6) return `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  return `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`;
}

const nomeCamp = (c: Campeonato) => c.nome.replace('Brasileirão ', '');
const nomeClube = (e: EstadoJogo, id: string) => e.clubes[id]?.nome ?? id;
/** "o Flamengo" / "a Chapecoense" */
const oClube = (e: EstadoJogo, id: string) => `${e.clubes[id]?.feminino ? 'a' : 'o'} ${nomeClube(e, id)}`;
/** "do Flamengo" / "da Chapecoense" */
const doClube = (e: EstadoJogo, id: string) => `${e.clubes[id]?.feminino ? 'da' : 'do'} ${nomeClube(e, id)}`;

export const NOME_POSICAO: Record<Posicao, string> = {
  GOL: 'goleiro',
  LD: 'lateral-direito',
  LE: 'lateral-esquerdo',
  ZAG: 'zagueiro',
  VOL: 'volante',
  MC: 'meio-campista',
  MEI: 'meia',
  PE: 'ponta-esquerda',
  PD: 'ponta-direita',
  ATA: 'atacante',
};
/** Clube comandado pelo usuário (a IA não mexe nele). */
const doUsuario = (e: EstadoJogo, id: string) => ehUsuario(e, id);
const nomeJogador = (e: EstadoJogo, id: string) => e.jogadores[id]?.nome ?? '—';

/** Resultados mais recentes de um clube, do mais recente para o mais antigo. */
export function resultadosRecentes(estado: EstadoJogo, clubeId: string, n: number): ('V' | 'E' | 'D')[] {
  return estado.partidas
    .filter((p) => p.golsMandante !== null && (p.mandanteId === clubeId || p.visitanteId === clubeId))
    .sort((a, b) => b.rodada - a.rodada)
    .slice(0, n)
    .map((p) => {
      const pro = p.mandanteId === clubeId ? p.golsMandante! : p.golsVisitante!;
      const contra = p.mandanteId === clubeId ? p.golsVisitante! : p.golsMandante!;
      return pro > contra ? 'V' : pro === contra ? 'E' : 'D';
    });
}

function sequencia(resultados: ('V' | 'E' | 'D')[], tipo: 'V' | 'D'): number {
  let n = 0;
  while (n < resultados.length && resultados[n] === tipo) n++;
  return n;
}

export interface LesaoRodada {
  jogadorId: string;
  rodadas: number;
}

/** Líder de cada campeonato antes da rodada, para detectar troca de liderança. */
export function lideresAtuais(estado: EstadoJogo): Map<string, string | undefined> {
  return new Map(
    estado.campeonatos.map((c) => [
      c.id,
      calcularClassificacao(
        c.clubeIds,
        estado.partidas.filter((p) => p.campeonatoId === c.id),
      )[0]?.clubeId,
    ]),
  );
}

/** Notícias sobre os jogos da rodada recém-disputada (chamar antes de avançar rodadaAtual). */
export function noticiasDaRodada(estado: EstadoJogo, lideresAntes: Map<string, string | undefined>, lesoes: LesaoRodada[]) {
  const rodada = estado.rodadaAtual;
  const meusCamps = new Set(
    estado.campeonatos.filter((c) => estado.tecnicos.some((t) => c.clubeIds.includes(t.clubeId))).map((c) => c.id),
  );

  for (const camp of estado.campeonatos) {
    const doCamp = estado.partidas.filter((p) => p.campeonatoId === camp.id);
    const daRodada = doCamp.filter((p) => p.rodada === rodada);
    if (daRodada.length === 0) continue;
    const meu = meusCamps.has(camp.id);
    const base = { campeonatoId: camp.id };

    for (const p of daRodada) noticiasDaPartida(estado, p, camp, meu);

    const tabela = calcularClassificacao(camp.clubeIds, doCamp);
    const lider = tabela[0];
    if (lider && rodada >= 3 && lideresAntes.get(camp.id) !== lider.clubeId) {
      publicar(estado, {
        ...base,
        tipo: 'lideranca',
        clubeIds: [lider.clubeId],
        titulo: `${nomeClube(estado, lider.clubeId)} assume a liderança da ${nomeCamp(camp)}`,
        texto: `Com ${lider.pontos} pontos em ${lider.jogos} jogos, o time passa a ocupar o topo da tabela.`,
      });
    }

    // Definições matemáticas: título, acesso e rebaixamento.
    const restantes = new Set(doCamp.filter((p) => p.rodada > rodada).map((p) => p.rodada)).size;
    const segundo = tabela[1];
    if (
      lider &&
      segundo &&
      lider.pontos > segundo.pontos + 3 * restantes &&
      !jaPublicada(estado, 'titulo', lider.clubeId, camp.id)
    ) {
      publicar(estado, {
        ...base,
        tipo: 'titulo',
        clubeIds: [lider.clubeId],
        titulo: `${nomeClube(estado, lider.clubeId)} é campeão da ${nomeCamp(camp)} ${estado.ano}!`,
        texto:
          restantes > 0
            ? `Com ${restantes} rodada(s) de antecedência, ninguém alcança mais o líder.`
            : `O título foi confirmado na última rodada, com ${lider.pontos} pontos.`,
      });
    }
    const diretos = acessosDiretos(camp);
    if (diretos > 0) {
      const perseguidor = tabela[diretos];
      tabela.slice(0, diretos).forEach((l) => {
        if (perseguidor && l.pontos > perseguidor.pontos + 3 * restantes && !jaPublicada(estado, 'acesso', l.clubeId)) {
          publicar(estado, {
            ...base,
            tipo: 'acesso',
            clubeIds: [l.clubeId],
            titulo: `${nomeClube(estado, l.clubeId)} garante o acesso!`,
            texto: `O clube confirma matematicamente a vaga na divisão de cima em ${estado.ano + 1}.`,
          });
        }
      });
    }
    if (camp.rebaixamentos > 0) {
      const salvo = tabela[tabela.length - camp.rebaixamentos - 1];
      tabela.slice(-camp.rebaixamentos).forEach((l) => {
        if (salvo && l.pontos + 3 * restantes < salvo.pontos && !jaPublicada(estado, 'rebaixamento', l.clubeId)) {
          publicar(estado, {
            ...base,
            tipo: 'rebaixamento',
            clubeIds: [l.clubeId],
            titulo: `${nomeClube(estado, l.clubeId)} está rebaixado`,
            texto: `Sem chances matemáticas de escapar, o clube disputará a divisão de baixo em ${estado.ano + 1}.`,
          });
        }
      });
    }

    if (!meu) continue;

    // Sequências no campeonato do usuário.
    for (const id of camp.clubeIds) {
      const r = resultadosRecentes(estado, id, 8);
      const v = sequencia(r, 'V');
      const d = sequencia(r, 'D');
      if (v === 5 || v === 8) {
        publicar(estado, {
          ...base,
          tipo: 'sequencia',
          clubeIds: [id],
          titulo: `${nomeClube(estado, id)} chega a ${v} vitórias seguidas`,
          texto: `A fase é ótima: o time não sabe o que é tropeçar há ${v} rodadas.`,
        });
      }
      if (d === 5) {
        publicar(estado, {
          ...base,
          tipo: 'sequencia',
          clubeIds: [id],
          titulo: `Crise: ${nomeClube(estado, id)} perde a 5ª seguida`,
          texto: `A pressão sobre o técnico ${estado.clubes[id]?.tecnico} aumenta.`,
        });
      }
    }

    const rodadaCamp = daRodada[0]!.rodadaCamp ?? rodada;
    if (rodadaCamp % 10 === 0) {
      const top = calcularArtilharia(doCamp, 1)[0];
      if (top) {
        publicar(estado, {
          ...base,
          tipo: 'artilharia',
          clubeIds: [top.clubeId],
          titulo: `${nomeJogador(estado, top.jogadorId)} lidera a artilharia com ${top.gols} gols`,
          texto: `O ${NOME_POSICAO[estado.jogadores[top.jogadorId]?.posicao ?? 'ATA']} ${doClube(estado, top.clubeId)} é o principal goleador da ${nomeCamp(camp)} após ${rodadaCamp} rodadas.`,
        });
      }
    }
  }

  // Lesões graves de jogadores importantes (do campeonato do usuário).
  for (const l of lesoes) {
    const j = estado.jogadores[l.jogadorId];
    if (!j || l.rodadas < 3) continue;
    const camp = estado.campeonatos.find((c) => c.clubeIds.includes(j.clubeId));
    if (!camp || !meusCamps.has(camp.id)) continue;
    const elenco = Object.values(estado.jogadores).filter((o) => o.clubeId === j.clubeId);
    const ranking = elenco.sort((a, b) => b.forca - a.forca).findIndex((o) => o.id === j.id);
    if (ranking > 4 && !ehUsuario(estado, j.clubeId)) continue;
    publicar(estado, {
      campeonatoId: camp.id,
      tipo: 'lesao',
      clubeIds: [j.clubeId],
      titulo: `${j.nome} se lesiona e desfalca ${oClube(estado, j.clubeId)}`,
      texto: `O ${NOME_POSICAO[j.posicao]} deve ficar fora por ${l.rodadas} rodadas.`,
    });
  }
}

function noticiasDaPartida(estado: EstadoJogo, p: Partida, camp: Campeonato, meu: boolean) {
  const gm = p.golsMandante!;
  const gv = p.golsVisitante!;
  const venc = gm > gv ? p.mandanteId : p.visitanteId;
  const perd = gm > gv ? p.visitanteId : p.mandanteId;
  const placar = `${Math.max(gm, gv)} a ${Math.min(gm, gv)}`;
  const base = { campeonatoId: camp.id };
  const envolveUsuario = ehUsuario(estado, p.mandanteId) || ehUsuario(estado, p.visitanteId);

  if (Math.abs(gm - gv) >= (meu ? 4 : 5)) {
    publicar(estado, {
      ...base,
      tipo: 'goleada',
      clubeIds: [venc, perd],
      titulo: `${nomeClube(estado, venc)} atropela ${oClube(estado, perd)}: ${placar}`,
      texto: `Goleada ${venc === p.mandanteId ? 'em casa' : 'fora de casa'} pela ${p.rodadaCamp ?? p.rodada}ª rodada da ${nomeCamp(camp)}.`,
    });
  }

  if (!meu && !envolveUsuario) return;

  const golsPorJogador = new Map<string, number>();
  for (const e of p.eventos) if (e.tipo === 'gol') golsPorJogador.set(e.jogadorId, (golsPorJogador.get(e.jogadorId) ?? 0) + 1);
  for (const [id, gols] of golsPorJogador) {
    if (gols < 3) continue;
    const j = estado.jogadores[id];
    publicar(estado, {
      ...base,
      tipo: 'hat-trick',
      clubeIds: [j?.clubeId ?? venc],
      titulo: `${j?.nome ?? '—'} marca ${gols === 3 ? 'três' : gols} vezes`,
      texto: `Noite inspirada no jogo entre ${nomeClube(estado, p.mandanteId)} e ${nomeClube(estado, p.visitanteId)} (${gm} a ${gv}).`,
    });
  }

  // Virada: o vencedor esteve atrás no placar em algum momento.
  if (gm !== gv) {
    let saldoVencedor = 0;
    let piorMomento = 0;
    for (const e of p.eventos) {
      if (e.tipo !== 'gol') continue;
      saldoVencedor += e.clubeId === venc ? 1 : -1;
      piorMomento = Math.min(piorMomento, saldoVencedor);
    }
    // Viradas viram notícia nos jogos do usuário, ou quando o time esteve 2+ gols atrás.
    if (piorMomento <= (envolveUsuario ? -1 : -2)) {
      publicar(estado, {
        ...base,
        tipo: 'virada',
        clubeIds: [venc, perd],
        titulo: `De virada, ${nomeClube(estado, venc)} vence ${oClube(estado, perd)}`,
        texto:
          piorMomento <= -2
            ? `O time chegou a perder por ${-piorMomento} gols de diferença, mas reagiu e fechou o placar em ${placar}.`
            : `O time saiu atrás, mas reagiu e fechou o placar em ${placar}.`,
      });
    }
  }
}

/** A janela de transferências fica aberta no começo e no meio da temporada. */
export function janelaAberta(rodada: number): boolean {
  return rodada <= 6 || (rodada >= 19 && rodada <= 24);
}

/** Mercado entre clubes da IA: compram reforços para a posição mais fraca. */
export function movimentarMercado(estado: EstadoJogo, rng: Rng) {
  // Vale a janela da próxima data: depois da última rodada com a janela aberta, ninguém mais negocia.
  if (!janelaAberta(rodadaEquivalente(estado, estado.rodadaAtual + 1))) return;
  const agora = marco(estado.ano, estado.rodadaAtual);
  const elencos = new Map<string, Jogador[]>();
  for (const j of Object.values(estado.jogadores)) {
    const l = elencos.get(j.clubeId);
    if (l) l.push(j);
    else elencos.set(j.clubeId, [j]);
  }

  const tentativas = rng.int(0, 3);
  for (let t = 0; t < tentativas; t++) {
    const compradores = Object.values(estado.clubes).filter(
      (c) => !doUsuario(estado, c.id) && c.caixa > 2e6 && (elencos.get(c.id)?.length ?? 0) < 32,
    );
    if (compradores.length === 0) return;
    const comprador = rng.pickPeso(compradores, (c) => c.caixa);
    const elencoComprador = elencos.get(comprador.id) ?? [];

    // Posição mais carente: a de pior titular.
    const melhorNa = (pos: string) => Math.max(0, ...elencoComprador.filter((j) => j.posicao === pos).map((j) => j.forca));
    const alvo = COMPOSICAO_ELENCO.map(([pos]) => pos).sort((a, b) => melhorNa(a) - melhorNa(b))[0]!;
    const referencia = melhorNa(alvo);

    const candidatos = Object.values(estado.jogadores).filter((j) => {
      const vendedor = estado.clubes[j.clubeId];
      const elencoVendedor = elencos.get(j.clubeId) ?? [];
      return (
        vendedor !== undefined &&
        j.posicao === alvo &&
        !j.emprestimo &&
        !(j.chegouEm !== undefined && agora < j.chegouEm + 100) &&
        j.clubeId !== comprador.id &&
        !doUsuario(estado, j.clubeId) &&
        j.forca >= referencia + 3 &&
        estado.ano - j.nascimento <= 32 &&
        vendedor.reputacao <= comprador.reputacao + 5 &&
        elencoVendedor.length > 22 &&
        elencoVendedor.filter((o) => o.posicao === alvo).length > 1 &&
        j.valor * 1.4 <= comprador.caixa * 0.35
      );
    });
    if (candidatos.length === 0) continue;

    const j = rng.pickPeso(candidatos, (c) => c.forca - referencia);
    const vendedor = estado.clubes[j.clubeId]!;
    // Às vezes o vendedor não aceita: a sondagem vira notícia e o negócio não sai.
    if (rng.chance(0.3)) {
      const oferta = Math.round((j.valor * (0.8 + rng.next() * 0.3)) / 100_000) * 100_000 || j.valor;
      publicar(estado, {
        campeonatoId: estado.campeonatos.find((c) => c.clubeIds.includes(comprador.id))?.id,
        tipo: 'negociacao',
        clubeIds: [comprador.id, vendedor.id],
        titulo: `${comprador.nome} tenta contratar ${j.nome}, mas ouve um não`,
        texto: `${comprador.feminino ? 'A' : 'O'} ${comprador.nome} ofereceu ${dinheiroCurto(oferta)} pelo ${NOME_POSICAO[j.posicao]} de ${estado.ano - j.nascimento} anos, mas ${oClube(estado, vendedor.id)} não quis vender.`,
      });
      continue;
    }
    const preco = Math.round((j.valor * (1 + rng.next() * 0.4)) / 100_000) * 100_000 || j.valor;

    movimentar(estado, comprador.id, 'contratacoes', -preco, j.nome);
    movimentar(estado, vendedor.id, 'vendas', preco, j.nome);
    elencos.set(
      vendedor.id,
      (elencos.get(vendedor.id) ?? []).filter((o) => o.id !== j.id),
    );
    elencoComprador.push(j);
    elencos.set(comprador.id, elencoComprador);

    const numeros = new Set(elencoComprador.map((o) => o.numero));
    j.clubeId = comprador.id;
    if (numeros.has(j.numero)) j.numero = [...Array(99).keys()].map((n) => n + 1).find((n) => !numeros.has(n)) ?? j.numero;
    j.salario = Math.max(Math.round(j.salario * 1.2), salarioPara(j.valor));
    j.contratoAte = estado.ano + rng.int(2, 5);
    j.amarelos = 0;
    j.chegouEm = agora;

    publicar(estado, {
      campeonatoId: estado.campeonatos.find((c) => c.clubeIds.includes(comprador.id))?.id,
      tipo: 'contratacao',
      clubeIds: [comprador.id, vendedor.id],
      titulo: `${comprador.nome} contrata ${j.nome}`,
      texto: `O ${NOME_POSICAO[j.posicao]} de ${estado.ano - j.nascimento} anos (força ${j.forca}) deixa ${oClube(estado, vendedor.id)} por ${dinheiroCurto(preco)}.`,
    });
  }
}

/** Notícias de encerramento: campeões, acessos e rebaixamentos (chamar com a temporada encerrada). */
export function noticiasFimDeTemporada(estado: EstadoJogo) {
  const porNivel = [...estado.campeonatos].sort((a, b) => a.nivel - b.nivel);
  for (const camp of porNivel) {
    const tabela = calcularClassificacao(
      camp.clubeIds,
      estado.partidas.filter((p) => p.campeonatoId === camp.id),
    );
    const idCampeao = campeaoDe(estado, camp);
    const campeao = tabela.find((l) => l.clubeId === idCampeao) ?? tabela[0];
    if (campeao && !jaPublicada(estado, 'titulo', campeao.clubeId, camp.id)) {
      publicar(estado, {
        campeonatoId: camp.id,
        tipo: 'titulo',
        clubeIds: [campeao.clubeId],
        titulo: `${nomeClube(estado, campeao.clubeId)} é campeão da ${nomeCamp(camp)} ${estado.ano}!`,
        texto:
          faseFinalDe(camp) === 'grupos'
            ? `Título decidido na final, depois de uma 1ª fase com ${campeao.pontos} pontos.`
            : `Título com ${campeao.pontos} pontos, ${campeao.vitorias} vitórias e saldo de ${campeao.saldo}.`,
      });
    }
    const sobem = promovidosDe(estado, camp);
    const caem = camp.rebaixamentos > 0 ? tabela.slice(-camp.rebaixamentos).map((l) => l.clubeId) : [];
    if (sobem.length) {
      publicar(estado, {
        campeonatoId: camp.id,
        tipo: 'acesso',
        clubeIds: sobem,
        titulo: `Sobem da ${nomeCamp(camp)}: ${sobem.map((id) => nomeClube(estado, id)).join(', ')}`,
        texto: faseFinalDe(camp)
          ? `Eles disputarão a divisão de cima em ${estado.ano + 1}, depois de passar pela fase final.`
          : `Os ${sobem.length} primeiros colocados disputarão a divisão de cima em ${estado.ano + 1}.`,
      });
    }
    if (caem.length) {
      publicar(estado, {
        campeonatoId: camp.id,
        tipo: 'rebaixamento',
        clubeIds: caem,
        titulo: `Caem da ${nomeCamp(camp)}: ${caem.map((id) => nomeClube(estado, id)).join(', ')}`,
        texto: `Os ${caem.length} últimos colocados disputarão a divisão de baixo em ${estado.ano + 1}.`,
      });
    }
  }
}
