import { movimentar } from './financas';
import { ehUsuario } from './confianca';
import { forcaMediaPorReputacao, salarioPara } from './gerador';
import { rodadaEquivalente } from './copa';
import { textoDaData } from './datas';
import { dinheiroCurto, janelaAberta, marco, NOME_POSICAO, publicar } from './noticias';
import { Rng } from './rng';
import type { EstadoJogo, Jogador, Mensagem } from './tipos';

/** Clube "fictício" dos jogadores sem contrato. */
export const LIVRE = 'livre';
export const MAX_ELENCO = 35;
export const MIN_ELENCO = 18;

const idade = (estado: EstadoJogo, j: Jogador) => estado.ano - j.nascimento;
const elenco = (estado: EstadoJogo, clubeId: string) => Object.values(estado.jogadores).filter((j) => j.clubeId === clubeId);

// ------------------------------------------------------------------ mensagens

export function enviarMensagem(
  estado: EstadoJogo,
  tecnico: number,
  m: Pick<Mensagem, 'assunto' | 'texto'> & Partial<Pick<Mensagem, 'oferta' | 'multa' | 'evento' | 'convite'>>,
) {
  estado.mensagens ??= [];
  estado.seqMensagem ??= 1;
  estado.mensagens.push({ id: estado.seqMensagem++, ano: estado.ano, rodada: estado.rodadaAtual, tecnico, lida: false, ...m });
  if (estado.mensagens.length > 300) estado.mensagens.splice(0, estado.mensagens.length - 300);
}

export function marcarLida(anterior: EstadoJogo, id: number): EstadoJogo {
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === id);
  if (m) m.lida = true;
  return estado;
}

export const naoLidas = (estado: EstadoJogo, tecnico: number) =>
  (estado.mensagens ?? []).filter((m) => m.tecnico === tecnico && !m.lida).length;

// ------------------------------------------------------------------ regras de preço

/** A janela de transferências está aberta? (sem clube, dá para contratar sempre) */
export function podeTransferir(estado: EstadoJogo): boolean {
  const ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
  return janelaAberta(rodadaEquivalente(estado, estado.rodadaAtual)) || estado.rodadaAtual > ultima;
}

/** Quem chegou ao clube por transferência fica ao menos um ano antes de poder sair de novo. */
export function chegouHaPouco(estado: EstadoJogo, j: Jogador): boolean {
  return j.chegouEm !== undefined && marco(estado.ano, estado.rodadaAtual) < j.chegouEm + 100;
}

/** Texto de quando o jogador volta a poder ser negociado. */
export function liberadoEm(j: Jogador): string {
  const ano = Math.floor((j.chegouEm ?? 0) / 100) + 1;
  return `${j.nome} chegou há menos de um ano e só pode ser negociado a partir de ${ano}.`;
}

/** Os jogadores mais valiosos do clube, do mais caro para o mais barato. */
const maisValiosos = (estado: EstadoJogo, clubeId: string) =>
  elenco(estado, clubeId)
    .sort((a, b) => b.valor - a.valor)
    .map((o) => o.id);

/**
 * Quanto o clube pede pelo jogador: titular custa mais e os mais valiosos do
 * elenco são quase intocáveis (o melhor sai por mais do dobro do valor).
 */
export function precoPedido(estado: EstadoJogo, j: Jogador): number {
  if (j.clubeId === LIVRE) return 0;
  const doClube = elenco(estado, j.clubeId)
    .filter((o) => o.posicao === j.posicao)
    .sort((a, b) => b.forca - a.forca);
  const titular = doClube[0]?.id === j.id;
  const ranking = maisValiosos(estado, j.clubeId).indexOf(j.id);
  const anosContrato = Math.max(0, j.contratoAte - estado.ano);
  let fator = titular ? 1.45 : 1.15;
  if (ranking === 0) fator = Math.max(fator, 2.3);
  else if (ranking >= 1 && ranking <= 2) fator = Math.max(fator, 1.85);
  else if (ranking >= 3 && ranking <= 4) fator = Math.max(fator, 1.6);
  if (anosContrato === 0) fator *= ranking >= 0 && ranking <= 2 ? 0.8 : 0.6;
  if (j.aVenda) fator *= 0.9;
  return Math.round((j.valor * fator) / 50_000) * 50_000 || j.valor;
}

/** Nota média do jogador na temporada (null se jogou pouco). */
export function notaDaTemporada(j: Jogador): number | null {
  const t = j.estatisticas?.temporada;
  if (!t || t.jogos < 5) return null;
  return t.somaNotas / t.jogos;
}

/**
 * Na renovação, o jogador pede pelo que jogou na temporada: quem foi mal
 * aceita ganhar menos; quem foi bem pede aumento, sem exagero.
 */
export function fatorDesempenho(j: Jogador): number {
  const nota = notaDaTemporada(j);
  if (nota === null) {
    // Jogou pouco: sem argumento para pedir aumento.
    const jogos = j.estatisticas?.temporada.jogos ?? 0;
    return jogos === 0 ? 0.92 : 0.97;
  }
  // 6,6 é o normal; cada décimo acima vale ~4% (até +30%), abaixo aceita até -20%.
  return Math.max(0.8, Math.min(1.3, 1 + (nota - 6.6) * 0.4));
}

/** Salário que o jogador quer para assinar (ou renovar) com um clube. */
export function salarioPedido(estado: EstadoJogo, j: Jogador, clubeId: string): number {
  const rep = estado.clubes[clubeId]?.reputacao ?? 50;
  // Clube pequeno precisa pagar mais para convencer um jogador bom.
  const acima = Math.max(0, j.forca - forcaMediaPorReputacao(rep) - 4);
  if (j.clubeId === clubeId) {
    // Renovação: parte do salário atual e do que o mercado paga, corrigido pela temporada.
    const base = j.salario * 0.7 + Math.max(j.salario, salarioPara(j.valor)) * 0.3;
    return Math.round((base * fatorDesempenho(j) * (1 + acima * 0.02)) / 1000) * 1000;
  }
  const base = Math.max(j.salario, salarioPara(j.valor));
  const fator = 1.15 * (1 + acima * 0.04);
  return Math.round((base * fator) / 1000) * 1000;
}

