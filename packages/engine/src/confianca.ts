import { promovidosDe } from './fasefinal';
import { calcularClassificacao, type LinhaClassificacao } from './classificacao';
import { gerarNomePessoa } from './gerador';
import { marco, publicar } from './noticias';
import { CONFIANCA_APOS_DEMISSAO, confiancaDeChegada, registroDoTecnico } from './ranking';
import type { Rng } from './rng';
import type { Campeonato, Clube, EstadoJogo, MotivoDemissao } from './tipos';

/**
 * Confiança da torcida e da diretoria, como no Brasfoot:
 * - a torcida reage aos resultados (goleadas e clássicos pesam mais);
 * - a diretoria cobra a meta da temporada (posição na tabela) e o caixa.
 * Abaixo do limite, o técnico cai. Vale para todos os clubes, inclusive o do usuário.
 */

export const CONFIANCA_INICIAL = { torcida: 60, diretoria: 65 } as const;
/** Diretoria abaixo disso demite. */
export const LIMITE_DIRETORIA = 15;
/** Torcida abaixo disso derruba o técnico se a diretoria também estiver insatisfeita. */
export const LIMITE_TORCIDA = 12;
export const DIRETORIA_PRESSIONADA = 45;
/** Rodadas mínimas no cargo antes de poder ser demitido. */
const CARENCIA = 5;

const limitar = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));

/** Algum técnico humano está no comando deste clube (e não desempregado)? */
export function ehUsuario(estado: EstadoJogo, clubeId: string): boolean {
  return estado.tecnicos.some((t) => !t.demissao && t.clubeId === clubeId);
}

/** Clubes comandados por técnicos humanos empregados. */
export function clubesHumanos(estado: EstadoJogo): string[] {
  return estado.tecnicos.filter((t) => !t.demissao).map((t) => t.clubeId);
}

export interface Meta {
  texto: string;
  /** Terminar nesta posição ou acima cumpre a meta. */
  posicao: number;
}

/** Meta da diretoria para a temporada, pela reputação do clube dentro do campeonato. */
export function metaDaDiretoria(estado: EstadoJogo, clubeId: string): Meta | null {
  const camp = estado.campeonatos.find((c) => c.clubeIds.includes(clubeId));
  if (!camp) return null;
  const ordem = [...camp.clubeIds].sort(
    (a, b) => (estado.clubes[b]?.reputacao ?? 0) - (estado.clubes[a]?.reputacao ?? 0) || a.localeCompare(b),
  );
  const rank = ordem.indexOf(clubeId) + 1;
  const n = camp.clubeIds.length;
  const zona = n - camp.rebaixamentos;
  if (camp.nivel === 1) {
    if (rank <= 2) return { texto: 'Brigar pelo título', posicao: 3 };
    if (rank <= 6) return { texto: 'Vaga na Libertadores (G6)', posicao: 6 };
    if (rank <= 11) return { texto: 'Vaga na Sul-Americana', posicao: 12 };
    if (rank <= 14) return { texto: 'Campanha tranquila', posicao: 14 };
    return { texto: 'Evitar o rebaixamento', posicao: zona };
  }
  if (rank <= camp.acessos) return { texto: 'Conquistar o acesso', posicao: camp.acessos };
  if (rank <= camp.acessos + 4) return { texto: 'Brigar pelo acesso', posicao: camp.acessos + 4 };
  if (camp.rebaixamentos > 0 && rank > zona - 3) return { texto: 'Evitar o rebaixamento', posicao: zona };
  return { texto: 'Fazer boa campanha', posicao: Math.ceil(n * 0.6) };
}

export function tabelaDe(estado: EstadoJogo, camp: Campeonato): LinhaClassificacao[] {
  return calcularClassificacao(
    camp.clubeIds,
    estado.partidas.filter((p) => p.campeonatoId === camp.id),
  );
}

