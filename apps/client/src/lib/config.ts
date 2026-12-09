/** Configurações do jogo, guardadas no navegador. */

export type Velocidade = 'muito-lenta' | 'lenta' | 'normal' | 'rapida' | 'muito-rapida';

export const VELOCIDADES: Record<Velocidade, { nome: string; msPorMinuto: number; descricao: string }> = {
  'muito-lenta': { nome: 'Muito lenta', msPorMinuto: 1000, descricao: 'cerca de 1 min e 35 s por partida' },
  lenta: { nome: 'Lenta', msPorMinuto: 600, descricao: 'cerca de 1 minuto por partida' },
  normal: { nome: 'Normal', msPorMinuto: 350, descricao: 'cerca de 35 segundos por partida' },
  rapida: { nome: 'Rápida', msPorMinuto: 150, descricao: 'cerca de 15 segundos por partida' },
  'muito-rapida': { nome: 'Muito rápida', msPorMinuto: 50, descricao: 'cerca de 5 segundos por partida' },
};

export interface Config {
  velocidade: Velocidade;
  /** Som de clique nos botões. */
  somBotoes: boolean;
  /** Apito e grito de gol nas partidas. */
  somPartida: boolean;
}

const CHAVE = 'footboss:config';
const PADRAO: Config = { velocidade: 'normal', somBotoes: true, somPartida: true };

function ler(): Config {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Config>;
    return {
      velocidade: salvo.velocidade && salvo.velocidade in VELOCIDADES ? salvo.velocidade : PADRAO.velocidade,
      somBotoes: salvo.somBotoes ?? PADRAO.somBotoes,
      somPartida: salvo.somPartida ?? PADRAO.somPartida,
    };
  } catch {
    return PADRAO;
  }
}

let atual = ler();
const ouvintes = new Set<() => void>();

export const config = {
  get: () => atual,
  ouvir(f: () => void) {
    ouvintes.add(f);
    return () => void ouvintes.delete(f);
  },
  mudar(parcial: Partial<Config>) {
    atual = { ...atual, ...parcial };
    try {
      localStorage.setItem(CHAVE, JSON.stringify(atual));
    } catch {
      /* sandbox sem localStorage: vale só nesta sessão */
    }
    ouvintes.forEach((f) => f());
  },
};
