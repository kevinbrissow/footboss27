import { movimentar } from './financas';
import { enviarMensagem, type Resultado } from './mercado';
import { dinheiroCurto, NOME_POSICAO } from './noticias';
import { nomeDaData } from './copa';
import type { Rng } from './rng';
import type { EstadoJogo, EventoPartida, MotivoExpulsao, Partida } from './tipos';
import { calcularClassificacao } from './classificacao';

/** Por que o jogador foi expulso, em texto para o técnico. */
export const MOTIVO_EXPULSAO: Record<MotivoExpulsao, { nome: string; explicacao: string; grave: boolean }> = {
  'segundo-amarelo': { nome: 'Segundo amarelo', explicacao: 'levou o segundo amarelo', grave: false },
  'falta-dura': { nome: 'Falta violenta', explicacao: 'entrou de sola numa dividida, de forma violenta', grave: false },
  'ultimo-homem': {
    nome: 'Falta como último homem',
    explicacao: 'derrubou o atacante que saía cara a cara com o goleiro',
    grave: false,
  },
  mao: { nome: 'Mão na bola', explicacao: 'tirou com a mão uma bola que ia entrar', grave: false },
  reclamacao: { nome: 'Ofensa ao árbitro', explicacao: 'xingou o árbitro', grave: true },
  cotovelada: { nome: 'Cotovelada', explicacao: 'deu uma cotovelada no rosto de um adversário', grave: true },
  agressao: { nome: 'Agressão', explicacao: 'agrediu um adversário e provocou confusão', grave: true },
};

/** Jogos de suspensão pela expulsão: o tribunal pega pesado nos casos graves. */
export function suspensaoDaExpulsao(motivo: MotivoExpulsao | undefined, rng: Rng): number {
  switch (motivo) {
    case 'reclamacao':
      return rng.int(2, 3);
    case 'cotovelada':
      return rng.int(2, 4);
    case 'agressao':
      return rng.int(3, 5);
    case 'falta-dura':
      return rng.chance(0.4) ? 2 : 1;
    default:
      return 1;
  }
}

/** Multa sugerida para expulsão grave: 40% do salário mensal. */
export const multaPara = (salario: number) => Math.max(1_000, Math.round((salario * 0.4) / 1_000) * 1_000);

const minutoTxt = (e: EventoPartida) => (e.acrescimo ? `${e.minuto}+${e.acrescimo}'` : `${e.minuto}'`);

/**
 * Depois de cada data, cada técnico humano recebe do clube um resumo do seu
 * jogo: placar, gols, cartões (com o motivo das expulsões), lesões, quem
 * desfalca o próximo jogo e a posição na tabela. Expulsão grave gera uma
 * mensagem à parte para decidir a multa.
 */
