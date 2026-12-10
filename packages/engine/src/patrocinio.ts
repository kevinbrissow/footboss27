import { calcularClassificacao } from './classificacao';
import { ehUsuario } from './confianca';
import { movimentar, patrocinioDoClube } from './financas';
import { enviarMensagem, type Resultado } from './mercado';
import { publicar } from './noticias';
import type { Rng } from './rng';
import type { EstadoJogo } from './tipos';

/**
 * Patrocínios dos clubes dos técnicos humanos. No início de cada temporada
 * chegam três ofertas para cada espaço da camisa:
 *  - segura: valor menor, sem meta (o resto é garantido no fim do ano);
 *  - com meta realista para o tamanho do clube;
 *  - ousada: valor alto, meta difícil e pouco adiantamento.
 * Na assinatura o clube recebe o adiantamento; o restante só no fim da
 * temporada, e só se a meta for cumprida. Quem não assinar até o prazo fica
 * com a oferta segura, assinada pela diretoria.
 */

export type EspacoPatrocinio = 'master' | 'material' | 'manga';

export const ESPACOS: Record<EspacoPatrocinio, { nome: string; peso: number }> = {
  master: { nome: 'Master (peito)', peso: 0.55 },
  material: { nome: 'Material esportivo', peso: 0.3 },
  manga: { nome: 'Manga', peso: 0.15 },
};

export type MetaPatrocinio =
  | { tipo: 'titulo' }
  | { tipo: 'posicao'; ate: number }
  | { tipo: 'acesso' }
  | { tipo: 'nao-cair' }
  | { tipo: 'copa'; fase: number }
  | { tipo: 'publico'; media: number };

export interface Patrocinio {
  id: number;
  ano: number;
  espaco: EspacoPatrocinio;
  empresa: string;
  /** Valor total do contrato na temporada. */
  valor: number;
  /** Pago na assinatura (o restante vem no fim, se a meta for cumprida). */
  adiantamento: number;
  meta?: MetaPatrocinio;
  situacao: 'oferta' | 'ativo' | 'cumprido' | 'perdido';
}

/** Até esta data do calendário as ofertas podem ser assinadas. */
export const PRAZO_PATROCINIO = 8;

const EMPRESAS: Record<EspacoPatrocinio, string[]> = {
  master: [
    'Banco Aurora',
    'Viva Telecom',
    'Construtora Pilar',
    'Rede Sol Supermercados',
    'Ápice Seguros',
    'Nativa Alimentos',
    'Brisa Energia',
    'Polo Logística',
    'Faro Investimentos',
    'Horizonte Saúde',
    'Cia. Atlântica',
    'Grupo Serra Azul',
  ],
  material: ['Trama Sport', 'Fibra Esportes', 'Garra', 'Ginga Sports', 'Arena Wear', 'Linha de Fundo', 'Pique', 'Campo Pro'],
  manga: [
    'Café Serrano',
    'Rádio Onda',
    'Farmácia Vida',
    'Rota Auto Peças',
    'Gelato Mio',
    'Ótica Foco',
    'Pneus Trilho',
    'Imobiliária Lar',
    'Pão da Vila',
    'Net Rápida',
  ],
};

const arredondar = (v: number) => Math.max(10_000, Math.round(v / 10_000) * 10_000);

function campeonatoDoClube(estado: EstadoJogo, clubeId: string) {
  return estado.campeonatos.find((c) => c.clubeIds.includes(clubeId));
}

/** Posição esperada pelo tamanho do clube (reputação) dentro do campeonato. */
function posicaoEsperada(estado: EstadoJogo, clubeId: string): number {
  const camp = campeonatoDoClube(estado, clubeId);
  if (!camp) return 1;
  const ordem = [...camp.clubeIds].sort((a, b) => estado.clubes[b]!.reputacao - estado.clubes[a]!.reputacao);
  return ordem.indexOf(clubeId) + 1;
}

const participaDaCopa = (estado: EstadoJogo, clubeId: string) =>
  !!estado.copa?.fases.some((f) => f.confrontos.some((c) => c.a === clubeId || c.b === clubeId));

/** Meta realista: o que se espera de um clube daquele tamanho. */
function metaRealista(estado: EstadoJogo, clubeId: string): MetaPatrocinio {
  const camp = campeonatoDoClube(estado, clubeId)!;
  const n = camp.clubeIds.length;
  const esperado = posicaoEsperada(estado, clubeId);
  if (camp.acessos > 0 && esperado <= camp.acessos + 2) return { tipo: 'acesso' };
  if (camp.rebaixamentos > 0 && esperado > n - camp.rebaixamentos - 4) return { tipo: 'nao-cair' };
  return { tipo: 'posicao', ate: Math.min(n - camp.rebaixamentos, esperado + 2) };
}