export interface Resultado {
  estado: EstadoJogo;
  ok: boolean;
  texto: string;
}

function transferir(estado: EstadoJogo, j: Jogador, paraId: string, preco: number, salario: number, anos: number) {
  const deId = j.clubeId;
  const de = estado.clubes[deId];
  const para = estado.clubes[paraId];
  movimentar(estado, paraId, 'contratacoes', -preco, j.nome);
  movimentar(estado, deId, 'vendas', preco, j.nome);
  const numeros = new Set(elenco(estado, paraId).map((o) => o.numero));
  j.clubeId = paraId;
  if (numeros.has(j.numero)) j.numero = [...Array(99).keys()].map((n) => n + 1).find((n) => !numeros.has(n)) ?? j.numero;
  j.salario = salario;
  j.contratoAte = estado.ano + anos;
  j.amarelos = 0;
  j.chegouEm = marco(estado.ano, estado.rodadaAtual);
  j.aVenda = false;
  j.aEmprestimo = false;
  delete j.emprestimo;
  // Tira da escalação salva do clube antigo.
  const esc = estado.escalacoes[deId];
  if (esc) {
    esc.titulares = esc.titulares.map((id) => (id === j.id ? '' : id));
    if (esc.reservas) esc.reservas = esc.reservas.filter((id) => id !== j.id);
  }
  if (para) {
    publicar(estado, {
      campeonatoId: estado.campeonatos.find((c) => c.clubeIds.includes(paraId))?.id,
      tipo: 'contratacao',
      clubeIds: de ? [paraId, deId] : [paraId],
      titulo: `${para.nome} contrata ${j.nome}`,
      texto: de
        ? `O ${NOME_POSICAO[j.posicao]} de ${idade(estado, j)} anos (força ${j.forca}) deixa ${de.feminino ? 'a' : 'o'} ${de.nome} por ${dinheiroCurto(preco)}.`
        : `O ${NOME_POSICAO[j.posicao]} de ${idade(estado, j)} anos (força ${j.forca}) estava sem clube e assina por ${anos} ano(s).`,
    });
  }
}

// ------------------------------------------------------------------ ações do técnico humano

/**
 * Proposta do técnico por um jogador de outro clube (ou sem clube).
 * O clube decide pelo valor; o jogador, pelo salário e pela grandeza do clube.
 */
export function proporContratacao(
  anterior: EstadoJogo,
  tecnico: number,
  jogadorId: string,
  valor: number,
  salario: number,
  anos: number,
): Resultado {
  const t = anterior.tecnicos[tecnico];
  const j0 = anterior.jogadores[jogadorId];
  if (!t || t.demissao) return { estado: anterior, ok: false, texto: 'Você está sem clube.' };
  if (!j0 || j0.clubeId === t.clubeId) return { estado: anterior, ok: false, texto: 'Jogador inválido.' };
  if (j0.emprestimo)
    return {
      estado: anterior,
      ok: false,
      texto: `${j0.nome} está emprestado e só pode ser negociado quando voltar ao clube dele.`,
    };
  const livre = j0.clubeId === LIVRE;
  if (!livre && chegouHaPouco(anterior, j0)) return { estado: anterior, ok: false, texto: liberadoEm(j0) };
  if (!livre && !podeTransferir(anterior))
    return {
      estado: anterior,
      ok: false,
      texto: 'A janela de transferências está fechada. Só dá para contratar quem está sem clube.',
    };
  const meu = anterior.clubes[t.clubeId]!;
  if (elenco(anterior, t.clubeId).length >= MAX_ELENCO)
    return { estado: anterior, ok: false, texto: `Seu elenco já tem ${MAX_ELENCO} jogadores.` };
  if (valor > meu.caixa) return { estado: anterior, ok: false, texto: 'O clube não tem caixa para essa proposta.' };

  if (ehUsuario(anterior, j0.clubeId)) return ofertarAHumano(anterior, tecnico, jogadorId, 'compra', valor, salario, anos);
  const pedido = precoPedido(anterior, j0);
  if (!livre && valor < pedido * 0.95) {
    // A recusa vira notícia: a imprensa fica sabendo do interesse.
    const estado = structuredClone(anterior);
    noticiaDeRecusa(estado, t.clubeId, j0, valor);
    return {
      estado,
      ok: false,
      texto:
        valor >= pedido * 0.75
          ? `${anterior.clubes[j0.clubeId]!.nome} recusou, mas aceita negociar por ${dinheiroCurto(pedido)}.`
          : `${anterior.clubes[j0.clubeId]!.nome} recusou a proposta: está longe do que pedem (${dinheiroCurto(pedido)}).`,
    };
  }
  const quer = salarioPedido(anterior, j0, t.clubeId);
  if (salario < quer)
    return { estado: anterior, ok: false, texto: `${j0.nome} só aceita assinar por ${dinheiroCurto(quer)} de salário.` };

  const estado = structuredClone(anterior);
  transferir(estado, estado.jogadores[jogadorId]!, t.clubeId, livre ? 0 : valor, salario, Math.max(1, Math.min(5, anos)));
  enviarMensagem(estado, tecnico, {
    assunto: `${j0.nome} contratado`,
    texto: `${j0.nome} assinou até ${estado.ano + anos}${livre ? '' : ` por ${dinheiroCurto(valor)}`}, com salário de ${dinheiroCurto(salario)}.`,
  });
  return { estado, ok: true, texto: `${j0.nome} é o novo reforço!` };
}

/**
 * Proposta por um jogador de outro técnico humano: vira uma mensagem para ele
 * aceitar ou recusar. O dinheiro só muda de mãos quando ele aceita.
 */
