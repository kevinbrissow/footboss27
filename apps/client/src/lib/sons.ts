import cliqueUrl from '../assets/sons/clique.mp3';

/**
 * Efeitos sonoros. O clique vem do FootBoss original; apito e torcida são
 * sintetizados na hora (Web Audio), sem arquivos de áudio de terceiros.
 */

const CHAVE = 'footboss:som';
let ligado = ler(CHAVE) !== 'off';
const ouvintes = new Set<() => void>();

function ler(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

export function somLigado(): boolean {
  return ligado;
}

export function alternarSom() {
  ligado = !ligado;
  try {
    localStorage.setItem(CHAVE, ligado ? 'on' : 'off');
  } catch {
    /* sandbox sem localStorage */
  }
  ouvintes.forEach((f) => f());
}

export function aoMudarSom(f: () => void) {
  ouvintes.add(f);
  return () => void ouvintes.delete(f);
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!ligado) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

let cliqueEl: HTMLAudioElement | null = null;
export function clique() {
  if (!ligado) return;
  cliqueEl ??= new Audio(cliqueUrl);
  cliqueEl.volume = 0.6;
  cliqueEl.currentTime = 0;
  void cliqueEl.play().catch(() => {});
}

/** Um silvo de apito, com o "trinado" da bolinha. */
function silvo(c: AudioContext, inicio: number, duracao: number) {
  const osc = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGanho = c.createGain();
  const ganho = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = 2900;
  lfo.frequency.value = 38;
  lfoGanho.gain.value = 140;
  lfo.connect(lfoGanho).connect(osc.frequency);
  ganho.gain.setValueAtTime(0, inicio);
  ganho.gain.linearRampToValueAtTime(0.16, inicio + 0.02);
  ganho.gain.setValueAtTime(0.16, inicio + duracao - 0.04);
  ganho.gain.linearRampToValueAtTime(0, inicio + duracao);
  osc.connect(ganho).connect(c.destination);
  osc.start(inicio);
  lfo.start(inicio);
  osc.stop(inicio + duracao);
  lfo.stop(inicio + duracao);
}

/** Apito: 1 longo (início) ou 3 (fim de jogo). */
export function apito(vezes: 1 | 3 = 1, atraso = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + atraso;
  if (vezes === 1) silvo(c, t, 0.55);
  else {
    silvo(c, t, 0.22);
    silvo(c, t + 0.32, 0.22);
    silvo(c, t + 0.64, 0.75);
  }
}

let ruidoCache: AudioBuffer | null = null;
function ruido(c: AudioContext): AudioBuffer {
  if (ruidoCache) return ruidoCache;
  const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const d = b.getChannelData(0);
  // Ruído "rosa" aproximado: soa mais como multidão do que o branco.
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029;
    b1 = 0.985 * b1 + w * 0.032;
    b2 = 0.95 * b2 + w * 0.048;
    d[i] = (b0 + b1 + b2 + w * 0.02) * 2.2;
  }
  return (ruidoCache = b);
}

/** Torcida: explode no gol, aplaude na vitória e vaia (grave e ondulada) na derrota. */
export function torcida(tipo: 'gol' | 'vitoria' | 'derrota', atraso = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + atraso;
  const fonte = c.createBufferSource();
  fonte.buffer = ruido(c);
  const filtro = c.createBiquadFilter();
  const ganho = c.createGain();
  const duracao = tipo === 'gol' ? 2.6 : 2;
  if (tipo === 'derrota') {
    filtro.type = 'lowpass';
    filtro.frequency.value = 520;
    // "Uuuuh": oscila o volume devagar.
    const lfo = c.createOscillator();
    const lfoGanho = c.createGain();
    lfo.frequency.value = 3;
    lfoGanho.gain.value = 0.08;
    lfo.connect(lfoGanho).connect(ganho.gain);
    lfo.start(t);
    lfo.stop(t + duracao);
  } else {
    filtro.type = 'bandpass';
    filtro.frequency.setValueAtTime(900, t);
    filtro.frequency.linearRampToValueAtTime(tipo === 'gol' ? 1700 : 1200, t + 0.4);
    filtro.Q.value = 0.6;
  }
  const pico = tipo === 'gol' ? 0.55 : 0.32;
  ganho.gain.setValueAtTime(0, t);
  ganho.gain.linearRampToValueAtTime(pico, t + (tipo === 'gol' ? 0.15 : 0.4));
  ganho.gain.setValueAtTime(pico, t + duracao * 0.45);
  ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);
  fonte.connect(filtro).connect(ganho).connect(c.destination);
  fonte.start(t);
  fonte.stop(t + duracao);
}

/** Trilha da rodada do usuário: apito, torcida a cada gol, apito final e reação ao resultado. */
export function sonsDaPartida(golsPro: number, golsContra: number) {
  apito(1);
  let t = 0.8;
  for (let i = 0; i < Math.min(golsPro, 3); i++, t += 1.1) torcida('gol', t);
  apito(3, t + 0.2);
  if (golsPro > golsContra) torcida('vitoria', t + 1.3);
  else if (golsPro < golsContra) torcida('derrota', t + 1.3);
}