/** Meta ousada: acima do que se espera. */
function metaOusada(estado: EstadoJogo, clubeId: string, rng: Rng): MetaPatrocinio {
  const camp = campeonatoDoClube(estado, clubeId)!;
  const esperado = posicaoEsperada(estado, clubeId);
  const opcoes: MetaPatrocinio[] = [];
  if (esperado <= 3) opcoes.push({ tipo: 'titulo' });
  else if (camp.acessos > 0) opcoes.push({ tipo: 'acesso' });
  else opcoes.push({ tipo: 'posicao', ate: Math.max(1, esperado - 4) });
  const copa = estado.copa;
  if (copa && participaDaCopa(estado, clubeId)) {
    // Quanto maior o clube, mais longe precisa chegar na copa.
    const alvo = camp.nivel <= 1 ? (esperado <= 6 ? copa.fases.length - 2 : copa.fases.length - 3) : copa.fases.length - 4;
    opcoes.push({ tipo: 'copa', fase: Math.max(1, Math.min(copa.fases.length - 1, alvo)) });
  }
  const c = estado.clubes[clubeId]!;
  const tipico = c.capacidade * Math.min(1, 0.25 + c.reputacao / 140);
  opcoes.push({ tipo: 'publico', media: Math.min(Math.round(c.capacidade * 0.92), Math.round((tipico * 1.15) / 500) * 500) });
  return rng.pick(opcoes);
}

/** Gera as ofertas da temporada para os clubes dos técnicos humanos que ainda não têm. */
export function ofertasDePatrocinio(estado: EstadoJogo, rng: Rng) {
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    const clube = estado.clubes[t.clubeId];
    if (!clube || !campeonatoDoClube(estado, clube.id)) return;
    if (clube.patrocinios?.some((p) => p.ano === estado.ano)) return;
    const total = patrocinioDoClube(estado, clube.id);
    let seq = estado.ano * 1000;
    const lista: Patrocinio[] = [];
    for (const espaco of Object.keys(ESPACOS) as EspacoPatrocinio[]) {
      const base = total * ESPACOS[espaco].peso;
      const empresas = rng.embaralhar([...EMPRESAS[espaco]]);
      const variar = () => 0.92 + rng.next() * 0.16;
      const segura = arredondar(base * 0.75 * variar());
      const media = arredondar(base * 1.1 * variar());
      const ousada = arredondar(base * 1.65 * variar());
      lista.push(
        {
          id: seq++,
          ano: estado.ano,
          espaco,
          empresa: empresas[0]!,
          valor: segura,
          adiantamento: arredondar(segura * 0.4),
          situacao: 'oferta',
        },
        {
          id: seq++,
          ano: estado.ano,
          espaco,
          empresa: empresas[1]!,
          valor: media,
          adiantamento: arredondar(media * 0.25),
          meta: metaRealista(estado, clube.id),
          situacao: 'oferta',
        },
        {
          id: seq++,
          ano: estado.ano,
          espaco,
          empresa: empresas[2]!,
          valor: ousada,
          adiantamento: arredondar(ousada * 0.1),
          meta: metaOusada(estado, clube.id, rng),
          situacao: 'oferta',
        },
      );
    }
    clube.patrocinios = lista;
    enviarMensagem(estado, i, {
      assunto: 'Ofertas de patrocínio',
      texto: `Chegaram ofertas de patrocínio para a temporada ${estado.ano}: master, material esportivo e manga. Cada uma paga uma parte na assinatura e o restante no fim do ano, se a meta for cumprida. Escolha na aba Finanças até a ${PRAZO_PATROCINIO}ª data do calendário; depois disso a diretoria assina as ofertas mais seguras.`,
    });
  });
}

export function descreverMeta(estado: EstadoJogo, clubeId: string, meta?: MetaPatrocinio): string {
  if (!meta) return 'Sem meta: o restante é garantido no fim da temporada';
  const camp = campeonatoDoClube(estado, clubeId);
  const nomeCamp = camp?.nome.replace('Brasileirão ', '') ?? 'campeonato';
  switch (meta.tipo) {
    case 'titulo':
      return `Ser campeão da ${nomeCamp}`;
    case 'posicao':
      return `Terminar entre os ${meta.ate} primeiros da ${nomeCamp}`;
    case 'acesso':
      return `Conseguir o acesso na ${nomeCamp}`;
    case 'nao-cair':
      return `Não ser rebaixado na ${nomeCamp}`;
    case 'copa':
      return `Chegar ${estado.copa?.fases[meta.fase]?.nome.match(/^(Oitavas|Quartas)/) ? 'às' : 'à'} ${estado.copa?.fases[meta.fase]?.nome.toLowerCase() ?? 'fase final'} da ${estado.copa?.nome ?? 'copa'}`;
    case 'publico':
      return `Média de público acima de ${meta.media.toLocaleString('pt-BR')} em casa`;
  }
}

