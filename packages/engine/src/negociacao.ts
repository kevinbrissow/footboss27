import { IDADE_LIMITE_JUNIORES, MAX_JUNIORES, subir } from './clube';
import { ehUsuario } from './confianca';
import { movimentar } from './financas';
import { valorDeMercado } from './gerador';
import {
  chegouHaPouco,
  emprestar,
  enviarMensagem,
  liberadoEm,
  LIVRE,
  MAX_ELENCO,
  noticiaDeRecusa,
  ofertarAHumano,
  podeTransferir,
  type Resultado,
} from './mercado';
import { dinheiroCurto, NOME_POSICAO, publicar } from './noticias';
import type { EstadoJogo, Jogador } from './tipos';

const elenco = (estado: EstadoJogo, clubeId: string) => Object.values(estado.jogadores).filter((j) => j.clubeId === clubeId);

/** Taxa que o clube pede para emprestar um jogador até o fim da temporada. */
export function taxaEmprestimo(j: Jogador): number {
  return Math.max(20_000, Math.round((j.salario * 2 + j.valor * 0.04) / 10_000) * 10_000);
}

/**
 * Por que o clube não empresta o jogador (ou null se aceita): titulares e
 * estrelas não saem; o elenco não pode ficar curto.
 */
export function motivoRecusaEmprestimo(estado: EstadoJogo, j: Jogador): string | null {
  const dono = estado.clubes[j.clubeId];
  if (!dono) return 'O jogador está sem clube: contrate-o direto.';
  if (j.emprestimo) return `${j.nome} já está emprestado.`;
  if (chegouHaPouco(estado, j)) return liberadoEm(j);
  const doClube = elenco(estado, j.clubeId).sort((a, b) => b.forca - a.forca);
  const posicao = doClube.findIndex((x) => x.id === j.id);
  if (posicao < 13 && !j.aEmprestimo)
    return `${j.nome} é titular ${dono.feminino ? 'da' : 'do'} ${dono.nome} e não será emprestado.`;
  if (doClube.length <= 20) return `${dono.nome} está com o elenco curto e não empresta ninguém agora.`;
  return null;
}

/** O técnico pede um jogador de outro clube emprestado até o fim da temporada. */
export function pedirEmprestimo(anterior: EstadoJogo, tecnico: number, jogadorId: string): Resultado {
  const t = anterior.tecnicos[tecnico];
  const j0 = anterior.jogadores[jogadorId];
  if (!t || t.demissao) return { estado: anterior, ok: false, texto: 'Você está sem clube.' };
  if (!j0 || j0.clubeId === t.clubeId || j0.clubeId === LIVRE) return { estado: anterior, ok: false, texto: 'Jogador inválido.' };
  if (ehUsuario(anterior, j0.clubeId)) return ofertarAHumano(anterior, tecnico, jogadorId, 'emprestimo', taxaEmprestimo(j0));
  if (!podeTransferir(anterior)) return { estado: anterior, ok: false, texto: 'A janela de transferências está fechada.' };
  if (elenco(anterior, t.clubeId).length >= MAX_ELENCO)
    return { estado: anterior, ok: false, texto: `Seu elenco já tem ${MAX_ELENCO} jogadores.` };
  const recusa = motivoRecusaEmprestimo(anterior, j0);
  if (recusa) {
    if (chegouHaPouco(anterior, j0)) return { estado: anterior, ok: false, texto: recusa };
    const estado = structuredClone(anterior);
    noticiaDeRecusa(estado, t.clubeId, j0, taxaEmprestimo(j0), true);
    return { estado, ok: false, texto: recusa };
  }
  const taxa = taxaEmprestimo(j0);
  if (anterior.clubes[t.clubeId]!.caixa < taxa)
    return { estado: anterior, ok: false, texto: `Falta caixa para a taxa de empréstimo (${dinheiroCurto(taxa)}).` };
  const estado = structuredClone(anterior);
  const j = estado.jogadores[jogadorId]!;
  const dono = estado.clubes[j0.clubeId]!;
  emprestar(estado, j, t.clubeId, taxa);
  enviarMensagem(estado, tecnico, {
    assunto: `${j.nome} chega emprestado`,
    texto: `${j.nome} (${NOME_POSICAO[j.posicao]}, força ${j.forca}) chega ${dono.feminino ? 'da' : 'do'} ${dono.nome} até o fim de ${estado.ano}. Taxa de ${dinheiroCurto(taxa)}; o salário de ${dinheiroCurto(j.salario)}/mês fica com você.`,
  });
  return { estado, ok: true, texto: `${j.nome} chegou emprestado até o fim da temporada.` };
}

