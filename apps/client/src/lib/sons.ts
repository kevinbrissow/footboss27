import cliqueUrl from '../assets/sons/clique.mp3';
import { config } from './config';

/** Único som do jogo: o clique dos botões, vindo do FootBoss original. */
let cliqueEl: HTMLAudioElement | null = null;
export function clique() {
  if (!config.get().somBotoes) return;
  cliqueEl ??= new Audio(cliqueUrl);
  cliqueEl.volume = 0.6;
  cliqueEl.currentTime = 0;
  void cliqueEl.play().catch(() => {});
}