export interface SituacaoMeta {
  /** true = cumprida, false = não dá mais, null = em aberto. */
  resultado: boolean | null;
  /** Como está agora ("5º lugar", "média de 23.400"). */
  agora: string;
  /** Se terminasse hoje, cumpriria? */
  noCaminho: boolean;
}

/** Como está a meta neste momento da temporada (ou no fim, com `final`). */
export function situacaoDaMeta(
  estado: EstadoJogo,
  clubeId: string,
  meta: MetaPatrocinio | undefined,
  final = false,
): SituacaoMeta {
  if (!meta) return { resultado: final ? true : null, agora: 'garantido', noCaminho: true };
  const camp = campeonatoDoClube(estado, clubeId);
  if (meta.tipo === 'copa') {
    const copa = estado.copa;
    if (!copa) return { resultado: false, agora: 'fora da copa', noCaminho: false };
    let chegou = -1;
    let eliminado = false;
    copa.fases.forEach((f, i) => {
      const c = f.confrontos.find((x) => x.a === clubeId || x.b === clubeId);
      if (!c) return;
      chegou = i;
      if (c.vencedorId && c.vencedorId !== clubeId) eliminado = true;
    });
    if (chegou >= meta.fase) return { resultado: true, agora: `na ${copa.fases[chegou]!.nome.toLowerCase()}`, noCaminho: true };
    if (eliminado || final || chegou < 0)
      return {
        resultado: false,
        agora: chegou >= 0 ? `caiu na ${copa.fases[chegou]!.nome.toLowerCase()}` : 'fora da copa',
        noCaminho: false,
      };
    return { resultado: null, agora: `na ${copa.fases[chegou]!.nome.toLowerCase()}`, noCaminho: true };
  }
  if (meta.tipo === 'publico') {
    const jogos = estado.partidas.filter((p) => p.mandanteId === clubeId && p.publico !== null && p.campeonatoId === camp?.id);
    const media = jogos.length ? jogos.reduce((s, p) => s + (p.publico ?? 0), 0) / jogos.length : 0;
    const ok = media >= meta.media;
    return {
      resultado: final ? ok : null,
      agora: jogos.length ? `média de ${Math.round(media).toLocaleString('pt-BR')}` : 'sem jogos em casa ainda',
      noCaminho: ok,
    };
  }
  if (!camp) return { resultado: false, agora: '—', noCaminho: false };
  const tabela = calcularClassificacao(
    camp.clubeIds,
    estado.partidas.filter((p) => p.campeonatoId === camp.id),
  );
  const pos = tabela.findIndex((l) => l.clubeId === clubeId) + 1;
  const n = tabela.length;
  const limite =
    meta.tipo === 'titulo'
      ? 1
      : meta.tipo === 'posicao'
        ? meta.ate
        : meta.tipo === 'acesso'
          ? camp.acessos
          : n - camp.rebaixamentos;
  const ok = pos > 0 && pos <= limite;
  const jogou = tabela.some((l) => l.jogos > 0);
  return { resultado: final ? ok : null, agora: jogou ? `${pos}º lugar` : 'campeonato não começou', noCaminho: ok };
}

/** Assina uma oferta: recebe o adiantamento e descarta as outras do mesmo espaço. */
export function assinarPatrocinio(anterior: EstadoJogo, tecnico: number, id: number): Resultado {
  const t = anterior.tecnicos[tecnico];
  if (!t || t.demissao) return { estado: anterior, ok: false, texto: 'Sem clube.' };
  if (anterior.rodadaAtual > PRAZO_PATROCINIO)
    return { estado: anterior, ok: false, texto: 'O prazo para assinar patrocínios desta temporada já passou.' };
  const estado = structuredClone(anterior);
  const clube = estado.clubes[t.clubeId]!;
  const oferta = clube.patrocinios?.find((p) => p.id === id && p.situacao === 'oferta');
  if (!oferta) return { estado: anterior, ok: false, texto: 'Oferta não encontrada.' };
  fechar(estado, clube.id, oferta);
  return { estado, ok: true, texto: `Contrato com ${oferta.empresa} assinado.` };
}

