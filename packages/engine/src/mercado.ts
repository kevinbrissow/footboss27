import { movimentar } from './financas';
import { ehUsuario } from './confianca';
import { forcaMediaPorReputacao, salarioPara } from './gerador';
import { rodadaEquivalente } from './copa';
import { dinheiroCurto, janelaAberta, NOME_POSICAO, publicar } from './noticias';
import type { Rng } from './rng';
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
  m: Pick<Mensagem, 'assunto' | 'texto'> & Partial<Pick<Mensagem, 'oferta'>>,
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

/** Quanto o clube pede pelo jogador: titular e craque custam mais caro. */
export function precoPedido(estado: EstadoJogo, j: Jogador): number {
  if (j.clubeId === LIVRE) return 0;
  const doClube = elenco(estado, j.clubeId)
    .filter((o) => o.posicao === j.posicao)
    .sort((a, b) => b.forca - a.forca);
  const titular = doClube[0]?.id === j.id;
  const anosContrato = Math.max(0, j.contratoAte - estado.ano);
  let fator = titular ? 1.45 : 1.15;
  if (anosContrato === 0) fator *= 0.6;
  if (j.aVenda) fator *= 0.9;
  return Math.round((j.valor * fator) / 50_000) * 50_000 || j.valor;
}

/** Salário que o jogador quer para assinar (ou renovar) com um clube. */
export function salarioPedido(estado: EstadoJogo, j: Jogador, clubeId: string): number {
  const rep = estado.clubes[clubeId]?.reputacao ?? 50;
  const base = Math.max(j.salario, salarioPara(j.valor));
  // Clube pequeno precisa pagar mais para convencer um jogador bom.
  const acima = Math.max(0, j.forca - forcaMediaPorReputacao(rep) - 4);
  const fator = (j.clubeId === clubeId ? 1.08 : 1.15) * (1 + acima * 0.04);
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
  j.aVenda = false;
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
  if (ehUsuario(anterior, j0.clubeId)) return { estado: anterior, ok: false, texto: 'Esse jogador é de outro técnico humano.' };
  const livre = j0.clubeId === LIVRE;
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

  const pedido = precoPedido(anterior, j0);
  if (!livre && valor < pedido * 0.95) {
    return {
      estado: anterior,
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

export function colocarAVenda(anterior: EstadoJogo, tecnico: number, jogadorId: string, aVenda: boolean): EstadoJogo {
  const t = anterior.tecnicos[tecnico];
  if (!t || anterior.jogadores[jogadorId]?.clubeId !== t.clubeId) return anterior;
  const estado = structuredClone(anterior);
  estado.jogadores[jogadorId]!.aVenda = aVenda;
  return estado;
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
  const estado = structuredClone(anterior);
  const m = estado.mensagens.find((x) => x.id === mensagemId)!;
  m.respondida = aceitar ? 'aceita' : 'recusada';
  m.lida = true;
  if (!aceitar) return { estado, ok: true, texto: 'Oferta recusada.' };
  const j = estado.jogadores[j0.id]!;
  transferir(estado, j, m0.oferta.clubeId, m0.oferta.valor, Math.max(j.salario, salarioPara(j.valor)), 3);
  return { estado, ok: true, texto: `${j.nome} foi vendido por ${dinheiroCurto(m0.oferta.valor)}.` };
}

// ------------------------------------------------------------------ a cada rodada e no fim da temporada

/** Ofertas da IA pelos jogadores dos humanos, avisos de contrato e contratações de jogadores livres. */
export function mercadoDaRodada(estado: EstadoJogo, rng: Rng) {
  const ultima = estado.partidas.reduce((m, p) => Math.max(m, p.rodada), 0);
  const aberta = podeTransferir(estado);
  estado.tecnicos.forEach((t, i) => {
    if (t.demissao) return;
    const meus = elenco(estado, t.clubeId);
    if (aberta) {
      for (const j of meus) {
        // Quem está à venda recebe propostas com frequência; craques, de vez em quando.
        const chance = j.aVenda ? 0.4 : j.forca >= 78 ? 0.03 : 0;
        if (!rng.chance(chance)) continue;
        const compradores = Object.values(estado.clubes).filter(
          (c) => !ehUsuario(estado, c.id) && c.caixa > j.valor * 0.9 && c.reputacao + 10 >= j.forca - 30,
        );
        if (!compradores.length) continue;
        const c = rng.pick(compradores);
        const valor = Math.round((j.valor * (j.aVenda ? 0.75 + rng.next() * 0.4 : 1.1 + rng.next() * 0.5)) / 50_000) * 50_000;
        enviarMensagem(estado, i, {
          assunto: `Proposta por ${j.nome}`,
          texto: `${c.feminino ? 'A' : 'O'} ${c.nome} oferece ${dinheiroCurto(valor)} por ${j.nome} (valor de mercado ${dinheiroCurto(j.valor)}). A proposta vale até a próxima rodada.`,
          oferta: { jogadorId: j.id, clubeId: c.id, valor, validaAte: estado.rodadaAtual + 1 },
        });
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
