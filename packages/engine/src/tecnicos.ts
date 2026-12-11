import { ehUsuario, metaDaDiretoria, tabelaDe, trocarTecnico } from './confianca';
import { promovidosDe } from './fasefinal';
import { gerarNomePessoa } from './gerador';
import { enviarMensagem, type Resultado } from './mercado';
import { publicar } from './noticias';
import { CONFIANCA_CONVITE, percentilNoRanking, registroDoTecnico, somarPontosTecnico } from './ranking';
import { Rng } from './rng';
import type { EstadoJogo } from './tipos';

/** Fim do ano: a campanha conta no ranking (título, acesso, meta, rebaixamento). */
export function pontuarTemporada(estado: EstadoJogo) {
  for (const camp of estado.campeonatos) {
    const tabela = tabelaDe(estado, camp);
    const sobem = promovidosDe(estado, camp);
    const peso = camp.nivel === 1 ? 1 : camp.nivel === 2 ? 0.75 : 0.55;
    tabela.forEach((linha, i) => {
      const pos = i + 1;
      const meta = metaDaDiretoria(estado, linha.clubeId);
      let pts = 0;
      if (pos === 1) pts += 30 * peso;
      if (sobem.includes(linha.clubeId)) pts += 15;
      if (camp.rebaixamentos > 0 && pos > tabela.length - camp.rebaixamentos) pts -= 20;
      if (meta && pos <= meta.posicao) pts += 10;
      else if (meta && pos > meta.posicao + 4) pts -= 10;
      somarPontosTecnico(estado, linha.clubeId, pts);
      const c = estado.clubes[linha.clubeId];
      if (pos === 1 && c?.tecnico) registroDoTecnico(estado, c.tecnico, c.id).titulos++;
    });
  }
  const copa = estado.historico.find((h) => h.ano === estado.ano && !estado.campeonatos.some((c) => c.id === h.campeonatoId));
  const campeao = copa && estado.clubes[copa.campeaoId];
  if (campeao?.tecnico) {
    somarPontosTecnico(estado, campeao.id, 25);
    registroDoTecnico(estado, campeao.tecnico, campeao.id).titulos++;
  }
}

const doClube = (c: { feminino?: boolean; nome: string }) => `${c.feminino ? 'da' : 'do'} ${c.nome}`;

/**
 * Técnico humano em boa fase (dentro da meta e com a torcida do lado) pode
 * receber convite de um clube maior. No máximo um convite por temporada.
 */
export function convitesDaRodada(estado: EstadoJogo, rng: Rng) {
  const ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
  if (estado.rodadaAtual < 6 || estado.rodadaAtual > ultima - 3) return;
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    if (estado.mensagens.some((m) => m.tecnico === i && m.convite && m.ano === estado.ano)) return;
    const atual = estado.clubes[t.clubeId];
    const camp = estado.campeonatos.find((c) => c.clubeIds.includes(t.clubeId));
    const meta = metaDaDiretoria(estado, t.clubeId);
    if (!atual || !camp || !meta || atual.torcida < 55) return;
    const pos = tabelaDe(estado, camp).findIndex((l) => l.clubeId === t.clubeId) + 1;
    if (pos > meta.posicao) return;
    const topo = percentilNoRanking(estado, t.nome) <= 0.2;
    const chance = 0.04 + (topo ? 0.04 : 0) + (pos <= Math.max(1, meta.posicao - 3) ? 0.03 : 0);
    if (!rng.chance(chance)) return;
    const nivelDe = (id: string) => estado.campeonatos.find((c) => c.clubeIds.includes(id))?.nivel ?? 9;
    const candidatos = Object.values(estado.clubes).filter(
      (c) =>
        c.id !== atual.id &&
        !ehUsuario(estado, c.id) &&
        nivelDe(c.id) <= camp.nivel &&
        (c.reputacao >= atual.reputacao + 3 || nivelDe(c.id) < camp.nivel) &&
        c.reputacao <= atual.reputacao + 25,
    );
    if (!candidatos.length) return;
    const c = rng.pickPeso(candidatos, (x) => 1 + Math.max(0, 60 - x.diretoria) / 10);
    enviarMensagem(estado, i, {
      assunto: `${c.nome} quer você como técnico`,
      texto:
        `A diretoria ${doClube(c)} gostou do seu trabalho ${doClube(atual)} (${pos}º lugar) e fez um convite para você assumir o time agora.\n` +
        `Quem chega por convite começa com a torcida e a diretoria em festa (100% de confiança). Se recusar, ${atual.feminino ? 'a' : 'o'} ${atual.nome} valoriza a sua lealdade. O convite vale por duas rodadas.`,
      convite: { clubeId: c.id, validaAte: estado.rodadaAtual + 2 },
    });
    publicar(estado, {
      tipo: 'bastidores',
      campeonatoId: estado.campeonatos.find((x) => x.clubeIds.includes(c.id))?.id,
      clubeIds: [c.id, atual.id],
      titulo: `${c.nome} sonda ${t.nome}, técnico ${doClube(atual)}`,
      texto: `Nos bastidores, a diretoria ${doClube(c)} procurou ${t.nome}, que faz boa campanha ${doClube(atual)}. A torcida ${doClube(atual)} está apreensiva.`,
    });
  });
}