/** Atualiza a confiança após a rodada atual (chamar antes de avançar rodadaAtual). */
export function atualizarConfianca(estado: EstadoJogo) {
  const rodada = estado.rodadaAtual;
  const antes = new Map(Object.values(estado.clubes).map((c) => [c.id, { t: c.torcida, d: c.diretoria }]));

  // Torcida: resultado da rodada.
  for (const p of estado.partidas) {
    if (p.rodada !== rodada || p.golsMandante === null || p.golsVisitante === null) continue;
    for (const [id, pro, contra, casa] of [
      [p.mandanteId, p.golsMandante, p.golsVisitante, true],
      [p.visitanteId, p.golsVisitante, p.golsMandante, false],
    ] as const) {
      const clube = estado.clubes[id];
      if (!clube) continue;
      const adversario = casa ? p.visitanteId : p.mandanteId;
      const classico = clube.rivais?.includes(adversario) ?? false;
      const saldo = pro - contra;
      let delta: number;
      if (saldo > 0) delta = 4 + (saldo >= 3 ? 2 : 0) + (classico ? 4 : 0);
      else if (saldo === 0) delta = casa ? -1 : 1;
      else delta = -4 - (saldo <= -3 ? 5 : 0) - (classico ? 5 : 0);
      clube.torcida = limitar(clube.torcida + delta);
      // A diretoria também sente o resultado, mas bem menos.
      clube.diretoria = limitar(clube.diretoria + (saldo > 0 ? 0.5 : saldo < 0 ? -0.5 : 0));
    }
  }

  // Diretoria: posição na tabela em relação à meta e saúde financeira.
  if (rodada >= 4) {
    for (const camp of estado.campeonatos) {
      tabelaDe(estado, camp).forEach((linha, i) => {
        const clube = estado.clubes[linha.clubeId];
        const meta = metaDaDiretoria(estado, linha.clubeId);
        if (!clube || !meta) return;
        const pos = i + 1;
        let delta = Math.max(-2.5, Math.min(1.5, (meta.posicao - pos) * 0.3));
        if (camp.rebaixamentos > 0 && pos > camp.clubeIds.length - camp.rebaixamentos) delta -= 1.5;
        if (clube.caixa < 0) delta -= 2;
        if (clube.torcida < 25) delta -= 1;
        clube.diretoria = limitar(clube.diretoria + delta);
      });
    }
  }

  // Avisos para o usuário quando a situação fica crítica.
  for (const meuId of clubesHumanos(estado)) {
    const meu = estado.clubes[meuId];
    const anterior = antes.get(meuId);
    if (!meu || !anterior) continue;
    if (anterior.d >= 30 && meu.diretoria < 30) {
      publicar(estado, {
        tipo: 'tecnico',
        clubeIds: [meu.id],
        titulo: `Diretoria ${doClube(meu)} cobra resultados de ${meu.tecnico}`,
        texto: `Com a confiança da diretoria em ${Math.round(meu.diretoria)}%, o cargo do técnico está ameaçado.`,
      });
    }
    if (anterior.t >= 25 && meu.torcida < 25) {
      publicar(estado, {
        tipo: 'tecnico',
        clubeIds: [meu.id],
        titulo: `Torcida ${doClube(meu)} protesta e pede a saída de ${meu.tecnico}`,
        texto: `A confiança da torcida caiu para ${Math.round(meu.torcida)}%.`,
      });
    }
  }
}

/** Ajustes de fim de temporada (chamar com a temporada encerrada, antes do acesso/rebaixamento). */
export function confiancaFimDeTemporada(estado: EstadoJogo) {
  for (const camp of estado.campeonatos) {
    const tabela = tabelaDe(estado, camp);
    const sobem = promovidosDe(estado, camp);
    tabela.forEach((linha, i) => {
      const clube = estado.clubes[linha.clubeId];
      const meta = metaDaDiretoria(estado, linha.clubeId);
      if (!clube || !meta) return;
      const pos = i + 1;
      let t = 0;
      let d = 0;
      if (pos === 1) [t, d] = [25, 25];
      else if (sobem.includes(linha.clubeId)) [t, d] = [20, 20];
      if (camp.rebaixamentos > 0 && pos > tabela.length - camp.rebaixamentos) [t, d] = [-25, -35];
      if (pos <= meta.posicao) [t, d] = [t + 5, d + 10];
      else if (pos > meta.posicao + 4) d -= 15;
      clube.torcida = limitar(clube.torcida + t);
      clube.diretoria = limitar(clube.diretoria + d);
    });
  }
}

/** Nova temporada, novas esperanças: a confiança volta parcialmente para o normal. */
export function renovarConfianca(estado: EstadoJogo) {
  for (const c of Object.values(estado.clubes)) {
    c.torcida = limitar(c.torcida + (CONFIANCA_INICIAL.torcida - c.torcida) * 0.3);
    c.diretoria = limitar(c.diretoria + (CONFIANCA_INICIAL.diretoria - c.diretoria) * 0.3);
  }
}

/** Por que o técnico deste clube cairia agora (ou null se está seguro). */
export function motivoDeDemissao(clube: Clube, limiteDiretoria = LIMITE_DIRETORIA): MotivoDemissao | null {
  if (clube.diretoria <= limiteDiretoria) return 'diretoria';
  if (clube.torcida <= LIMITE_TORCIDA && clube.diretoria <= DIRETORIA_PRESSIONADA) return 'torcida';
  return null;
}

/**
 * Demite técnicos sem confiança. O do usuário cai pela regra exata; os da IA
 * têm uma pequena margem de paciência (sorteio), para não ficar previsível.
 * `fimDeTemporada` tolera um pouco mais (a diretoria decide no balanço do ano).
 */