export function ofertarAHumano(
  anterior: EstadoJogo,
  tecnico: number,
  jogadorId: string,
  tipo: 'compra' | 'emprestimo',
  valor: number,
  salario?: number,
  anos?: number,
): Resultado {
  const t = anterior.tecnicos[tecnico];
  const j0 = anterior.jogadores[jogadorId];
  if (!t || t.demissao) return { estado: anterior, ok: false, texto: 'Você está sem clube.' };
  if (!j0 || j0.clubeId === t.clubeId) return { estado: anterior, ok: false, texto: 'Jogador inválido.' };
  const dono = anterior.tecnicos.findIndex((x) => !x.demissao && x.clubeId === j0.clubeId);
  if (dono < 0) return { estado: anterior, ok: false, texto: 'Esse jogador não é de um técnico humano.' };
  if (j0.emprestimo) return { estado: anterior, ok: false, texto: `${j0.nome} está emprestado e não pode ser negociado agora.` };
  if (chegouHaPouco(anterior, j0)) return { estado: anterior, ok: false, texto: liberadoEm(j0) };
  if (!podeTransferir(anterior)) return { estado: anterior, ok: false, texto: 'A janela de transferências está fechada.' };
  if (elenco(anterior, t.clubeId).length >= MAX_ELENCO)
    return { estado: anterior, ok: false, texto: `Seu elenco já tem ${MAX_ELENCO} jogadores.` };
  if (!(valor >= 0) || valor > anterior.clubes[t.clubeId]!.caixa)
    return { estado: anterior, ok: false, texto: 'O clube não tem caixa para essa proposta.' };
  const pendente = anterior.mensagens.some(
    (m) =>
      !m.respondida &&
      m.oferta?.deTecnico === tecnico &&
      m.oferta.jogadorId === jogadorId &&
      m.ano === anterior.ano &&
      m.oferta.validaAte >= anterior.rodadaAtual,
  );
  if (pendente) return { estado: anterior, ok: false, texto: `Você já tem uma proposta por ${j0.nome} esperando resposta.` };
  const estado = structuredClone(anterior);
  const meu = estado.clubes[t.clubeId]!;
  const emprestimo = tipo === 'emprestimo';
  const sal = emprestimo ? j0.salario : Math.max(1, Math.round(salario ?? j0.salario));
  enviarMensagem(estado, dono, {
    assunto: `${t.nome} quer ${emprestimo ? 'emprestado ' : ''}${j0.nome}`,
    texto: emprestimo
      ? `${t.nome}, técnico ${meu.feminino ? 'da' : 'do'} ${meu.nome}, pede ${j0.nome} emprestado até o fim de ${estado.ano} e paga ${dinheiroCurto(valor)} de taxa, além do salário.`
      : `${t.nome}, técnico ${meu.feminino ? 'da' : 'do'} ${meu.nome}, oferece ${dinheiroCurto(valor)} por ${j0.nome} (salário de ${dinheiroCurto(sal)} por ${Math.max(1, Math.min(5, anos ?? 3))} ano(s)).`,
    oferta: {
      jogadorId,
      clubeId: t.clubeId,
      valor,
      validaAte: estado.rodadaAtual + 2,
      tipo,
      deTecnico: tecnico,
      ...(emprestimo ? {} : { salario: sal, anos: Math.max(1, Math.min(5, anos ?? 3)) }),
    },
  });
  return {
    estado,
    ok: true,
    texto: `Proposta enviada a ${anterior.tecnicos[dono]!.nome}. A resposta chega nas suas mensagens.`,
  };
}

export function colocarAVenda(anterior: EstadoJogo, tecnico: number, jogadorId: string, aVenda: boolean): EstadoJogo {
  const t = anterior.tecnicos[tecnico];
  const j0 = anterior.jogadores[jogadorId];
  if (!t || j0?.clubeId !== t.clubeId || j0.emprestimo) return anterior;
  const estado = structuredClone(anterior);
  estado.jogadores[jogadorId]!.aVenda = aVenda;
  return estado;
}

/** Deixa o jogador disponível (ou não) para empréstimo: clubes menores passam a pedir. */
export function colocarParaEmprestimo(anterior: EstadoJogo, tecnico: number, jogadorId: string, sim: boolean): EstadoJogo {
  const t = anterior.tecnicos[tecnico];
  const j0 = anterior.jogadores[jogadorId];
  if (!t || j0?.clubeId !== t.clubeId || j0.emprestimo) return anterior;
  const estado = structuredClone(anterior);
  estado.jogadores[jogadorId]!.aEmprestimo = sim;
  return estado;
}

/** Empresta o jogador até o fim da temporada: o outro clube paga a taxa e o salário. */
export function emprestar(estado: EstadoJogo, j: Jogador, paraId: string, taxa: number) {
  const deId = j.clubeId;
  const de = estado.clubes[deId]!;
  const para = estado.clubes[paraId]!;
  if (taxa) {
    movimentar(estado, paraId, 'emprestimos', -taxa, j.nome);
    movimentar(estado, deId, 'emprestimos', taxa, j.nome);
  }
  const esc = estado.escalacoes[deId];
  if (esc) {
    esc.titulares = esc.titulares.map((id) => (id === j.id ? '' : id));
    if (esc.reservas) esc.reservas = esc.reservas.filter((id) => id !== j.id);
  }
  const numeros = new Set(elenco(estado, paraId).map((o) => o.numero));
  j.clubeId = paraId;
  if (numeros.has(j.numero)) j.numero = [...Array(99).keys()].map((n) => n + 1).find((n) => !numeros.has(n)) ?? j.numero;
  j.emprestimo = { origemId: deId, ate: estado.ano };
  j.aVenda = false;
  j.aEmprestimo = false;
  j.amarelos = 0;
  publicar(estado, {
    campeonatoId: estado.campeonatos.find((c) => c.clubeIds.includes(paraId))?.id,
    tipo: 'contratacao',
    clubeIds: [paraId, deId],
    titulo: `${para.nome} acerta empréstimo de ${j.nome}`,
    texto: `O ${NOME_POSICAO[j.posicao]} de ${idade(estado, j)} anos chega emprestado ${de.feminino ? 'pela' : 'pelo'} ${de.nome} até o fim da temporada.`,
  });
}

