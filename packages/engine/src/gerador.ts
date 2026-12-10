import type { Rng } from './rng';
import { sortearCaracteristicas } from './caracteristicas';
import { estatisticasZeradas, type Jogador, type PeDominante, type Posicao } from './tipos';

const PRENOMES = [
  'Gabriel',
  'Lucas',
  'Matheus',
  'Pedro',
  'Rafael',
  'Gustavo',
  'Felipe',
  'Bruno',
  'Thiago',
  'Vitor',
  'João',
  'Arthur',
  'Caio',
  'Diego',
  'Eduardo',
  'Fábio',
  'Henrique',
  'Igor',
  'Júlio',
  'Kauã',
  'Leandro',
  'Marcelo',
  'Nathan',
  'Otávio',
  'Paulo',
  'Renan',
  'Samuel',
  'Tiago',
  'Wesley',
  'Yuri',
  'Alisson',
  'Danilo',
  'Everton',
  'Fernando',
  'Guilherme',
  'Hugo',
  'Ivan',
  'Jefferson',
  'Luan',
  'Murilo',
  'Neto',
  'Rodrigo',
  'Vinícius',
  'William',
  'André',
  'Breno',
  'Cauã',
  'Davi',
  'Enzo',
  'Lorenzo',
];
const SOBRENOMES = [
  'Silva',
  'Santos',
  'Oliveira',
  'Souza',
  'Lima',
  'Pereira',
  'Costa',
  'Ferreira',
  'Rodrigues',
  'Almeida',
  'Nascimento',
  'Carvalho',
  'Gomes',
  'Martins',
  'Araújo',
  'Ribeiro',
  'Barbosa',
  'Rocha',
  'Dias',
  'Moreira',
  'Cardoso',
  'Teixeira',
  'Correia',
  'Mendes',
  'Nunes',
  'Freitas',
  'Vieira',
  'Monteiro',
  'Batista',
  'Pinto',
  'Moura',
  'Campos',
  'Ramos',
  'Lopes',
  'Fonseca',
  'Cavalcanti',
  'Farias',
  'Andrade',
  'Machado',
  'Xavier',
];
const ESTRANGEIROS: { pais: string; nomes: string[]; sobrenomes: string[] }[] = [
  {
    pais: 'Argentina',
    nomes: ['Facundo', 'Nicolás', 'Agustín', 'Lautaro', 'Franco'],
    sobrenomes: ['González', 'Fernández', 'López', 'Romero', 'Acosta'],
  },
  {
    pais: 'Uruguai',
    nomes: ['Matías', 'Federico', 'Rodrigo', 'Diego', 'Martín'],
    sobrenomes: ['Suárez', 'Pereyra', 'Cáceres', 'Olivera', 'Núñez'],
  },
  {
    pais: 'Colômbia',
    nomes: ['Juan', 'Andrés', 'Jhon', 'Camilo', 'Santiago'],
    sobrenomes: ['Cuesta', 'Arias', 'Borja', 'Mosquera', 'Quintero'],
  },
  {
    pais: 'Paraguai',
    nomes: ['Óscar', 'Gustavo', 'Ramón', 'Alejandro', 'Ángel'],
    sobrenomes: ['Gómez', 'Benítez', 'Romero', 'Alonso', 'Cardozo'],
  },
];

export const SECUNDARIAS: Record<Posicao, Posicao[]> = {
  GOL: [],
  LD: ['PD', 'ZAG'],
  LE: ['PE', 'ZAG'],
  ZAG: ['VOL'],
  VOL: ['MC', 'ZAG'],
  MC: ['VOL', 'MEI'],
  MEI: ['MC', 'PE', 'PD'],
  PE: ['PD', 'MEI'],
  PD: ['PE', 'MEI'],
  ATA: ['PE', 'PD'],
};

/** Nome de pessoa (usado para técnicos). */
export function gerarNomePessoa(rng: Rng): string {
  return `${rng.pick(PRENOMES)} ${rng.pick(SOBRENOMES)}`;
}

export const limitar = (v: number, min = 1, max = 99) => Math.max(min, Math.min(max, Math.round(v)));

/** Valor de mercado (R$) a partir de força e idade. */
export function valorDeMercado(forca: number, idade: number): number {
  let valor = 20_000 * Math.pow(1.16, forca - 40);
  if (idade <= 21) valor *= 1.6;
  else if (idade <= 24) valor *= 1.3;
  else if (idade >= 34) valor *= 0.3;
  else if (idade >= 31) valor *= 0.6;
  return arredondar(Math.max(valor, 10_000));
}