/** O técnico aceita ou recusa o convite de outro clube. */
export function responderConvite(anterior: EstadoJogo, mensagemId: number, aceitar: boolean): Resultado {
  const m0 = anterior.mensagens.find((m) => m.id === mensagemId);
  if (!m0?.convite || m0.respondida) return { estado: anterior, ok: false, texto: 'Convite indisponível.' };
  const t0 = anterior.tecnicos[m0.tecnico];
  if (!t0 || t0.demissao) return { estado: anterior, ok: false, texto: 'Você está sem clube.' };
  if (m0.ano !== anterior.ano || m0.convite.validaAte < anterior.rodadaAtual)
    return { estado: anterior, ok: false, texto: 'O convite expirou.' };
  if (aceitar && ehUsuario(anterior, m0.convite.clubeId))
    return { estado: anterior, ok: false, texto: 'Esse clube já tem um técnico humano.' };
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === mensagemId)!;
  m.respondida = aceitar ? 'aceita' : 'recusada';
  m.lida = true;
  const t = estado.tecnicos[m0.tecnico]!;
  const atual = estado.clubes[t.clubeId]!;
  const novo = estado.clubes[m0.convite.clubeId]!;
  if (!aceitar) {
    atual.torcida = Math.min(100, atual.torcida + 3);
    atual.diretoria = Math.min(100, atual.diretoria + 3);
    publicar(estado, {
      tipo: 'tecnico',
      clubeIds: [atual.id, novo.id],
      titulo: `${t.nome} recusa ${novo.nome} e fica ${atual.feminino ? 'na' : 'no'} ${atual.nome}`,
      texto: `${t.nome} agradeceu o convite, mas preferiu continuar o trabalho. A torcida ${doClube(atual)} aprovou a lealdade.`,
    });
    return { estado, ok: true, texto: `Você ficou ${atual.feminino ? 'na' : 'no'} ${atual.nome}. Torcida e diretoria gostaram.` };
  }
  const rng = new Rng((estado.rng ^ (mensagemId * 2654435761)) >>> 0);
  const dispensado = novo.tecnico;
  trocarTecnico(estado, atual, gerarNomePessoa(rng));
  trocarTecnico(estado, novo, t.nome);
  novo.torcida = CONFIANCA_CONVITE;
  novo.diretoria = CONFIANCA_CONVITE;
  t.clubeId = novo.id;
  registroDoTecnico(estado, t.nome, novo.id);
  publicar(estado, {
    tipo: 'tecnico',
    clubeIds: [novo.id, atual.id],
    titulo: `${t.nome} deixa ${atual.nome} e assume ${novo.nome}`,
    texto: `${novo.feminino ? 'A' : 'O'} ${novo.nome} dispensou ${dispensado} para contratar ${t.nome}. ${atual.feminino ? 'A' : 'O'} ${atual.nome} anunciou ${atual.tecnico} como substituto.`,
  });
  return { estado, ok: true, texto: `Você é o novo técnico ${doClube(novo)}! Torcida e diretoria estão com você (100%).` };
}
