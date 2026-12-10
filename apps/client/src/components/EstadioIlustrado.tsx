import type { Clube } from '@footboss/engine';
import { useMemo } from 'react';

const L = 800;
const A = 470;
const CX = L / 2;
const CY = A / 2;
const CAMPO_L = 290;
const CAMPO_A = 160;
const PASSO = 7.5;

/** Hash estável (0–1) de dois inteiros: decide quais assentos estão ocupados. */
function hash(a: number, b: number, s = 0) {
  let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Quantos anéis de arquibancada: cresce com a capacidade. */
export const aneisDoEstadio = (capacidade: number) => Math.min(4, Math.max(1, Math.ceil(capacidade / 18_000)));

interface Anel {
  margem: number;
  largura: number;
}

/**
 * Vista aérea do estádio: gramado, anéis de arquibancada (mais anéis = mais
 * lugares), torcida nas cores do clube conforme a ocupação, refletores,
 * cobertura nas arenas e, se houver, a obra de ampliação.
 */
export function EstadioIlustrado({ clube, ocupacao }: { clube: Clube; ocupacao: number }) {
  const n = aneisDoEstadio(clube.capacidade);
  const aneis: Anel[] = Array.from({ length: n }, (_, k) => ({ margem: 16 + k * 28, largura: 24 }));
  const externo = aneis[n - 1]!.margem + aneis[n - 1]!.largura;
  const arena = clube.reputacao >= 68;
  // Torcida nas cores do clube; cor muito escura vira branco para aparecer na arquibancada.
  const visivel = (hex: string) => {
    const h = hex.replace('#', '');
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
    return 0.299 * r! + 0.587 * g! + 0.114 * b! < 60 ? '#e5e7eb' : hex;
  };
  const [c1, c2] = clube.cores.map(visivel) as [string, string];

  const assentos = useMemo(() => {
    const pts: { x: number; y: number; cor: string }[] = [];
    for (const anel of aneis) {
      const x0 = CX - CAMPO_L / 2 - anel.margem - anel.largura;
      const y0 = CY - CAMPO_A / 2 - anel.margem - anel.largura;
      const x1 = CX + CAMPO_L / 2 + anel.margem + anel.largura;
      const y1 = CY + CAMPO_A / 2 + anel.margem + anel.largura;
      const raio = 26 + anel.margem;
      for (let x = x0 + 4; x < x1 - 2; x += PASSO) {
        for (let y = y0 + 4; y < y1 - 2; y += PASSO) {
          const dentro =
            x > CX - CAMPO_L / 2 - anel.margem &&
            x < CX + CAMPO_L / 2 + anel.margem &&
            y > CY - CAMPO_A / 2 - anel.margem &&
            y < CY + CAMPO_A / 2 + anel.margem;
          if (dentro) continue;
          // Cantos arredondados.
          const dx = Math.max(x0 + raio - x, 0, x - (x1 - raio));
          const dy = Math.max(y0 + raio - y, 0, y - (y1 - raio));
          if (dx * dx + dy * dy > raio * raio) continue;
          const i = Math.round(x * 10);
          const j = Math.round(y * 10);
          const ocupado = hash(i, j) < ocupacao;
          pts.push({ x, y, cor: ocupado ? (hash(i, j, 7) < 0.72 ? c1 : c2) : '#2a333d' });
        }
      }
    }
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, ocupacao, c1, c2]);

  const retangulo = (margem: number, extra = 0) => ({
    x: CX - CAMPO_L / 2 - margem - extra,
    y: CY - CAMPO_A / 2 - margem - extra,
    width: CAMPO_L + 2 * (margem + extra),
    height: CAMPO_A + 2 * (margem + extra),
    rx: 26 + margem + extra,
  });

  const refletores = [
    [CX - CAMPO_L / 2 - externo - 6, CY - CAMPO_A / 2 - externo - 6],
    [CX + CAMPO_L / 2 + externo + 6, CY - CAMPO_A / 2 - externo - 6],
    [CX - CAMPO_L / 2 - externo - 6, CY + CAMPO_A / 2 + externo + 6],
    [CX + CAMPO_L / 2 + externo + 6, CY + CAMPO_A / 2 + externo + 6],
  ];
  const obraX = CX + CAMPO_L / 2 + externo + 6;

  return (
    <svg className="estadio-ilustrado" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${clube.estadio}, vista aérea`}>
      <defs>
        <radialGradient id="est-chao" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#1f2a22" />
          <stop offset="100%" stopColor="#0b120d" />
        </radialGradient>
        <pattern id="est-grama" width="40" height={CAMPO_A} patternUnits="userSpaceOnUse">
          <rect width="20" height={CAMPO_A} fill="#2f8f4a" />
          <rect x="20" width="20" height={CAMPO_A} fill="#2a8243" />
        </pattern>
        <pattern id="est-obra" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#1f1a0a" />
          <rect width="7" height="14" fill="#facc15" opacity="0.75" />
        </pattern>
        <radialGradient id="est-luz">
          <stop offset="0%" stopColor="#fff8d6" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fff8d6" stopOpacity="0" />
        </radialGradient>
        <filter id="est-sombra" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#000" floodOpacity="0.6" />
        </filter>
      </defs>

      <rect width={L} height={A} fill="url(#est-chao)" />
      {/* árvores e estacionamento ao redor */}
      {Array.from({ length: 26 }, (_, k) => {
        const x = hash(k, 3) * L;
        const y = hash(k, 9) < 0.5 ? hash(k, 5) * 40 + 8 : A - hash(k, 5) * 40 - 8;
        return <circle key={k} cx={x} cy={y} r={6 + hash(k, 1) * 7} fill="#1d3b24" opacity="0.8" />;
      })}

      {/* estrutura externa */}
      <rect {...retangulo(externo, 6)} fill="#5b6470" filter="url(#est-sombra)" />
      <rect {...retangulo(externo, 2)} fill="#3a424c" />

      {/* anéis: concreto + assentos */}
      {aneis.map((a, k) => (
        <rect key={k} {...retangulo(a.margem + a.largura)} fill="#20262d" stroke="#79838f" strokeWidth="2" />
      ))}
      {[...aneis].reverse().map((a, k) => (
        <rect key={`v${k}`} {...retangulo(a.margem)} fill="#1a2027" stroke="#8a949f" strokeWidth="1.5" />
      ))}
      {assentos.map((p, i) => (
        <rect key={i} x={p.x - 2.6} y={p.y - 2.6} width="5.2" height="5.2" rx="1.4" fill={p.cor} />
      ))}

      {/* cobertura das arenas (translúcida, só no anel externo) */}
      {arena && (
        <rect
          {...retangulo(externo - aneis[n - 1]!.largura / 2)}
          fill="none"
          stroke="rgba(230, 240, 250, 0.22)"
          strokeWidth={aneis[n - 1]!.largura + 8}
        />
      )}

      {/* gramado */}
      <rect
        x={CX - CAMPO_L / 2 - 10}
        y={CY - CAMPO_A / 2 - 10}
        width={CAMPO_L + 20}
        height={CAMPO_A + 20}
        rx="4"
        fill="#27723d"
      />
      <rect x={CX - CAMPO_L / 2} y={CY - CAMPO_A / 2} width={CAMPO_L} height={CAMPO_A} fill="url(#est-grama)" />
      <g fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="1.6">
        <rect x={CX - CAMPO_L / 2 + 6} y={CY - CAMPO_A / 2 + 6} width={CAMPO_L - 12} height={CAMPO_A - 12} />
        <line x1={CX} y1={CY - CAMPO_A / 2 + 6} x2={CX} y2={CY + CAMPO_A / 2 - 6} />
        <circle cx={CX} cy={CY} r="24" />
        <rect x={CX - CAMPO_L / 2 + 6} y={CY - 44} width="44" height="88" />
        <rect x={CX + CAMPO_L / 2 - 50} y={CY - 44} width="44" height="88" />
        <rect x={CX - CAMPO_L / 2 + 6} y={CY - 20} width="16" height="40" />
        <rect x={CX + CAMPO_L / 2 - 22} y={CY - 20} width="16" height="40" />
      </g>
      <circle cx={CX} cy={CY} r="2.5" fill="#fff" />
      <text
        x={CX}
        y={CY + CAMPO_A / 2 - 14}
        textAnchor="middle"
        fontSize="15"
        fontWeight="800"
        fill="rgba(255,255,255,0.35)"
        fontFamily="system-ui"
      >
        {clube.nome.toUpperCase()}
      </text>

      {/* refletores */}
      {refletores.map(([x, y], k) => (
        <g key={k}>
          <circle cx={x} cy={y} r="34" fill="url(#est-luz)" />
          <rect x={x! - 7} y={y! - 5} width="14" height="10" rx="2" fill="#e5e7eb" stroke="#111" />
        </g>
      ))}

      {/* obra de ampliação: novo setor atrás do gol direito */}
      {clube.obra && (
        <g>
          <rect
            x={obraX}
            y={CY - CAMPO_A / 2 - 10}
            width="44"
            height={CAMPO_A + 20}
            rx="6"
            fill="url(#est-obra)"
            stroke="#facc15"
            strokeWidth="2"
          />
          {/* guindaste */}
          <g stroke="#facc15" strokeWidth="3" strokeLinecap="round">
            <line x1={obraX + 22} y1={CY + 40} x2={obraX + 22} y2={CY - 90} />
            <line x1={obraX - 40} y1={CY - 90} x2={obraX + 50} y2={CY - 90} />
            <line x1={obraX - 30} y1={CY - 90} x2={obraX - 30} y2={CY - 60} strokeWidth="1.5" />
          </g>
          <rect x={obraX - 36} y={CY - 60} width="12" height="9" fill="#9ca3af" />
          <rect x={obraX - 66} y={A - 40} width="148" height="26" rx="5" fill="rgba(0,0,0,0.75)" stroke="#facc15" />
          <text x={obraX + 8} y={A - 22} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fde68a" fontFamily="system-ui">
            Em obras: +{clube.obra.lugares.toLocaleString('pt-BR')} lugares
          </text>
        </g>
      )}
    </svg>
  );
}
