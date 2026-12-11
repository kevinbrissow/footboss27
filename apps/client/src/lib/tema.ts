import type { Clube } from '@footboss/engine';
import { useEffect, useSyncExternalStore } from 'react';
import { config } from './config';

function hsl(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function rgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)) as [number, number, number];
}

const css = ([r, g, b]: [number, number, number]) => `rgb(${r}, ${g}, ${b})`;

/** As variáveis de cor dos menus a partir das cores do clube (a mais "viva" das duas). */
export function coresDoTema(clube: Pick<Clube, 'cores'>): Record<string, string> {
  const opcoes = clube.cores.map(hsl).filter((c): c is [number, number, number] => !!c);
  const nota = ([, s, l]: [number, number, number]) => s * (1 - Math.min(1, Math.abs(l - 0.45) * 1.6));
  const melhor = opcoes.sort((a, b) => nota(b) - nota(a))[0];
  // Clubes preto e branco: cinza grafite.
  const [h, s0] = melhor && nota(melhor) > 0.08 ? melhor : [0, 0];
  const s = Math.min(s0, 0.78);
  const escuro = rgb(h, s, 0.25);
  const claro = rgb(h, s, s ? 0.38 : 0.42);
  return { '--verde': css(escuro), '--verde-claro': css(claro), '--verde-rgb': claro.join(', ') };
}

/** Pinta os menus com as cores do clube enquanto o painel estiver aberto (se ligado nas configurações). */
export function useTemaDoClube(clube: Pick<Clube, 'cores'> | undefined) {
  const ligado = useSyncExternalStore(config.ouvir, () => config.get().corDoClube);
  const chave = clube?.cores.join('|');
  useEffect(() => {
    if (!ligado || !clube) return;
    const raiz = document.documentElement.style;
    const vars = coresDoTema(clube);
    for (const [k, v] of Object.entries(vars)) raiz.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) raiz.removeProperty(k);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ligado, chave]);
}
