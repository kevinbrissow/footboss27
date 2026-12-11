import {
  aceitarProposta,
  ampliarEstadio,
  assinarPatrocinio,
  colocarAVenda,
  colocarParaEmprestimo,
  contraproposta,
  definirPrecoIngresso,
  dispensar,
  dispensarJunior,
  editarClube,
  editarJogador,
  gerarElencoAleatorio,
  lancarUniformes,
  marcarCelebrados,
  marcarLida,
  novoJogadorAleatorio,
  pedirEmprestimo,
  promoverJunior,
  proporContratacao,
  proporJunior,
  removerJogador,
  renovarContrato,
  responderMulta,
  responderEvento,
  responderOferta,
  responderConvite,
  Rng,
  type EdicaoClube,
  type EdicaoJogador,
  type EstadoJogo,
  type Posicao,
  type Uniforme,
} from '@footboss/engine';

type Saida = EstadoJogo | { estado: EstadoJogo; ok: boolean; texto: string };

/**
 * Tudo o que um técnico pode fazer fora da partida, com nome e argumentos simples.
 * Assim a mesma ação roda no jogo local e viaja pela rede no online: cada navegador
 * aplica os mesmos comandos, na mesma ordem, e chega ao mesmo estado.
 * `v` é o índice do técnico que fez a ação.
 */
export const COMANDOS = {
  renovarContrato: (e: EstadoJogo, v: number, id: string, anos: number, salario: number) =>
    renovarContrato(e, v, id, anos, salario),
  colocarAVenda: (e: EstadoJogo, v: number, id: string, sim: boolean) => colocarAVenda(e, v, id, sim),
  colocarParaEmprestimo: (e: EstadoJogo, v: number, id: string, sim: boolean) => colocarParaEmprestimo(e, v, id, sim),
  dispensar: (e: EstadoJogo, v: number, id: string) => dispensar(e, v, id),
  proporContratacao: (e: EstadoJogo, v: number, id: string, valor: number, salario: number, anos: number) =>
    proporContratacao(e, v, id, valor, salario, anos),
  pedirEmprestimo: (e: EstadoJogo, v: number, id: string) => pedirEmprestimo(e, v, id),
  proporJunior: (e: EstadoJogo, v: number, id: string, valor: number) => proporJunior(e, v, id, valor),
  assinarPatrocinio: (e: EstadoJogo, v: number, id: number) => assinarPatrocinio(e, v, id),
  marcarLidas: (e: EstadoJogo, _v: number, ids: number[]) => ids.reduce((acc, id) => marcarLida(acc, id), e),
  responderOferta: (e: EstadoJogo, _v: number, id: number, aceitar: boolean) => responderOferta(e, id, aceitar),
  contraproposta: (e: EstadoJogo, _v: number, id: number) => contraproposta(e, id),
  responderMulta: (e: EstadoJogo, _v: number, id: number, multar: boolean) => responderMulta(e, id, multar),
  responderEvento: (e: EstadoJogo, _v: number, id: number, opcao: string) => responderEvento(e, id, opcao),
  responderConvite: (e: EstadoJogo, _v: number, id: number, aceitar: boolean) => responderConvite(e, id, aceitar),
  definirPrecoIngresso: (e: EstadoJogo, v: number, preco: number) => definirPrecoIngresso(e, v, preco),
  ampliarEstadio: (e: EstadoJogo, v: number, lugares: number) => ampliarEstadio(e, v, lugares),
  lancarUniformes: (e: EstadoJogo, v: number, u: [Uniforme, Uniforme, Uniforme]) => lancarUniformes(e, v, u),
  promoverJunior: (e: EstadoJogo, v: number, id: string) => promoverJunior(e, v, id),
  dispensarJunior: (e: EstadoJogo, v: number, id: string) => dispensarJunior(e, v, id),
  aceitarProposta: (e: EstadoJogo, v: number, clubeId: string) => aceitarProposta(e, v, clubeId),
  marcarCelebrados: (e: EstadoJogo, _v: number, chaves: string[]) => marcarCelebrados(e, chaves),
  // Editor (só no jogo local).
  editarClube: (e: EstadoJogo, _v: number, clubeId: string, edicao: EdicaoClube) => editarClube(e, clubeId, edicao),
  editarJogador: (e: EstadoJogo, _v: number, id: string, edicao: EdicaoJogador) => editarJogador(e, id, edicao),
  novoJogadorAleatorio: (e: EstadoJogo, _v: number, clubeId: string, semente: number, posicao?: Posicao) =>
    novoJogadorAleatorio(e, clubeId, new Rng(semente), posicao),
  gerarElencoAleatorio: (e: EstadoJogo, _v: number, clubeId: string, semente: number) =>
    gerarElencoAleatorio(e, clubeId, new Rng(semente)),
  removerJogador: (e: EstadoJogo, _v: number, id: string) => removerJogador(e, id),
} satisfies Record<string, (e: EstadoJogo, v: number, ...args: never[]) => Saida>;

export type NomeComando = keyof typeof COMANDOS;
export type ArgsDe<K extends NomeComando> = (typeof COMANDOS)[K] extends (e: EstadoJogo, v: number, ...args: infer A) => Saida
  ? A
  : never;

export interface Resposta {
  ok: boolean;
  texto: string;
}

/** Aplica um comando e devolve o novo estado com o texto do resultado. */
export function aplicarComando(
  estado: EstadoJogo,
  tecnico: number,
  tipo: string,
  args: unknown[],
): { estado: EstadoJogo } & Resposta {
  const f = (COMANDOS as Record<string, (e: EstadoJogo, v: number, ...a: unknown[]) => Saida>)[tipo];
  if (!f) return { estado, ok: false, texto: `Ação desconhecida: ${tipo}` };
  try {
    const r = f(estado, tecnico, ...args);
    return 'estado' in r && 'ok' in r ? r : { estado: r, ok: true, texto: '' };
  } catch (e) {
    return { estado, ok: false, texto: (e as Error).message };
  }
}