/** Fim de temporada: emprestados voltam aos clubes de origem. */
export function devolverEmprestados(estado: EstadoJogo) {
  for (const j of Object.values(estado.jogadores)) {
    if (!j.emprestimo || j.emprestimo.ate > estado.ano) continue;
    const { origemId } = j.emprestimo;
    const esc = estado.escalacoes[j.clubeId];
    if (esc) {
      esc.titulares = esc.titulares.map((id) => (id === j.id ? '' : id));
      if (esc.reservas) esc.reservas = esc.reservas.filter((id) => id !== j.id);
    }
    const veioDe = j.clubeId;
    delete j.emprestimo;
    if (!estado.clubes[origemId]) {
      j.clubeId = LIVRE;
      continue;
    }
    const numeros = new Set(elenco(estado, origemId).map((o) => o.numero));
    j.clubeId = origemId;
    if (numeros.has(j.numero)) j.numero = [...Array(99).keys()].map((n) => n + 1).find((n) => !numeros.has(n)) ?? j.numero;
    const t = estado.tecnicos.findIndex((x) => !x.demissao && x.clubeId === origemId);
    if (t >= 0) {
      const s = j.estatisticas.temporada;
      enviarMensagem(estado, t, {
        assunto: `${j.nome} voltou de empréstimo`,
        texto: `${j.nome} voltou ${estado.clubes[veioDe]?.feminino ? 'da' : 'do'} ${estado.clubes[veioDe]?.nome ?? 'empréstimo'}: ${s.jogos} jogos e ${s.gols} gols na temporada. Força atual ${j.forca}.`,
      });
    }
  }
}

/** Renova o contrato: o jogador pede um salário e aceita se for pago. */
export function renovarContrato(
  anterior: EstadoJogo,
  tecnico: number,
  jogadorId: string,
  anos: number,
  salario: number,
): Resultado {
  const t = anterior.tecnicos[tecnico];
  const j0 = anterior.jogadores[jogadorId];
  if (!t || !j0 || j0.clubeId !== t.clubeId) return { estado: anterior, ok: false, texto: 'Jogador inválido.' };
  const quer = salarioPedido(anterior, j0, t.clubeId);
  if (salario < quer)
    return { estado: anterior, ok: false, texto: `${j0.nome} quer ${dinheiroCurto(quer)} por mês para renovar.` };
  const estado = structuredClone(anterior);
  const j = estado.jogadores[jogadorId]!;
  j.salario = salario;
  j.contratoAte = Math.max(j.contratoAte, estado.ano) + Math.max(1, Math.min(5, anos));
  return { estado, ok: true, texto: `${j.nome} renovou até ${j.contratoAte}.` };
}

/** Rescinde o contrato: o clube paga 3 salários de multa e o jogador fica livre. */
export function dispensar(anterior: EstadoJogo, tecnico: number, jogadorId: string): Resultado {
  const t = anterior.tecnicos[tecnico];
  const j0 = anterior.jogadores[jogadorId];
  if (!t || !j0 || j0.clubeId !== t.clubeId) return { estado: anterior, ok: false, texto: 'Jogador inválido.' };
  if (elenco(anterior, t.clubeId).length <= MIN_ELENCO)
    return { estado: anterior, ok: false, texto: `O elenco não pode ficar com menos de ${MIN_ELENCO} jogadores.` };
  const estado = structuredClone(anterior);
  const j = estado.jogadores[jogadorId]!;
  movimentar(estado, t.clubeId, 'contratacoes', -j.salario * 3, `Rescisão: ${j.nome}`);
  const esc = estado.escalacoes[t.clubeId];
  if (esc) {
    esc.titulares = esc.titulares.map((id) => (id === j.id ? '' : id));
    if (esc.reservas) esc.reservas = esc.reservas.filter((id) => id !== j.id);
  }
  j.clubeId = LIVRE;
  j.aVenda = false;
  return { estado, ok: true, texto: `${j.nome} foi dispensado (multa de ${dinheiroCurto(j.salario * 3)}).` };
}

/** Aceita ou recusa uma oferta recebida pela central de mensagens. */
export function responderOferta(anterior: EstadoJogo, mensagemId: number, aceitar: boolean): Resultado {
  const m0 = anterior.mensagens.find((m) => m.id === mensagemId);
  if (!m0?.oferta || m0.respondida) return { estado: anterior, ok: false, texto: 'Oferta indisponível.' };
  const t = anterior.tecnicos[m0.tecnico];
  const j0 = anterior.jogadores[m0.oferta.jogadorId];
  if (!t || !j0 || j0.clubeId !== t.clubeId)
    return { estado: anterior, ok: false, texto: 'O jogador não está mais no seu clube.' };
  if (m0.oferta.validaAte < anterior.rodadaAtual && anterior.ano === m0.ano)
    return { estado: anterior, ok: false, texto: 'A oferta expirou.' };
  if (aceitar && elenco(anterior, t.clubeId).length <= MIN_ELENCO)
    return { estado: anterior, ok: false, texto: `O elenco não pode ficar com menos de ${MIN_ELENCO} jogadores.` };
  const humano = m0.oferta.deTecnico;
  if (humano !== undefined) return responderOfertaHumana(anterior, mensagemId, aceitar);
  if (aceitar && !podeTransferir(anterior))
    return { estado: anterior, ok: false, texto: 'A janela de transferências fechou: essa proposta não vale mais.' };
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === mensagemId)!;
  m.respondida = aceitar ? 'aceita' : 'recusada';
  m.lida = true;
  if (!aceitar) {
    noticiaDeRecusa(estado, m0.oferta.clubeId, j0, m0.oferta.valor, m0.oferta.tipo === 'emprestimo');
    return { estado, ok: true, texto: 'Oferta recusada.' };
  }
  const j = estado.jogadores[j0.id]!;
  if (m0.oferta.tipo === 'emprestimo') {
    emprestar(estado, j, m0.oferta.clubeId, m0.oferta.valor);
    return { estado, ok: true, texto: `${j.nome} foi emprestado até o fim da temporada.` };
  }
  transferir(estado, j, m0.oferta.clubeId, m0.oferta.valor, Math.max(j.salario, salarioPara(j.valor)), 3);
  return { estado, ok: true, texto: `${j.nome} foi vendido por ${dinheiroCurto(m0.oferta.valor)}.` };
}