/** Onde está um junior: clube e o próprio jogador. */
export function acharJunior(estado: EstadoJogo, juniorId: string): { clubeId: string; j: Jogador } | undefined {
  for (const [clubeId, base] of Object.entries(estado.juniores ?? {})) {
    const j = base.find((x) => x.id === juniorId);
    if (j) return { clubeId, j };
  }
  return undefined;
}

/** Quanto o clube pede por um garoto da base: paga-se o potencial, não só a força. */
export function precoJunior(estado: EstadoJogo, j: Jogador): number {
  const idade = estado.ano - j.nascimento;
  const v = Math.max(j.valor * 1.5, valorDeMercado(j.potencial - 10, idade) * 0.5, 50_000);
  return Math.round(v / 10_000) * 10_000;
}

/** Proposta por um junior de outro clube: entra na sua base (ou no elenco, se a base estiver cheia). */
export function proporJunior(anterior: EstadoJogo, tecnico: number, juniorId: string, valor: number): Resultado {
  const t = anterior.tecnicos[tecnico];
  if (!t || t.demissao) return { estado: anterior, ok: false, texto: 'Você está sem clube.' };
  const achado = acharJunior(anterior, juniorId);
  if (!achado || achado.clubeId === t.clubeId) return { estado: anterior, ok: false, texto: 'Jogador inválido.' };
  if (ehUsuario(anterior, achado.clubeId))
    return { estado: anterior, ok: false, texto: 'Esse garoto é de outro técnico humano.' };
  if (!podeTransferir(anterior)) return { estado: anterior, ok: false, texto: 'A janela de transferências está fechada.' };
  const pedido = precoJunior(anterior, achado.j);
  const dono = anterior.clubes[achado.clubeId]!;
  if (valor < pedido * 0.95)
    return {
      estado: anterior,
      ok: false,
      texto: `${dono.nome} recusou: pede ${dinheiroCurto(pedido)} pelo garoto.`,
    };
  if (anterior.clubes[t.clubeId]!.caixa < valor)
    return { estado: anterior, ok: false, texto: 'O clube não tem caixa para essa proposta.' };
  const minhaBase = anterior.juniores?.[t.clubeId] ?? [];
  const naBase = minhaBase.length < MAX_JUNIORES && anterior.ano - achado.j.nascimento <= IDADE_LIMITE_JUNIORES;
  if (!naBase && elenco(anterior, t.clubeId).length >= MAX_ELENCO)
    return { estado: anterior, ok: false, texto: 'Sua base e seu elenco estão cheios.' };

  const estado = structuredClone(anterior);
  estado.juniores![achado.clubeId] = estado.juniores![achado.clubeId]!.filter((x) => x.id !== juniorId);
  const j = structuredClone(achado.j);
  movimentar(estado, t.clubeId, 'contratacoes', -valor, `${j.nome} (base)`);
  movimentar(estado, achado.clubeId, 'vendas', valor, `${j.nome} (base)`);
  if (naBase) {
    j.clubeId = t.clubeId;
    (estado.juniores![t.clubeId] ??= []).push(j);
  } else subir(estado, t.clubeId, j);
  publicar(estado, {
    campeonatoId: estado.campeonatos.find((c) => c.clubeIds.includes(t.clubeId))?.id,
    tipo: 'contratacao',
    clubeIds: [t.clubeId, achado.clubeId],
    titulo: `${estado.clubes[t.clubeId]!.nome} contrata promessa ${dono.feminino ? 'da' : 'do'} ${dono.nome}`,
    texto: `${j.nome}, ${NOME_POSICAO[j.posicao]} de ${estado.ano - j.nascimento} anos, sai da base por ${dinheiroCurto(valor)}.`,
  });
  return {
    estado,
    ok: true,
    texto: `${j.nome} é seu por ${dinheiroCurto(valor)}! ${naBase ? 'Ele foi para a sua base (aba Clube).' : 'Ele foi direto para o elenco.'}`,
  };
}