function fechar(estado: EstadoJogo, clubeId: string, oferta: Patrocinio) {
  const clube = estado.clubes[clubeId]!;
  oferta.situacao = 'ativo';
  clube.patrocinios = clube.patrocinios!.filter((p) => p === oferta || p.espaco !== oferta.espaco || p.situacao !== 'oferta');
  movimentar(estado, clubeId, 'patrocinio', oferta.adiantamento, `${oferta.empresa}: adiantamento`);
  publicar(estado, {
    tipo: 'patrocinio',
    clubeIds: [clubeId],
    titulo: `${oferta.empresa} é ${oferta.espaco === 'material' ? 'a nova fornecedora de material' : `o novo patrocinador ${oferta.espaco === 'master' ? 'master' : 'de manga'}`} ${clube.feminino ? 'da' : 'do'} ${clube.nome}`,
    texto: `Contrato de ${(oferta.valor / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} milhões para a temporada ${estado.ano}.`,
  });
}

/**
 * A cada data: gera ofertas para quem assumiu um clube no meio do ano, a diretoria
 * assina as seguras de quem passou do prazo e metas de copa perdidas são avisadas.
 */
export function prazoDosPatrocinios(estado: EstadoJogo, rng: Rng) {
  ofertasDePatrocinio(estado, rng);
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    const clube = estado.clubes[t.clubeId];
    if (!clube?.patrocinios) return;
    if (estado.rodadaAtual > PRAZO_PATROCINIO) {
      const assinadas: string[] = [];
      for (const espaco of Object.keys(ESPACOS) as EspacoPatrocinio[]) {
        const doEspaco = clube.patrocinios.filter((p) => p.espaco === espaco);
        if (doEspaco.some((p) => p.situacao !== 'oferta')) continue;
        const segura = doEspaco.find((p) => !p.meta) ?? doEspaco[0];
        if (!segura) continue;
        fechar(estado, clube.id, segura);
        assinadas.push(`${segura.empresa} (${ESPACOS[espaco].nome.toLowerCase()})`);
      }
      clube.patrocinios = clube.patrocinios.filter((p) => p.situacao !== 'oferta');
      if (assinadas.length)
        enviarMensagem(estado, i, {
          assunto: 'Patrocínios assinados pela diretoria',
          texto: `O prazo acabou e a diretoria fechou as ofertas mais seguras: ${assinadas.join(', ')}.`,
        });
    }
    for (const p of clube.patrocinios) {
      if (p.situacao !== 'ativo' || p.meta?.tipo !== 'copa') continue;
      if (situacaoDaMeta(estado, clube.id, p.meta).resultado === false) {
        p.situacao = 'perdido';
        enviarMensagem(estado, i, {
          assunto: `Meta perdida: ${p.empresa}`,
          texto: `Com a eliminação na copa, a meta do patrocínio (${descreverMeta(estado, clube.id, p.meta).toLowerCase()}) não foi cumprida. O restante do contrato (${(
            (p.valor - p.adiantamento) /
            1e6
          ).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi) não será pago.`,
        });
      } else if (situacaoDaMeta(estado, clube.id, p.meta).resultado === true) {
        p.situacao = 'cumprido';
        movimentar(estado, clube.id, 'patrocinio', p.valor - p.adiantamento, `${p.empresa}: meta cumprida`);
        enviarMensagem(estado, i, {
          assunto: `Meta cumprida: ${p.empresa}`,
          texto: `A campanha na copa garantiu a meta do patrocínio. O restante do contrato já entrou no caixa.`,
        });
      }
    }
  });
}

/** Fim da temporada: paga o restante dos contratos com meta cumprida. */
export function acertarPatrocinios(estado: EstadoJogo) {
  for (const clube of Object.values(estado.clubes)) {
    if (!clube.patrocinios?.length) continue;
    const tecnico = estado.tecnicos.findIndex((t) => !t.demissao && t.clubeId === clube.id);
    const linhas: string[] = [];
    for (const p of clube.patrocinios) {
      if (p.situacao !== 'ativo') continue;
      const ok = situacaoDaMeta(estado, clube.id, p.meta, true).resultado === true;
      p.situacao = ok ? 'cumprido' : 'perdido';
      if (ok && ehUsuario(estado, clube.id))
        movimentar(estado, clube.id, 'patrocinio', p.valor - p.adiantamento, `${p.empresa}: restante`);
      else if (ok) clube.caixa += p.valor - p.adiantamento;
      linhas.push(
        `${p.empresa}: ${ok ? `recebeu ${((p.valor - p.adiantamento) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : 'meta não cumprida'}`,
      );
    }
    if (tecnico >= 0 && linhas.length)
      enviarMensagem(estado, tecnico, { assunto: `Patrocínios de ${estado.ano}: acerto final`, texto: linhas.join('. ') + '.' });
  }
}