/** Resposta a uma proposta de outro técnico humano: ele fica sabendo pelas mensagens. */
function responderOfertaHumana(anterior: EstadoJogo, mensagemId: number, aceitar: boolean): Resultado {
  const m0 = anterior.mensagens.find((m) => m.id === mensagemId)!;
  const o = m0.oferta!;
  const comprador = anterior.tecnicos[o.deTecnico!];
  const j0 = anterior.jogadores[o.jogadorId]!;
  const vendedor = anterior.tecnicos[m0.tecnico]!;
  const emprestimo = o.tipo === 'emprestimo';
  if (aceitar) {
    if (!comprador || comprador.demissao || comprador.clubeId !== o.clubeId)
      return { estado: anterior, ok: false, texto: 'O técnico que fez a proposta não está mais nesse clube.' };
    if (!podeTransferir(anterior)) return { estado: anterior, ok: false, texto: 'A janela de transferências está fechada.' };
    if (anterior.clubes[o.clubeId]!.caixa < o.valor)
      return { estado: anterior, ok: false, texto: `${anterior.clubes[o.clubeId]!.nome} não tem mais caixa para pagar.` };
    if (elenco(anterior, o.clubeId).length >= MAX_ELENCO)
      return {
        estado: anterior,
        ok: false,
        texto: `O elenco ${anterior.clubes[o.clubeId]!.feminino ? 'da' : 'do'} ${anterior.clubes[o.clubeId]!.nome} está cheio.`,
      };
  }
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === mensagemId)!;
  m.respondida = aceitar ? 'aceita' : 'recusada';
  m.lida = true;
  const meuClube = estado.clubes[vendedor.clubeId]!;
  if (!aceitar) {
    noticiaDeRecusa(estado, o.clubeId, j0, o.valor, emprestimo);
    if (comprador)
      enviarMensagem(estado, o.deTecnico!, {
        assunto: `Proposta por ${j0.nome} recusada`,
        texto: `${vendedor.nome} (${meuClube.nome}) recusou ${emprestimo ? 'o pedido de empréstimo' : `a proposta de ${dinheiroCurto(o.valor)}`} por ${j0.nome}.`,
      });
    return { estado, ok: true, texto: 'Proposta recusada.' };
  }
  const j = estado.jogadores[j0.id]!;
  if (emprestimo) emprestar(estado, j, o.clubeId, o.valor);
  else transferir(estado, j, o.clubeId, o.valor, o.salario ?? Math.max(j.salario, salarioPara(j.valor)), o.anos ?? 3);
  enviarMensagem(estado, o.deTecnico!, {
    assunto: emprestimo ? `${j.nome} chega emprestado` : `${j.nome} contratado`,
    texto: emprestimo
      ? `${vendedor.nome} aceitou: ${j.nome} chega emprestado ${meuClube.feminino ? 'da' : 'do'} ${meuClube.nome} até o fim de ${estado.ano} (taxa de ${dinheiroCurto(o.valor)}).`
      : `${vendedor.nome} aceitou: ${j.nome} deixa ${meuClube.feminino ? 'a' : 'o'} ${meuClube.nome} por ${dinheiroCurto(o.valor)} e assina até ${j.contratoAte}.`,
  });
  return {
    estado,
    ok: true,
    texto: emprestimo
      ? `${j.nome} foi emprestado até o fim da temporada.`
      : `${j.nome} foi vendido por ${dinheiroCurto(o.valor)}.`,
  };
}

/**
 * Pede mais pela venda (ou pelo empréstimo). O clube interessado melhora a
 * oferta (+10 a 20%) ou desiste — e quanto mais acima do valor de mercado
 * a oferta já estava, maior a chance de desistir. Só uma contraproposta por negociação.
 */
export function contraproposta(anterior: EstadoJogo, mensagemId: number): Resultado {
  const m0 = anterior.mensagens.find((m) => m.id === mensagemId);
  if (!m0?.oferta || m0.respondida) return { estado: anterior, ok: false, texto: 'Oferta indisponível.' };
  if (m0.oferta.contra) return { estado: anterior, ok: false, texto: 'Já houve contraproposta: agora é aceitar ou recusar.' };
  if (m0.oferta.deTecnico !== undefined)
    return { estado: anterior, ok: false, texto: 'Com outro técnico humano é aceitar ou recusar (e conversar com ele!).' };
  const t = anterior.tecnicos[m0.tecnico];
  const j0 = anterior.jogadores[m0.oferta.jogadorId];
  if (!t || !j0 || j0.clubeId !== t.clubeId)
    return { estado: anterior, ok: false, texto: 'O jogador não está mais no seu clube.' };
  if (m0.oferta.validaAte < anterior.rodadaAtual && anterior.ano === m0.ano)
    return { estado: anterior, ok: false, texto: 'A oferta expirou.' };
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === mensagemId)!;
  m.respondida = 'contraproposta';
  m.lida = true;
  const rng = new Rng((estado.rng ^ (mensagemId * 2654435761)) >>> 0);
  const c = estado.clubes[m0.oferta.clubeId]!;
  const emprestimo = m0.oferta.tipo === 'emprestimo';
  const referencia = emprestimo ? Math.max(j0.salario * 2, 50_000) : j0.valor;
  const acima = m0.oferta.valor / referencia;
  const chance = Math.max(0.15, Math.min(0.8, 1.35 - acima * 0.65));
  if (!rng.chance(chance) || c.caixa < m0.oferta.valor * 1.25) {
    noticiaDeRecusa(estado, c.id, j0, m0.oferta.valor, emprestimo, true);
    enviarMensagem(estado, m0.tecnico, {
      assunto: `${c.nome} desiste de ${j0.nome}`,
      texto: `${c.feminino ? 'A' : 'O'} ${c.nome} achou o pedido alto demais e encerrou a negociação por ${j0.nome}.`,
    });
    return { estado, ok: true, texto: `${c.nome} não aceitou pagar mais e desistiu.` };
  }
  // Sempre um aumento de verdade: com valores baixos (taxas de empréstimo), o arredondamento devolvia o mesmo número.
  const piso = m0.oferta.valor + Math.max(10_000, Math.round((m0.oferta.valor * 0.1) / 10_000) * 10_000);
  const novo = Math.max(piso, Math.round((m0.oferta.valor * (1.1 + rng.next() * 0.1)) / 10_000) * 10_000);
  enviarMensagem(estado, m0.tecnico, {
    assunto: `Nova proposta por ${j0.nome}`,
    texto: `${c.feminino ? 'A' : 'O'} ${c.nome} melhorou a oferta${emprestimo ? ' de empréstimo' : ''}: ${dinheiroCurto(novo)} (antes ${dinheiroCurto(m0.oferta.valor)}). É a proposta final.`,
    oferta: { ...m0.oferta, valor: novo, validaAte: estado.rodadaAtual + 1, contra: true },
  });
  return { estado, ok: true, texto: `${c.nome} melhorou a proposta para ${dinheiroCurto(novo)}! Veja a nova mensagem.` };
}