export function verificarDemissoes(estado: EstadoJogo, rng: Rng, fimDeTemporada = false) {
  const rodada = estado.rodadaAtual;
  if (!fimDeTemporada && rodada < CARENCIA) return;
  const agora = marco(estado.ano, rodada);
  for (const clube of Object.values(estado.clubes)) {
    if (!fimDeTemporada && agora - clube.tecnicoDesde < CARENCIA) continue;
    const motivo = motivoDeDemissao(clube, fimDeTemporada ? 20 : LIMITE_DIRETORIA);
    if (!motivo) continue;
    const usuario = ehUsuario(estado, clube.id);
    if (!usuario && !rng.chance(0.6)) continue;

    const antigo = clube.tecnico;
    const camp = estado.campeonatos.find((c) => c.clubeIds.includes(clube.id));
    const pos = camp ? tabelaDe(estado, camp).findIndex((l) => l.clubeId === clube.id) + 1 : 0;
    trocarTecnico(estado, clube, gerarNomePessoa(rng));
    const razao =
      motivo === 'diretoria'
        ? `A diretoria perdeu a confiança no trabalho (${pos}º lugar${clube.caixa < 0 ? ' e caixa no vermelho' : ''}).`
        : 'A pressão da torcida, somada à insatisfação da diretoria, derrubou o técnico.';
    publicar(estado, {
      campeonatoId: camp?.id,
      tipo: 'tecnico',
      clubeIds: [clube.id],
      titulo: `${clube.nome} demite ${antigo}`,
      texto: `${razao} ${clube.tecnico} é o novo técnico.`,
    });
    const humano = usuario && estado.tecnicos.find((t) => !t.demissao && t.clubeId === clube.id);
    if (humano) {
      humano.demissao = {
        clubeId: clube.id,
        motivo,
        ano: estado.ano,
        rodada,
        propostas: gerarPropostas(estado, rng, clube.id),
      };
    }
  }
}

export function trocarTecnico(estado: EstadoJogo, clube: Clube, nome: string) {
  clube.tecnico = nome;
  clube.tecnicoDesde = marco(estado.ano, estado.rodadaAtual);
  clube.diretoria = CONFIANCA_INICIAL.diretoria;
  clube.torcida = Math.max(clube.torcida, 45);
}

/** Clubes interessados no técnico desempregado: parecidos ou menores, de preferência em crise. */
export function gerarPropostas(estado: EstadoJogo, rng: Rng, anteriorId: string, qtd = 3): string[] {
  const rep = estado.clubes[anteriorId]?.reputacao ?? 60;
  const candidatos = Object.values(estado.clubes).filter(
    (c) => c.id !== anteriorId && !ehUsuario(estado, c.id) && c.reputacao <= rep + 3 && c.reputacao >= rep - 25,
  );
  const escolhidos: string[] = [];
  while (escolhidos.length < qtd && candidatos.length) {
    const c = rng.pickPeso(
      candidatos,
      (x) => (1 + Math.max(0, 50 - x.diretoria) / 10) / (1 + Math.abs(x.reputacao - (rep - 8)) / 8),
    );
    escolhidos.push(c.id);
    candidatos.splice(candidatos.indexOf(c), 1);
  }
  return escolhidos;
}

/** O técnico desempregado (índice em `tecnicos`) assume um dos clubes que fizeram proposta. */
export function aceitarProposta(anterior: EstadoJogo, indice: number, clubeId: string): EstadoJogo {
  if (!anterior.tecnicos[indice]?.demissao?.propostas.includes(clubeId)) throw new Error('Esse clube não fez proposta');
  if (ehUsuario(anterior, clubeId)) throw new Error('Esse clube já tem um técnico humano');
  const estado = structuredClone(anterior);
  const tecnico = estado.tecnicos[indice]!;
  const clube = estado.clubes[clubeId]!;
  const antigo = clube.tecnico;
  trocarTecnico(estado, clube, tecnico.nome);
  // Quem vem de uma demissão chega desconfiado: 65%, mais ou menos conforme o ranking de técnicos.
  clube.torcida = clube.diretoria = confiancaDeChegada(estado, tecnico.nome, CONFIANCA_APOS_DEMISSAO);
  registroDoTecnico(estado, tecnico.nome, clubeId);
  tecnico.clubeId = clubeId;
  tecnico.demissao = null;
  publicar(estado, {
    tipo: 'tecnico',
    clubeIds: [clubeId],
    titulo: `${tecnico.nome} é o novo técnico ${doClube(clube)}`,
    texto: `${clube.feminino ? 'A' : 'O'} ${clube.nome} dispensa ${antigo} e aposta em ${tecnico.nome}.`,
  });
  return estado;
}

const doClube = (c: Clube) => `${c.feminino ? 'da' : 'do'} ${c.nome}`;
