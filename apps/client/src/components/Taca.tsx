import { useId } from 'react';

/**
 * Taças dos campeonatos. Basta pôr uma foto em src/assets/tacas/<id-do-campeonato>.png
 * (ou .webp, com fundo transparente) que ela substitui o desenho — ex.: serie-a.png,
 * copa-do-brasil.png, serie-b.png, serie-c.png.
 */
const fotos = import.meta.glob<string>('../assets/tacas/*.{webp,png}', { eager: true, import: 'default' });
const fotoDa = (campeonatoId: string) =>
  Object.entries(fotos).find(
    ([caminho]) =>
      caminho
        .split('/')
        .pop()!
        .replace(/\.\w+$/, '') === campeonatoId,
  )?.[1];

type Metal = { claro: string; medio: string; escuro: string };
const OURO: Metal = { claro: '#fff4b8', medio: '#f2c230', escuro: '#9a6a00' };
const PRATA: Metal = { claro: '#ffffff', medio: '#c9d1d9', escuro: '#6b7785' };
const BRONZE: Metal = { claro: '#ffe0c2', medio: '#d08a4c', escuro: '#7a4316' };

export function Taca({ campeonatoId, nivel, tamanho = 260 }: { campeonatoId: string; nivel: number; tamanho?: number }) {
  // Série B e C sem foto própria usam a taça do Brasileirão.
  const foto = fotoDa(campeonatoId) ?? (nivel > 1 ? fotoDa('serie-a') : undefined);
  if (foto) return <img className="taca-foto" src={foto} alt="Taça" style={{ height: tamanho }} />;
  return nivel === 0 ? (
    <TacaCopa tamanho={tamanho} />
  ) : (
    <TacaLiga tamanho={tamanho} metal={nivel === 1 ? OURO : nivel === 2 ? PRATA : BRONZE} />
  );
}

function Gradientes({ id, m }: { id: string; m: Metal }) {
  return (
    <defs>
      <linearGradient id={`${id}-h`} x1="0" x2="1">
        <stop offset="0" stopColor={m.escuro} />
        <stop offset="0.28" stopColor={m.medio} />
        <stop offset="0.45" stopColor={m.claro} />
        <stop offset="0.62" stopColor={m.medio} />
        <stop offset="1" stopColor={m.escuro} />
      </linearGradient>
      <linearGradient id={`${id}-v`} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor={m.claro} />
        <stop offset="1" stopColor={m.escuro} />
      </linearGradient>
      <linearGradient id={`${id}-base`} x1="0" x2="1">
        <stop offset="0" stopColor="#0b0f0d" />
        <stop offset="0.5" stopColor="#2b3430" />
        <stop offset="1" stopColor="#0b0f0d" />
      </linearGradient>
    </defs>
  );
}