// ------------------------------------------------------------------ a cada rodada e no fim da temporada

/** Ofertas da IA pelos jogadores dos humanos, avisos de contrato e contratações de jogadores livres. */
export function mercadoDaRodada(estado: EstadoJogo, rng: Rng) {
  const ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
  // O que acontece depois desta data já vale para a próxima: se a janela fecha, não há mais propostas.
  const aberta = janelaNaProxima(estado);
  expirarOfertas(estado);
  avisarJanela(estado);
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    const meus = elenco(estado, t.clubeId);
    if (aberta) {
      const ordenados = [...meus].sort((a, b) => b.forca - a.forca);
      const titulares = new Set(ordenados.slice(0, 14).map((j) => j.id));
      for (const j of meus) {
        if (j.emprestimo || chegouHaPouco(estado, j)) continue;
        // Compra: quem está à venda recebe propostas com frequência; estrelas e bons titulares, de vez em quando.
        const chanceCompra = j.aVenda ? 0.4 : j.forca >= 80 ? 0.08 : j.forca >= 74 ? 0.035 : 0.006;
        // Empréstimo: quem está disponível; reservas jovens às vezes despertam interesse.
        const chanceEmprestimo = j.aEmprestimo ? 0.35 : !titulares.has(j.id) && idade(estado, j) <= 23 ? 0.03 : 0;
        if (rng.chance(chanceCompra)) {
          const compradores = Object.values(estado.clubes).filter(
            (c) => !ehUsuario(estado, c.id) && c.caixa > j.valor * 0.9 && c.reputacao + 10 >= j.forca - 30,
          );
          if (!compradores.length) continue;
          const c = rng.pick(compradores);
          const valor = Math.round((j.valor * (j.aVenda ? 0.75 + rng.next() * 0.4 : 1.1 + rng.next() * 0.5)) / 50_000) * 50_000;
          enviarMensagem(estado, i, {
            assunto: `Proposta por ${j.nome}`,
            texto: `${c.feminino ? 'A' : 'O'} ${c.nome} oferece ${dinheiroCurto(valor)} para comprar ${j.nome} (valor de mercado ${dinheiroCurto(j.valor)}, contrato até ${j.contratoAte}). A proposta vale até a próxima rodada.`,
            oferta: { jogadorId: j.id, clubeId: c.id, valor, validaAte: estado.rodadaAtual + 1, tipo: 'compra' },
          });
        } else if (rng.chance(chanceEmprestimo)) {
          // Clubes onde ele seria titular: reputação menor, mas que paguem o salário.
          const interessados = Object.values(estado.clubes).filter(
            (c) =>
              !ehUsuario(estado, c.id) &&
              c.id !== t.clubeId &&
              forcaMediaPorReputacao(c.reputacao) <= j.forca + 4 &&
              c.caixa > j.salario * 12 &&
              elenco(estado, c.id).length < MAX_ELENCO - 2,
          );
          if (!interessados.length) continue;
          const c = rng.pickPeso(interessados, (x) => x.reputacao);
          const taxa = Math.round((j.salario * (1 + rng.next() * 3)) / 10_000) * 10_000;
          enviarMensagem(estado, i, {
            assunto: `Pedido de empréstimo: ${j.nome}`,
            texto: `${c.feminino ? 'A' : 'O'} ${c.nome} quer ${j.nome} emprestado até o fim da temporada. Paga ${dinheiroCurto(taxa)} de taxa e assume o salário (${dinheiroCurto(j.salario)}/mês). Ele volta no fim do ano. A proposta vale até a próxima rodada.`,
            oferta: { jogadorId: j.id, clubeId: c.id, valor: taxa, validaAte: estado.rodadaAtual + 1, tipo: 'emprestimo' },
          });
        }
      }
    }
    // Contratos acabando: aviso a 5 rodadas do fim.
    if (estado.rodadaAtual === ultima - 5) {
      const vencendo = meus.filter((j) => j.contratoAte <= estado.ano);
      if (vencendo.length) {
        enviarMensagem(estado, i, {
          assunto: 'Contratos terminando',
          texto: `Terminam no fim da temporada os contratos de: ${vencendo.map((j) => j.nome).join(', ')}. Renove na ficha do jogador ou eles saem de graça.`,
        });
      }
    }
  });

  // Clubes da IA com elenco curto contratam jogadores livres.
  const livres = Object.values(estado.jogadores).filter((j) => j.clubeId === LIVRE);
  if (livres.length && rng.chance(0.5)) {
    const curtos = Object.values(estado.clubes).filter((c) => !ehUsuario(estado, c.id) && elenco(estado, c.id).length < 24);
    if (curtos.length) {
      const c = rng.pick(curtos);
      const j = livres.sort((a, b) => b.forca - a.forca).find((x) => x.forca <= forcaMediaPorReputacao(c.reputacao) + 8);
      if (j) transferir(estado, j, c.id, 0, salarioPedido(estado, j, c.id), rng.int(1, 3));
    }
  }
}

