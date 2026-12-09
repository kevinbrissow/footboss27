import cliqueUrl from '../assets/sons/clique.mp3';
import { config } from './config';

/**
 * Sons do jogo: o clique dos botões (do FootBoss original) e, nas partidas,
 * apito e grito de gol, sintetizados na hora com Web Audio.
 */

let cliqueEl: HTMLAudioElement | null = null;
export function clique() {
  if (!config.get().somBotoes) return;
  cliqueEl ??= new Audio(cliqueUrl);
  cliqueEl.volume = 0.6;
  cliqueEl.currentTime = 0;
  void cliqueEl.play().catch(() => {});
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!config.get().somPartida) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Um silvo de apito, com o trinado da bolinha. */
function silvo(c: AudioContext, inicio: number, duracao: number) {
  const osc = c.createOscillator();
  const harm = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGanho = c.createGain();
  const ganho = c.createGain();
  const ganhoHarm = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = 2950;
  harm.type = 'sine';
  harm.frequency.value = 5900;
  ganhoHarm.gain.value = 0.25;
  lfo.frequency.value = 32;
  lfoGanho.gain.value = 170;
  lfo.connect(lfoGanho);
  lfoGanho.connect(osc.frequency);
  lfoGanho.connect(harm.frequency);
  ganho.gain.setValueAtTime(0, inicio);
  ganho.gain.linearRampToValueAtTime(0.18, inicio + 0.025);
  ganho.gain.setValueAtTime(0.18, inicio + duracao - 0.05);
  ganho.gain.linearRampToValueAtTime(0, inicio + duracao);
  osc.connect(ganho);
  harm.connect(ganhoHarm).connect(ganho);
  ganho.connect(c.destination);
  for (const o of [osc, harm, lfo]) {
    o.start(inicio);
    o.stop(inicio + duracao);
  }
}

/** Apito: 'inicio' (um longo), 'intervalo' (dois) ou 'fim' (três, o último longo). */
export function apito(tipo: 'inicio' | 'intervalo' | 'fim') {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  if (tipo === 'inicio') silvo(c, t, 0.7);
  else if (tipo === 'intervalo') {
    silvo(c, t, 0.35);
    silvo(c, t + 0.48, 0.6);
  } else {
    silvo(c, t, 0.3);
    silvo(c, t + 0.42, 0.3);
    silvo(c, t + 0.84, 1);
  }
}

let ruidoCache: AudioBuffer | null = null;
function ruido(c: AudioContext): AudioBuffer {
  if (ruidoCache) return ruidoCache;
  const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
  const d = b.getChannelData(0);
  // Ruído "rosa" aproximado: soa mais como multidão do que o branco.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029;
    b1 = 0.985 * b1 + w * 0.032;
    b2 = 0.95 * b2 + w * 0.048;
    d[i] = (b0 + b1 + b2 + w * 0.02) * 2.2;
  }
  return (ruidoCache = b);
}

/**
 * Grito de gol da torcida: dezenas de vozes gritando "ôôô" (formantes de vogal
 * aberta) que sobem de tom na explosão, por cima do rugido do estádio.
 */
export function gritoDeGol() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  const dur = 3.6;
  const saida = c.createGain();
  saida.gain.setValueAtTime(0, t);
  saida.gain.linearRampToValueAtTime(0.9, t + 0.18);
  saida.gain.setValueAtTime(0.9, t + 1.9);
  saida.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const comp = c.createDynamicsCompressor();
  saida.connect(comp).connect(c.destination);

  // Formantes da vogal "ó" (gritada).
  const vozes = c.createGain();
  vozes.gain.value = 0.05;
  for (const [f, q, g] of [
    [620, 4, 1],
    [1050, 5, 0.7],
    [2600, 6, 0.25],
  ] as const) {
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = q;
    const gg = c.createGain();
    gg.gain.value = g;
    vozes.connect(bp).connect(gg).connect(saida);
  }
  for (let i = 0; i < 40; i++) {
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    const f0 = 150 + Math.random() * 260;
    const atraso = Math.random() * 0.15;
    osc.frequency.setValueAtTime(f0 * 0.8, t + atraso);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.12, t + atraso + 0.35);
    osc.frequency.exponentialRampToValueAtTime(f0 * (0.95 + Math.random() * 0.1), t + dur);
    const vib = c.createOscillator();
    const vibG = c.createGain();
    vib.frequency.value = 4 + Math.random() * 3;
    vibG.gain.value = f0 * 0.02;
    vib.connect(vibG).connect(osc.frequency);
    const g = c.createGain();
    g.gain.value = 0.5 + Math.random() * 0.5;
    osc.connect(g).connect(vozes);
    for (const o of [osc, vib]) {
      o.start(t + atraso);
      o.stop(t + dur);
    }
  }

  // Rugido do estádio.
  const fonte = c.createBufferSource();
  fonte.buffer = ruido(c);
  const filtro = c.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.frequency.setValueAtTime(700, t);
  filtro.frequency.linearRampToValueAtTime(1500, t + 0.4);
  filtro.Q.value = 0.5;
  const gRuido = c.createGain();
  gRuido.gain.value = 0.55;
  fonte.connect(filtro).connect(gRuido).connect(saida);
  fonte.start(t);
  fonte.stop(t + dur);
}