/** Taça da liga: copa alta com alças finas, sobre base escura com placa. */
function TacaLiga({ tamanho, metal }: { tamanho: number; metal: Metal }) {
  const id = useId().replace(/:/g, '');
  const h = `url(#${id}-h)`;
  return (
    <svg className="taca" viewBox="0 0 200 300" height={tamanho} role="img" aria-label="Taça do campeonato">
      <Gradientes id={id} m={metal} />
      {/* base */}
      <path d="M44 300 L156 300 L148 252 L52 252 Z" fill={`url(#${id}-base)`} />
      <rect x="48" y="244" width="104" height="10" rx="2" fill={h} />
      <rect x="72" y="266" width="56" height="20" rx="2" fill={h} />
      <text x="100" y="280" textAnchor="middle" fontSize="8" fontWeight="800" fill={metal.escuro}>
        CAMPEÃO
      </text>
      {/* pé e haste */}
      <path d="M66 244 Q100 226 134 244 Z" fill={h} />
      <path d="M90 232 L110 232 L106 176 L94 176 Z" fill={h} />
      <ellipse cx="100" cy="196" rx="14" ry="6" fill={h} />
      <ellipse cx="100" cy="176" rx="10" ry="4" fill={h} />
      {/* alças */}
      <path d="M46 64 C6 64 8 130 70 150" fill="none" stroke={h} strokeWidth="9" strokeLinecap="round" />
      <path d="M154 64 C194 64 192 130 130 150" fill="none" stroke={h} strokeWidth="9" strokeLinecap="round" />
      {/* copa */}
      <path d="M40 40 L160 40 C160 120 140 166 100 172 C60 166 40 120 40 40 Z" fill={h} />
      <ellipse cx="100" cy="40" rx="60" ry="10" fill={`url(#${id}-v)`} />
      <ellipse cx="100" cy="40" rx="52" ry="6" fill={metal.escuro} opacity="0.55" />
      {/* estrela e frisos */}
      <path d="M40 60 L160 60" stroke={metal.escuro} strokeWidth="2" opacity="0.6" />
      <path
        d="M100 84 l7.6 15.4 17 2.5 -12.3 12 2.9 16.9 -15.2 -8 -15.2 8 2.9 -16.9 -12.3 -12 17 -2.5 Z"
        fill={metal.claro}
        stroke={metal.escuro}
        strokeWidth="1.5"
      />
      {/* brilho */}
      <path d="M58 52 C58 110 70 146 88 162" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
    </svg>
  );
}

/** Taça da copa: troféu de prata com alças grandes sobre base preta com friso dourado. */
function TacaCopa({ tamanho }: { tamanho: number }) {
  const id = useId().replace(/:/g, '');
  const h = `url(#${id}-h)`;
  return (
    <svg className="taca" viewBox="0 0 200 300" height={tamanho} role="img" aria-label="Taça da copa">
      <Gradientes id={id} m={PRATA} />
      <linearGradient id={`${id}-ouro`} x1="0" x2="1">
        <stop offset="0" stopColor={OURO.escuro} />
        <stop offset="0.45" stopColor={OURO.claro} />
        <stop offset="1" stopColor={OURO.escuro} />
      </linearGradient>
      <rect x="50" y="250" width="100" height="50" rx="4" fill={`url(#${id}-base)`} />
      <rect x="50" y="250" width="100" height="6" fill={`url(#${id}-ouro)`} />
      <rect x="50" y="292" width="100" height="5" fill={`url(#${id}-ouro)`} />
      <rect x="58" y="238" width="84" height="14" rx="3" fill={`url(#${id}-base)`} />
      {/* pé */}
      <path d="M70 238 Q100 214 130 238 Z" fill={h} />
      <path d="M92 222 L108 222 L104 160 L96 160 Z" fill={h} />
      <circle cx="100" cy="186" r="11" fill={h} />
      {/* alças grandes, tipo orelhas */}
      <path d="M52 58 C-4 50 4 150 76 150 L80 136 C30 132 24 76 56 76 Z" fill={h} />
      <path d="M148 58 C204 50 196 150 124 150 L120 136 C170 132 176 76 144 76 Z" fill={h} />
      {/* bojo */}
      <path d="M46 34 L154 34 C156 110 136 158 100 164 C64 158 44 110 46 34 Z" fill={h} />
      <ellipse cx="100" cy="34" rx="54" ry="9" fill={`url(#${id}-v)`} />
      <ellipse cx="100" cy="34" rx="46" ry="5" fill={PRATA.escuro} opacity="0.5" />
      {/* faixa com o nome */}
      <path d="M50 92 Q100 104 150 92 L148 112 Q100 124 52 112 Z" fill={`url(#${id}-ouro)`} />
      <text x="100" y="111" textAnchor="middle" fontSize="10" fontWeight="900" fill="#3d2a00" letterSpacing="1">
        COPA DO BRASIL
      </text>
      <path d="M62 46 C60 100 72 140 90 156" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}