/** Fim de temporada: contratos vencidos (humanos perdem o jogador; a IA renova a maioria). */
export function encerrarContratos(estado: EstadoJogo, rng: Rng) {
  for (const j of Object.values(estado.jogadores)) {
    if (j.clubeId === LIVRE || j.contratoAte > estado.ano) continue;
    const t = estado.tecnicos.findIndex((x) => !x.demissao && x.clubeId === j.clubeId);
    if (t >= 0) {
      enviarMensagem(estado, t, {
        assunto: `${j.nome} deixou o clube`,
        texto: `O contrato de ${j.nome} terminou e ele saiu sem custo.`,
      });
      const esc = estado.escalacoes[j.clubeId];
      if (esc) {
        esc.titulares = esc.titulares.map((id) => (id === j.id ? '' : id));
        if (esc.reservas) esc.reservas = esc.reservas.filter((id) => id !== j.id);
      }
      j.clubeId = LIVRE;
    } else if (idade(estado, j) <= 33 && rng.chance(0.85)) {
      j.contratoAte = estado.ano + rng.int(1, 3);
    } else {
      const esc = estado.escalacoes[j.clubeId];
      if (esc) {
        esc.titulares = esc.titulares.map((id) => (id === j.id ? '' : id));
        if (esc.reservas) esc.reservas = esc.reservas.filter((id) => id !== j.id);
      }
      j.clubeId = LIVRE;
    }
  }
}

/** A janela estará aberta na próxima data (depois da rodada que acabou de ser jogada)? */
export function janelaNaProxima(estado: EstadoJogo): boolean {
  const ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
  return estado.rodadaAtual + 1 > ultima || janelaAberta(rodadaEquivalente(estado, estado.rodadaAtual + 1));
}

/**
 * Propostas da IA que ninguém respondeu a tempo perdem a validade. Se era a
 * proposta final (depois de um pedido de aumento), o clube avisa que desistiu.
 */
function expirarOfertas(estado: EstadoJogo) {
  for (const m of estado.mensagens) {
    const o = m.oferta;
    if (!o || m.respondida || o.deTecnico !== undefined) continue;
    if (m.ano === estado.ano && o.validaAte >= estado.rodadaAtual + 1) continue;
    m.respondida = 'expirada';
    const c = estado.clubes[o.clubeId];
    const j = estado.jogadores[o.jogadorId];
    if (!o.contra || !c || !j || m.ano !== estado.ano) continue;
    enviarMensagem(estado, m.tecnico, {
      assunto: `${c.nome} desiste de ${j.nome}`,
      texto: `Sem resposta à proposta final, ${c.feminino ? 'a' : 'o'} ${c.nome} encerrou a negociação ${o.tipo === 'emprestimo' ? 'do empréstimo' : 'pela compra'} de ${j.nome}.`,
    });
    noticiaDeRecusa(estado, c.id, j, o.valor, o.tipo === 'emprestimo', true);
  }
}

/** Primeira data, a partir de `desde`, em que a janela deixa de estar `aberta` (null se não muda mais na temporada). */
function dataDaMudanca(estado: EstadoJogo, desde: number, aberta: boolean): number | null {
  const ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
  for (let d = Math.max(1, desde); d <= ultima; d++) if (janelaAberta(rodadaEquivalente(estado, d)) !== aberta) return d;
  return null;
}

/** Texto do aviso: até quando a janela fica aberta, ou quando ela reabre. */
function textoDaJanela(estado: EstadoJogo, aberta: boolean, desde: number): string {
  if (aberta) {
    const fecha = dataDaMudanca(estado, desde, true);
    if (!fecha)
      return 'A janela de transferências está aberta até o fim da temporada. Dá para comprar, vender e emprestar jogadores.';
    const reabre = dataDaMudanca(estado, fecha, false);
    return `A janela de transferências está aberta até ${textoDaData(estado, fecha - 1)}. Dá para comprar, vender e emprestar jogadores. Depois ela fecha e só reabre ${reabre ? `em ${textoDaData(estado, reabre)}` : 'na próxima temporada'}.`;
  }
  const reabre = dataDaMudanca(estado, desde, false);
  return `A janela de transferências fechou${reabre ? ` e só reabre em ${textoDaData(estado, reabre)}` : ' e só reabre na próxima temporada'}. Até lá, só dá para contratar jogadores sem clube. Propostas pendentes perderam a validade.`;
}

/** Aviso do começo da temporada (e do jogo novo): a janela está aberta e até quando. */
export function avisoInicialDaJanela(estado: EstadoJogo, tecnicos?: number[]) {
  const aberta = janelaAberta(rodadaEquivalente(estado, estado.rodadaAtual));
  const texto = textoDaJanela(estado, aberta, estado.rodadaAtual);
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao || (tecnicos && !tecnicos.includes(i))) return;
    enviarMensagem(estado, i, {
      assunto: aberta ? 'Janela de transferências aberta' : 'Janela de transferências fechada',
      texto,
    });
  });
}

/**
 * Quando a janela abre ou fecha, todos os técnicos recebem um aviso e as
 * propostas pendentes (da IA) perdem a validade.
 */
export function avisarJanela(estado: EstadoJogo) {
  const ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
  if (estado.rodadaAtual >= ultima) return;
  const agora = janelaAberta(rodadaEquivalente(estado, estado.rodadaAtual));
  const depois = janelaNaProxima(estado);
  if (agora === depois) return;
  if (!depois) {
    for (const m of estado.mensagens) {
      if (m.oferta && !m.respondida && m.oferta.validaAte >= estado.rodadaAtual) {
        m.oferta.validaAte = estado.rodadaAtual;
        if (m.oferta.deTecnico === undefined) m.respondida = 'expirada';
      }
    }
  }
  const texto = textoDaJanela(estado, depois, estado.rodadaAtual + 1);
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    enviarMensagem(estado, i, {
      assunto: depois ? 'Janela de transferências aberta' : 'Janela de transferências fechada',
      texto,
    });
  });
  publicar(estado, {
    tipo: 'janela',
    clubeIds: [],
    titulo: depois ? 'Abre a janela de transferências' : 'Fecha a janela de transferências',
    texto,
  });
}