export function salarioPara(valor: number): number {
  return arredondar(Math.max(3_000, valor * 0.008));
}

function arredondar(v: number): number {
  const ordem = Math.pow(10, Math.max(3, Math.floor(Math.log10(v)) - 1));
  return Math.round(v / ordem) * ordem;
}

export interface ParamsJogador {
  id: string;
  clubeId: string;
  posicao: Posicao;
  idade: number;
  forca: number;
  ano: number;
  numero: number;
  /** Nomes já usados no elenco, para evitar homônimos no mesmo clube. */
  nomesUsados?: Set<string>;
}

export function gerarJogador(rng: Rng, p: ParamsJogador): Jogador {
  const estrangeiro = rng.chance(0.1) ? rng.pick(ESTRANGEIROS) : null;
  let nome = '';
  for (let tentativa = 0; tentativa < 20 && (!nome || p.nomesUsados?.has(nome)); tentativa++) {
    nome = estrangeiro
      ? `${rng.pick(estrangeiro.nomes)} ${rng.pick(estrangeiro.sobrenomes)}`
      : `${rng.pick(PRENOMES)} ${rng.pick(SOBRENOMES)}`;
  }
  p.nomesUsados?.add(nome);
  const forca = limitar(p.forca);
  // Jovens têm mais margem de evolução.
  const margem = p.idade <= 21 ? rng.int(5, 20) : p.idade <= 25 ? rng.int(1, 10) : rng.int(0, 3);
  const valor = valorDeMercado(forca, p.idade);
  const secundarias = SECUNDARIAS[p.posicao].filter(() => rng.chance(0.5));
  const pe: PeDominante =
    p.posicao === 'LE' || p.posicao === 'PD'
      ? rng.chance(0.75)
        ? 'E'
        : 'D'
      : rng.chance(0.08)
        ? 'A'
        : rng.chance(0.25)
          ? 'E'
          : 'D';

  return {
    id: p.id,
    nome,
    clubeId: p.clubeId,
    posicao: p.posicao,
    posicoesSecundarias: secundarias,
    nascimento: p.ano - p.idade,
    nacionalidade: estrangeiro?.pais ?? 'Brasil',
    pe,
    forca,
    potencial: limitar(forca + margem),
    numero: p.numero,
    valor,
    salario: salarioPara(valor),
    contratoAte: p.ano + rng.int(1, 4),
    energia: 100,
    lesao: 0,
    suspensao: 0,
    amarelos: 0,
    caracteristicas: sortearCaracteristicas(p.posicao, rng.int(1, 2 ** 30)),
    estatisticas: { temporada: estatisticasZeradas(), carreira: estatisticasZeradas() },
  };
}

/** Composição padrão de elenco (27 jogadores). */
export const COMPOSICAO_ELENCO: [Posicao, number][] = [
  ['GOL', 3],
  ['LD', 2],
  ['LE', 2],
  ['ZAG', 4],
  ['VOL', 3],
  ['MC', 3],
  ['MEI', 3],
  ['PE', 2],
  ['PD', 2],
  ['ATA', 3],
];

/** Força média de elenco esperada para uma reputação de clube. */
export function forcaMediaPorReputacao(reputacao: number): number {
  return 44 + reputacao * 0.4;
}

/** Gera um elenco completo; `proximoId` fornece ids únicos. */
export function gerarElenco(rng: Rng, clubeId: string, reputacao: number, ano: number, proximoId: () => string): Jogador[] {
  const media = forcaMediaPorReputacao(reputacao);
  const elenco: Jogador[] = [];
  const numerosUsados = new Set<number>();
  const nomesUsados = new Set<string>();
  for (const [posicao, qtd] of COMPOSICAO_ELENCO) {
    for (let k = 0; k < qtd; k++) {
      // O primeiro de cada posição tende a ser titular (mais forte).
      const titular = k === 0 || (posicao === 'ZAG' && k === 1);
      const idade = rng.int(17, 35);
      const forca = media + (titular ? 4 : -4) + rng.normal(0, 5) - (idade < 21 ? 6 : 0);
      let numero = rng.int(1, 40);
      while (numerosUsados.has(numero)) numero = rng.int(1, 99);
      numerosUsados.add(numero);
      elenco.push(gerarJogador(rng, { id: proximoId(), clubeId, posicao, idade, forca, ano, numero, nomesUsados }));
    }
  }
  return elenco;
}
