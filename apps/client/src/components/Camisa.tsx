import type { Clube } from '@footboss/engine';

/** Cor do goleiro: contrasta com as cores do clube. */
function corGoleiro(cores: [string, string]): string {
  const opcoes = ['#6d28d9', '#f97316', '#0f172a', '#facc15'];
  const usadas = cores.map((c) => c.toLowerCase());
  return opcoes.find((o) => !usadas.includes(o)) ?? '#6d28d9';
}

/** Escuro ou claro: decide a cor do número na camisa. */
function claro(hex: string): boolean {
  const h = hex.replace('#', '');
  if (h.length < 6) return true;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r! + 0.587 * g! + 0.114 * b! > 150;
}

/** Camisa nas cores do clube (listras verticais com a segunda cor), com um número no peito. */
export function Camisa({
  clube,
  goleiro = false,
  numero,
  tamanho = 44,
}: {
  clube: Pick<Clube, 'cores'>;
  goleiro?: boolean;
  numero?: string | number;
  tamanho?: number;
}) {
  const [c1, c2] = goleiro ? [corGoleiro(clube.cores), '#111827'] : clube.cores;
  const texto = claro(c1) ? '#0b1325' : '#ffffff';
  const id = `listras-${c1}-${c2}`.replace(/#/g, '');
  return (
    <svg className="camisa" width={tamanho} height={tamanho} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <pattern id={id} width="12" height="64" patternUnits="userSpaceOnUse">
          <rect width="12" height="64" fill={c1} />
          {!goleiro && <rect x="8" width="4" height="64" fill={c2} opacity="0.9" />}
        </pattern>
      </defs>
      <path
        d="M22 4 L10 9 L2 22 L11 28 L15 23 L15 60 L49 60 L49 23 L53 28 L62 22 L54 9 L42 4 Q32 12 22 4 Z"
        fill={`url(#${id})`}
        stroke="rgba(0,0,0,0.55)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M22 4 Q32 12 42 4" fill="none" stroke={c2} strokeWidth="3" />
      {numero !== undefined && (
        <text
          x="32"
          y="44"
          textAnchor="middle"
          fontSize="20"
          fontWeight="800"
          fill={texto}
          stroke={texto === '#ffffff' ? '#000' : '#fff'}
          strokeWidth="0.6"
          fontFamily="system-ui, sans-serif"
        >
          {numero}
        </text>
      )}
    </svg>
  );
}