/** A imprensa noticia uma negociação que não deu certo. */
export function noticiaDeRecusa(
  estado: EstadoJogo,
  interessadoId: string,
  j: Jogador,
  valor: number,
  emprestimo = false,
  desistiu = false,
) {
  const interessado = estado.clubes[interessadoId];
  const dono = estado.clubes[j.clubeId];
  if (!interessado || !dono) return;
  // Sorteio determinístico (sem gastar o Rng do jogo): varia o texto de uma notícia para outra.
  let h = estado.seqNoticia * 2654435761;
  for (const ch of j.id + interessadoId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const escolher = <T>(lista: readonly T[], k: number) => lista[((h >>> 0) + k * 7919) % lista.length]!;

  const A = interessado.nome;
  const B = dono.nome;
  const doB = `${dono.feminino ? 'da' : 'do'} ${B}`;
  const oB = `${dono.feminino ? 'a' : 'o'} ${B}`;
  const OA = `${interessado.feminino ? 'A' : 'O'} ${A}`;
  const doA = `${interessado.feminino ? 'da' : 'do'} ${A}`;
  const aoA = `${interessado.feminino ? 'à' : 'ao'} ${A}`;
  const noB = `${dono.feminino ? 'na' : 'no'} ${B}`;
  const pos = NOME_POSICAO[j.posicao];
  const anos = idade(estado, j);
  const quanto = emprestimo ? `${dinheiroCurto(valor)} de taxa pelo empréstimo` : dinheiroCurto(valor);
  const gols = j.estatisticas?.temporada.gols ?? 0;
  const jogos = j.estatisticas?.temporada.jogos ?? 0;
  const fase =
    gols >= 5
      ? `${j.nome} tem ${gols} gols na temporada`
      : jogos >= 8
        ? `${j.nome} soma ${jogos} jogos no ano`
        : anos <= 21
          ? `aos ${anos} anos, ${j.nome} é tratado como joia da base`
          : `${j.nome}, de ${anos} anos, é peça importante no elenco`;
  const abaixo = valor < j.valor;
  const motivo = abaixo
    ? escolher(
        [
          `A diretoria ${doB} considerou a proposta baixa: o jogador está avaliado em ${dinheiroCurto(j.valor)}.`,
          `Internamente, ${oB} avisou que só senta para conversar perto dos ${dinheiroCurto(j.valor)} do valor de mercado.`,
          `Para ${oB}, a oferta ficou longe do que o jogador vale (${dinheiroCurto(j.valor)}).`,
        ],
        1,
      )
    : escolher(
        [
          `Mesmo com um valor considerado justo, ${oB} não quer perder o atleta no meio da temporada.`,
          `${dono.feminino ? 'A' : 'O'} ${B} entende que não tem reposição à altura no elenco e fechou as portas.`,
          `O técnico ${dono.tecnico} pediu a permanência e a diretoria atendeu.`,
        ],
        1,
      );

  const titulo = desistiu
    ? escolher(
        [`${A} desiste de ${j.nome}`, `${A} sai da disputa por ${j.nome}`, `Sem acordo, ${A} abandona negociação por ${j.nome}`],
        2,
      )
    : escolher(
        emprestimo
          ? [
              `${A} tenta o empréstimo de ${j.nome}, mas ${B} não libera`,
              `${B} segura ${j.nome} e recusa empréstimo ${aoA}`,
              `Pedido de empréstimo ${doA} por ${j.nome} esbarra ${noB}`,
            ]
          : [
              `${A} tenta contratar ${j.nome}, mas não fecha acordo com ${oB}`,
              `${B} recusa proposta ${doA} por ${j.nome}`,
              `${j.nome} fica: ${B} diz não ${aoA}`,
              `Negociação entre ${A} e ${B} por ${j.nome} esfria`,
            ],
        2,
      );
  const texto = desistiu
    ? escolher(
        [
          `${OA} chegou a melhorar a oferta, mas achou alto demais o pedido ${doB} e encerrou as conversas pelo ${pos}. ${fase}.`,
          `Depois de uma contraproposta ${doB}, a diretoria ${doA} decidiu não subir mais e desistiu de ${j.nome}. ${fase}.`,
          `As partes não chegaram a um meio-termo. ${OA} vai buscar outras opções para a posição de ${pos.toLowerCase()}.`,
        ],
        3,
      )
    : `${escolher(
        [
          `${OA} ofereceu ${quanto} pelo ${pos} ${j.nome}, mas não conseguiu fechar acordo com ${oB}.`,
          `A diretoria ${doA} procurou ${oB} com uma proposta de ${quanto} por ${j.nome}. A resposta foi negativa.`,
          `${OA} tentou ${emprestimo ? 'tirar' : 'contratar'} ${j.nome} ${doB}${emprestimo ? ' por empréstimo' : ''}, oferecendo ${quanto}, e ouviu um não.`,
          `Foi rápida a conversa entre ${A} e ${B}: a oferta de ${quanto} por ${j.nome} nem chegou a ser discutida.`,
        ],
        4,
      )} ${fase}. ${motivo}`;
  publicar(estado, {
    campeonatoId: estado.campeonatos.find((c) => c.clubeIds.includes(interessadoId))?.id,
    tipo: 'negociacao',
    clubeIds: [interessadoId, j.clubeId],
    titulo,
    texto,
  });
}

export interface SituacaoJanela {
  aberta: boolean;
  /** Data em que muda (fecha, se aberta; reabre, se fechada); null = só na próxima temporada. */
  muda: number | null;
  /** Quantas datas do calendário faltam para mudar. */
  faltam: number | null;
  /** Texto curto da data ("12/jul", etc). */
  quando: string | null;
}

/** Situação da janela de transferências agora, para o indicador do topo. */
export function situacaoJanela(estado: EstadoJogo): SituacaoJanela {
  const aberta = janelaAberta(rodadaEquivalente(estado, estado.rodadaAtual));
  const muda = dataDaMudanca(estado, estado.rodadaAtual, aberta);
  return {
    aberta,
    muda,
    faltam: muda === null ? null : muda - estado.rodadaAtual,
    quando: muda === null ? null : textoDaData(estado, aberta ? muda - 1 : muda),
  };
}
