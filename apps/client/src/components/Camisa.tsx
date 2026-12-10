import { corClara, uniformesDo, type Clube, type Uniforme } from '@footboss/engine';
import { useId } from 'react';

/** Cor do goleiro: contrasta com a camisa do time. */
function corGoleiro(u: Uniforme): string {
  const opcoes = ['#6d28d9', '#f97316', '#0f172a', '#facc15', '#16a34a'];
  const usadas = [u.cor1, u.cor2].map((c) => c.toLowerCase());
  return opcoes.find((o) => !usadas.includes(o)) ?? '#6d28d9';
}

const CORPO = 'M22 4 L10 9 L2 22 L11 28 L15 23 L15 60 L49 60 L49 23 L53 28 L62 22 L54 9 L42 4 Q32 12 22 4 Z';
const MANGA_E = 'M22 4 L10 9 L2 22 L11 28 L15 23 L15 9 Z';
const MANGA_D = 'M42 4 L54 9 L62 22 L53 28 L49 23 L49 9 Z';

/** Desenho da camisa, recortado no formato da camisa. */
function Estampa({ u }: { u: Uniforme }) {
  const { padrao, cor1: a, cor2: b } = u;
  switch (padrao) {
    case 'listras':
      return (
        <>
          <rect width="64" height="64" fill={a} />
          {[8, 20, 32, 44, 56].map((x) => (
            <rect key={x} x={x - 2.5} width="5" height="64" fill={b} />
          ))}
        </>
      );
    case 'aros':
      return (
        <>
          <rect width="64" height="64" fill={a} />
          {[14, 26, 38, 50].map((y) => (
            <rect key={y} y={y} width="64" height="6" fill={b} />
          ))}
        </>
      );
    case 'faixa':
      return (
        <>
          <rect width="64" height="64" fill={a} />
          <path d="M14 8 L24 4 L52 56 L42 62 Z" fill={b} />
        </>
      );
    case 'metade':
      return (
        <>
          <rect width="32" height="64" fill={a} />
          <rect x="32" width="32" height="64" fill={b} />
        </>
      );
    case 'gola':
      return (
        <>
          <rect width="64" height="64" fill={a} />
          <path d={MANGA_E} fill={b} />
          <path d={MANGA_D} fill={b} />
          <rect x="15" y="55" width="34" height="5" fill={b} />
        </>
      );
    default:
      return <rect width="64" height="64" fill={a} />;
  }
}

/** Camisa (uma das três do clube, ou um uniforme dado), com um número no peito. */
export function Camisa({
  clube,
  uniforme,
  indice = 0,
  goleiro = false,
  numero,
  tamanho = 44,
}: {
  clube?: Pick<Clube, 'cores' | 'uniformes'>;
  uniforme?: Uniforme;
  /** Qual das camisas do clube (0, 1 ou 2). */
  indice?: number;
  goleiro?: boolean;
  numero?: string | number;
  tamanho?: number;
}) {
  const id = `c${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const base: Uniforme = uniforme ??
    (clube ? uniformesDo(clube)[indice] : undefined) ?? { padrao: 'lisa', cor1: '#888888', cor2: '#ffffff' };
  const u: Uniforme = goleiro ? { padrao: 'gola', cor1: corGoleiro(base), cor2: '#111827' } : base;
  const texto = corClara(u.cor1) ? '#0b1325' : '#ffffff';
  return (
    <svg className="camisa" width={tamanho} height={tamanho} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={CORPO} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <Estampa u={u} />
        {/* Sombra lateral para dar volume. */}
        <path d="M15 20 L15 60 L21 60 L21 16 Z" fill="#000" opacity="0.12" />
      </g>
      <path d={CORPO} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="2" strokeLinejoin="round" />
      <path
        d="M22 4 Q32 12 42 4"
        fill="none"
        stroke={u.padrao === 'lisa' || u.padrao === 'gola' ? u.cor2 : u.cor1}
        strokeWidth="3"
      />
      {numero !== undefined && (
        <text
          x="32"
          y="44"
          textAnchor="middle"
          fontSize="20"
          fontWeight="800"
          fill={texto}
          stroke={texto === '#ffffff' ? '#000' : '#fff'}
          strokeWidth="1.5"
          paintOrder="stroke"
          fontFamily="system-ui, sans-serif"
        >
          {numero}
        </text>
      )}
    </svg>
  );
}