export function mensagensDaRodada(estado: EstadoJogo, jogadas: Partida[], suspensoes: Map<string, number>) {
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    const p = jogadas.find((x) => x.mandanteId === t.clubeId || x.visitanteId === t.clubeId);
    if (!p) return;
    const casa = p.mandanteId === t.clubeId;
    const advId = casa ? p.visitanteId : p.mandanteId;
    const adv = estado.clubes[advId]!;
    const meus = (casa ? p.golsMandante : p.golsVisitante) ?? 0;
    const deles = (casa ? p.golsVisitante : p.golsMandante) ?? 0;
    const pen = p.penaltis ? ` (pênaltis ${casa ? p.penaltis[0] : p.penaltis[1]} x ${casa ? p.penaltis[1] : p.penaltis[0]})` : '';
    const res = meus > deles ? 'Vitória' : meus < deles ? 'Derrota' : 'Empate';
    const nomeJ = (id: string) => estado.jogadores[id]?.nome ?? '?';
    const meusEventos = (p.eventos ?? []).filter((e) => e.clubeId === t.clubeId);
    const linhas: string[] = [];

    linhas.push(`${res} ${casa ? 'em casa' : 'fora'}: ${meus} x ${deles} contra ${adv.feminino ? 'a' : 'o'} ${adv.nome}${pen}.`);
    if (p.publico) linhas.push(`Público: ${p.publico.toLocaleString('pt-BR')} torcedores.`);
    const gols = meusEventos.filter((e) => e.tipo === 'gol');
    if (gols.length)
      linhas.push(
        `Gols: ${gols.map((e) => `${nomeJ(e.jogadorId)} ${minutoTxt(e)}${e.outroJogadorId ? ` (assist. ${nomeJ(e.outroJogadorId)})` : ''}`).join('; ')}.`,
      );
    const melhor = p.notas
      ? Object.entries(p.notas)
          .filter(([id]) => estado.jogadores[id]?.clubeId === t.clubeId)
          .sort((a, b) => b[1] - a[1])[0]
      : undefined;
    if (melhor) linhas.push(`Melhor em campo do time: ${nomeJ(melhor[0])} (nota ${melhor[1].toFixed(1)}).`);

    const amarelos = meusEventos.filter((e) => e.tipo === 'amarelo');
    if (amarelos.length) linhas.push(`Amarelos: ${amarelos.map((e) => nomeJ(e.jogadorId)).join(', ')}.`);
    for (const e of meusEventos.filter((x) => x.tipo === 'vermelho')) {
      const m = MOTIVO_EXPULSAO[e.motivo ?? 'falta-dura'];
      const jogos = suspensoes.get(e.jogadorId) ?? 1;
      linhas.push(`🟥 ${nomeJ(e.jogadorId)} foi expulso aos ${minutoTxt(e)}: ${m.explicacao}. Suspenso por ${jogos} jogo(s).`);
    }
    for (const e of meusEventos.filter((x) => x.tipo === 'lesao')) {
      const j = estado.jogadores[e.jogadorId];
      if (j) linhas.push(`🩹 ${j.nome} se lesionou e fica fora por ${j.lesao} rodada(s).`);
    }
    const pendurados = Object.values(estado.jogadores).filter((j) => j.clubeId === t.clubeId && j.amarelos === 2);
    if (pendurados.length) linhas.push(`Pendurados (mais um amarelo e suspensão): ${pendurados.map((j) => j.nome).join(', ')}.`);
    const fora = Object.values(estado.jogadores).filter((j) => j.clubeId === t.clubeId && j.suspensao > 0);
    if (fora.length) linhas.push(`Suspensos para o próximo jogo: ${fora.map((j) => j.nome).join(', ')}.`);

    const camp = estado.campeonatos.find((c) => c.id === p.campeonatoId);
    if (camp) {
      const tabela = calcularClassificacao(
        camp.clubeIds,
        estado.partidas.filter((x) => x.campeonatoId === camp.id),
      );
      const pos = tabela.findIndex((l) => l.clubeId === t.clubeId) + 1;
      const l = tabela[pos - 1];
      if (l) linhas.push(`${camp.nome}: ${pos}º lugar com ${l.pontos} pontos.`);
    }

    enviarMensagem(estado, i, {
      assunto: `${res}: ${estado.clubes[t.clubeId]!.sigla} ${meus} x ${deles} ${adv.sigla} · ${nomeDaData(estado, p.rodada)}`,
      texto: linhas.join('\n'),
    });

    // Expulsões graves: o técnico decide se multa.
    for (const e of meusEventos.filter((x) => x.tipo === 'vermelho' && x.motivo && MOTIVO_EXPULSAO[x.motivo].grave)) {
      const j = estado.jogadores[e.jogadorId];
      if (!j) continue;
      const m = MOTIVO_EXPULSAO[e.motivo!];
      const valor = multaPara(j.salario);
      enviarMensagem(estado, i, {
        assunto: `Indisciplina: ${j.nome}`,
        texto:
          `${j.nome} (${NOME_POSICAO[j.posicao]}) ${m.explicacao} contra ${adv.feminino ? 'a' : 'o'} ${adv.nome} e foi expulso. ` +
          `O tribunal o suspendeu por ${suspensoes.get(j.id) ?? 1} jogo(s).\n` +
          `A diretoria pergunta se o clube deve multá-lo em ${dinheiroCurto(valor)} (40% do salário). ` +
          'Multar agrada a diretoria; perdoar mantém o elenco do seu lado.',
        multa: { jogadorId: j.id, valor },
      });
    }
  });
}

/** Decide a multa de uma expulsão grave. */
export function responderMulta(anterior: EstadoJogo, mensagemId: number, multar: boolean): Resultado {
  const m0 = anterior.mensagens.find((m) => m.id === mensagemId);
  if (!m0?.multa || m0.respondida) return { estado: anterior, ok: false, texto: 'Decisão indisponível.' };
  const t = anterior.tecnicos[m0.tecnico];
  const j0 = anterior.jogadores[m0.multa.jogadorId];
  if (!t || t.demissao || !j0 || j0.clubeId !== t.clubeId)
    return { estado: anterior, ok: false, texto: 'O jogador não está mais no seu clube.' };
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === mensagemId)!;
  m.lida = true;
  m.respondida = multar ? 'multado' : 'perdoado';
  const clube = estado.clubes[t.clubeId]!;
  if (multar) {
    movimentar(estado, t.clubeId, 'multas', m0.multa.valor, `Multa: ${j0.nome}`);
    clube.diretoria = Math.min(100, clube.diretoria + 2);
    return { estado, ok: true, texto: `${j0.nome} foi multado em ${dinheiroCurto(m0.multa.valor)}. A diretoria aprovou.` };
  }
  // Perdoado: o jogador volta mais descansado e motivado.
  const j = estado.jogadores[j0.id]!;
  j.energia = Math.min(100, (j.energia ?? 100) + 10);
  return { estado, ok: true, texto: `${j0.nome} foi perdoado e agradeceu a confiança.` };
}
