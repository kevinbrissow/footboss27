import { uniformesDo, type Clube } from '@footboss/engine';
import { useMemo } from 'react';

/** Gramado na vertical (gol em cima e embaixo): o desenho ocupa melhor a coluna da tela. */
const CAMPO_W = 80; // meia largura
const CAMPO_H = 140; // meio comprimento
const APRON = 16; // faixa de grama em volta das linhas
const RAIO0 = 26;
const FILAS = 4;
const PASSO_FILA = 6.4;
const PASSO_ASSENTO = 6.2;
const VAO = 12; // circulação entre um anel e outro
const PROFUNDIDADE = FILAS * PASSO_FILA + 4;

/** Hash estável (0–1): decide assentos ocupados, carros e árvores sem mudar a cada render. */
function hash(a: number, b: number, s = 0) {
  let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Quantos anéis de arquibancada: cresce com a capacidade. */
export const aneisDoEstadio = (capacidade: number) => Math.min(4, Math.max(1, Math.ceil(capacidade / 18_000)));

/** Retângulo arredondado em volta do gramado, afastado `d`. */
const contorno = (d: number) => ({ hw: CAMPO_W + APRON + d, hh: CAMPO_H + APRON + d, r: RAIO0 + d });

function rect(d: number) {
  const { hw, hh, r } = contorno(d);
  return { x: -hw, y: -hh, width: 2 * hw, height: 2 * hh, rx: r };
}

/** Ponto no perímetro (comprimento s a partir do meio do lado de cima, sentido horário) e a normal para fora. */
function pontoNoContorno(d: number, s: number) {
  const { hw, hh, r } = contorno(d);
  const reto = { h: 2 * (hw - r), v: 2 * (hh - r) };
  const arco = (Math.PI * r) / 2;
  const P = 2 * reto.h + 2 * reto.v + 4 * arco;
  let t = (((s + reto.h / 2) % P) + P) % P; // começa no canto superior esquerdo do lado de cima
  const segs: [number, (u: number) => [number, number, number, number]][] = [
    [reto.h, (u) => [-(hw - r) + u, -hh, 0, -1]],
    [arco, (u) => canto(hw - r, -(hh - r), -Math.PI / 2 + u / r)],
    [reto.v, (u) => [hw, -(hh - r) + u, 1, 0]],
    [arco, (u) => canto(hw - r, hh - r, u / r)],
    [reto.h, (u) => [hw - r - u, hh, 0, 1]],
    [arco, (u) => canto(-(hw - r), hh - r, Math.PI / 2 + u / r)],
    [reto.v, (u) => [-hw, hh - r - u, -1, 0]],
    [arco, (u) => canto(-(hw - r), -(hh - r), Math.PI + u / r)],
  ];
  function canto(cx: number, cy: number, a: number): [number, number, number, number] {
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)];
  }
  for (const [len, f] of segs) {
    if (t <= len) {
      const [x, y, nx, ny] = f(t);
      return { x, y, nx, ny, P };
    }
    t -= len;
  }
  const [x, y, nx, ny] = segs[0]![1](0);
  return { x, y, nx, ny, P };
}

const perimetro = (d: number) => pontoNoContorno(d, 0).P;

/** Cor da torcida: muito escura vira cinza-claro para aparecer na arquibancada. */
function visivel(hex: string) {
  const h = hex.replace('#', '');
  const cheio = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(cheio.slice(i, i + 2), 16) || 0);
  return 0.299 * r! + 0.587 * g! + 0.114 * b! < 55 ? '#d1d5db' : `#${cheio}`;
}

interface Assento {
  x: number;
  y: number;
  cor: string;
}

/**
 * Vista aérea do estádio: gramado, anéis de arquibancada (mais anéis = mais
 * lugares) com a torcida nas cores do clube conforme a ocupação, organizada
 * com mosaico atrás do gol, cobertura nas arenas, refletores, bancos, placas,
 * esplanada, estacionamento e, se houver, a obra de ampliação.
 */
export function EstadioIlustrado({ clube, ocupacao }: { clube: Clube; ocupacao: number }) {
  const n = aneisDoEstadio(clube.capacidade);
  const arena = clube.reputacao >= 68;
  const camisa = uniformesDo(clube)[0];
  const c1 = visivel(camisa.cor1);
  const c2 = visivel(camisa.cor2 === camisa.cor1 ? clube.cores[1] : camisa.cor2);
  const ocup = Math.max(0, Math.min(1, ocupacao));

  const aneis = Array.from({ length: n }, (_, k) => {
    const dentro = 6 + k * (PROFUNDIDADE + VAO);
    return { dentro, fora: dentro + PROFUNDIDADE };
  });
  const externo = aneis[n - 1]!.fora;
  const estrutura = externo + 8;
  const esplanada = estrutura + 26;
  const { hw: EW, hh: EH } = contorno(esplanada);

  const assentos = useMemo(() => {
    const pts: Assento[] = [];
    const meio = (n - 1) / 2;
    const espalhar = Math.min(ocup, 1 - ocup) * 2;
    aneis.forEach((anel, k) => {
      // A torcida enche primeiro os anéis de baixo.
      const chance = Math.max(0, Math.min(1, ocup + (meio - k) * 0.22 * espalhar));
      for (let f = 0; f < FILAS; f++) {
        const d = anel.dentro + 3 + f * PASSO_FILA;
        const P = perimetro(d);
        const qtd = Math.floor(P / PASSO_ASSENTO);
        const corredor = P / 24;
        for (let i = 0; i < qtd; i++) {
          const s = (i + 0.5) * (P / qtd);
          if (s % corredor < 5) continue; // escadas de acesso
          const p = pontoNoContorno(d, s);
          const ocupado = hash(i, f + 10 * k, 3) < chance;
          let cor = k === 0 ? '#39424d' : '#323a44';
          if (ocupado) {
            // Organizada atrás do gol de cima, no anel de baixo: mosaico em faixas.
            const organizada = k === 0 && p.y < -CAMPO_H && Math.abs(p.x) < CAMPO_W && ocup > 0.25;
            cor = organizada ? (Math.floor((p.x + 200) / 14) % 2 ? c1 : c2) : hash(i, f + 10 * k, 9) < 0.7 ? c1 : c2;
          }
          pts.push({ x: p.x, y: p.y, cor });
        }
      }
    });
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, ocup, c1, c2]);

  // Arredores: carros no estacionamento e árvores, fixos para cada clube.
  const semente = [...clube.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const carros = useMemo(() => {
    const lista: { x: number; y: number; cor: string }[] = [];
    const cores = ['#e5e7eb', '#9ca3af', '#1f2937', '#b91c1c', '#1d4ed8', '#f8fafc', '#374151', '#a16207'];
    for (const lado of [-1, 1]) {
      for (let col = 0; col < 6; col++) {
        for (let fila = 0; fila < 16; fila++) {
          if (hash(col + lado * 7, fila, semente) > 0.35 + ocup * 0.6) continue;
          lista.push({
            x: lado * (EW + 40 + col * 22),
            y: -EH * 0.6 + fila * 15,
            cor: cores[Math.floor(hash(col, fila + lado, semente + 1) * cores.length)]!,
          });
        }
      }
    }
    return lista;
  }, [EW, EH, ocup, semente]);
  const arvores = useMemo(
    () =>
      Array.from({ length: 70 }, (_, k) => {
        const lado = hash(k, 1, semente) < 0.5 ? -1 : 1;
        const emCima = hash(k, 2, semente) < 0.5;
        // Nas pontas (acima/abaixo) e nos cantos, fora do estacionamento.
        const x = (hash(k, 3, semente) - 0.5) * 2 * (EW + 180);
        const y = (emCima ? -1 : 1) * (EH + 30 + hash(k, 4, semente) * 160);
        return {
          x: k % 3 === 0 ? lado * (EW + 40 + hash(k, 5, semente) * 140) : x,
          y: k % 3 === 0 ? (emCima ? -1 : 1) * (EH * 0.65 + hash(k, 6, semente) * 120) : y,
          r: 7 + hash(k, 7, semente) * 9,
        };
      }),
    [EW, EH, semente],
  );

  // Enquadramento: o estádio e a esplanada; os arredores aparecem nas sobras da tela.
  const vbW = 2 * EW + 30;
  const topo = EH + (clube.obra ? 110 : 18);
  const vbH = topo + EH + 42;
  const torres = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => [sx, sy] as const));
  const meiaDiagonal = (d: number) => {
    const { hw, hh, r } = contorno(d);
    const k = r * (1 - Math.SQRT1_2);
    return [hw - k, hh - k] as const;
  };

  return (
    <svg
      className="estadio-ilustrado"
      viewBox={`${-vbW / 2} ${-topo} ${vbW} ${vbH}`}
      preserveAspectRatio="xMidYMid meet"
      overflow="visible"
      role="img"
      aria-label={`${clube.estadio}, vista aérea`}
    >
      <defs>
        <pattern id="est-grama" width="400" height="28" patternUnits="userSpaceOnUse" y={-CAMPO_H}>
          <rect width="400" height="14" fill="#2f914b" />
          <rect y="14" width="400" height="14" fill="#2a8444" />
        </pattern>
        <pattern id="est-piso" width="18" height="18" patternUnits="userSpaceOnUse">
          <rect width="18" height="18" fill="#59616b" />
          <path d="M0 0 H18 M0 0 V18" stroke="#4d555f" strokeWidth="1" />
        </pattern>
        <pattern id="est-obra" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#1f1a0a" />
          <rect width="7" height="14" fill="#facc15" opacity="0.75" />
        </pattern>
        <radialGradient id="est-luz">
          <stop offset="0%" stopColor="#fffbe6" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#fffbe6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="est-brilho" cx="50%" cy="50%" r="50%">
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.06" />
        </radialGradient>
        <filter id="est-sombra" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="6" dy="10" stdDeviation="9" floodColor="#000" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* chão em volta (passa das bordas do quadro) */}
      <rect x={-3000} y={-3000} width={6000} height={6000} fill="#17231b" />
      {arvores.map((a, k) => (
        <g key={k}>
          <circle cx={a.x + 3} cy={a.y + 4} r={a.r} fill="#000" opacity="0.25" />
          <circle cx={a.x} cy={a.y} r={a.r} fill={k % 4 ? '#1f4d2b' : '#285e34'} />
          <circle cx={a.x - a.r * 0.3} cy={a.y - a.r * 0.3} r={a.r * 0.45} fill="#2f6d3c" />
        </g>
      ))}
      {/* avenidas e estacionamentos */}
      <rect {...rect(esplanada + 16)} fill="none" stroke="#2b2f35" strokeWidth="22" />
      <rect {...rect(esplanada + 16)} fill="none" stroke="#d1d5db" strokeWidth="1.2" strokeDasharray="10 10" opacity="0.5" />
      {[-1, 1].map((lado) => (
        <rect
          key={lado}
          x={lado < 0 ? -EW - 160 : EW + 28}
          y={-EH * 0.6 - 10}
          width="132"
          height={16 * 15 + 10}
          rx="6"
          fill="#2f343b"
          stroke="#3f454d"
        />
      ))}
      {carros.map((c, k) => (
        <rect key={k} x={c.x - 7} y={c.y - 4} width="14" height="8" rx="2.5" fill={c.cor} stroke="#0008" strokeWidth="0.6" />
      ))}

      {/* esplanada e estrutura */}
      <rect {...rect(esplanada)} fill="url(#est-piso)" />
      <rect {...rect(estrutura + 4)} fill="#7b848f" filter="url(#est-sombra)" />
      <rect {...rect(estrutura)} fill="#4a525c" />

      {/* anéis de arquibancada (de fora para dentro) com a circulação entre eles */}
      {[...aneis].reverse().map((a, idx) => {
        const k = n - 1 - idx;
        return (
          <g key={k}>
            <rect {...rect(a.fora)} fill={['#232a32', '#262d35', '#29313a', '#2c343e'][k]} />
            <rect {...rect(a.dentro)} fill="#3d454f" />
          </g>
        );
      })}
      {assentos.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="2.25" fill={p.cor} />
      ))}
      {/* escadas de acesso: linhas claras nos corredores */}
      {aneis.map((a, k) =>
        Array.from({ length: 24 }, (_, i) => {
          const f = (i + 0.4 / 24) / 24;
          const p0 = pontoNoContorno(a.dentro + 1, f * perimetro(a.dentro + 1));
          const p1 = pontoNoContorno(a.fora - 1, f * perimetro(a.fora - 1));
          return (
            <line key={`${k}-${i}`} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="#8b95a1" strokeWidth="1.4" opacity="0.5" />
          );
        }),
      )}

      {/* cobertura */}
      {arena ? (
        <g>
          <rect
            {...rect(externo - PROFUNDIDADE * 0.45)}
            fill="none"
            stroke="rgba(226, 232, 240, 0.42)"
            strokeWidth={PROFUNDIDADE * 0.9 + 16}
          />
          {Array.from({ length: 40 }, (_, i) => {
            const P = perimetro(externo);
            const p = pontoNoContorno(externo + 8, (i * P) / 40);
            const q = pontoNoContorno(externo - PROFUNDIDADE * 0.9 - 8, (i * perimetro(externo - PROFUNDIDADE)) / 40);
            return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" />;
          })}
          {/* iluminação na borda da cobertura */}
          {Array.from({ length: 28 }, (_, i) => {
            const p = pontoNoContorno(externo - PROFUNDIDADE * 0.9 - 8, (i * perimetro(externo - PROFUNDIDADE * 0.9 - 8)) / 28);
            return <circle key={i} cx={p.x} cy={p.y} r="2.6" fill="#fff7cc" />;
          })}
        </g>
      ) : (
        <g>
          {/* tribuna social coberta no lado esquerdo */}
          <rect
            x={-contorno(externo).hw - 6}
            y={-CAMPO_H * 0.75}
            width={PROFUNDIDADE + 18}
            height={CAMPO_H * 1.5}
            rx="4"
            fill="rgba(203, 213, 225, 0.55)"
            stroke="rgba(255,255,255,0.6)"
          />
          <rect x={-contorno(externo).hw - 10} y={-24} width="10" height="48" fill="#1e293b" stroke="#94a3b8" />
          {/* torres de refletores nos cantos */}
          {torres.map(([sx, sy], k) => {
            const [dx, dy] = meiaDiagonal(estrutura + 14);
            return (
              <g key={k}>
                <circle cx={sx * dx} cy={sy * dy} r="46" fill="url(#est-luz)" />
                <rect x={sx * dx - 9} y={sy * dy - 6} width="18" height="12" rx="2" fill="#f1f5f9" stroke="#111" />
                <rect x={sx * dx - 6} y={sy * dy - 3} width="12" height="6" fill="#fde68a" />
              </g>
            );
          })}
        </g>
      )}

      {/* gramado, placas e linhas */}
      <rect {...rect(0)} fill="#27773f" />
      <rect {...rect(-APRON + 6)} rx="2" fill="none" stroke={c1} strokeWidth="3.5" strokeDasharray="22 6" />
      <rect x={-CAMPO_W} y={-CAMPO_H} width={2 * CAMPO_W} height={2 * CAMPO_H} fill="url(#est-grama)" />
      <rect x={-CAMPO_W} y={-CAMPO_H} width={2 * CAMPO_W} height={2 * CAMPO_H} fill="url(#est-brilho)" />
      <g fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="1.6">
        <rect x={-CAMPO_W + 4} y={-CAMPO_H + 4} width={2 * CAMPO_W - 8} height={2 * CAMPO_H - 8} />
        <line x1={-CAMPO_W + 4} y1="0" x2={CAMPO_W - 4} y2="0" />
        <circle r="22" />
        {[-1, 1].map((s) => (
          <g key={s}>
            <rect x={-42} y={s < 0 ? -CAMPO_H + 4 : CAMPO_H - 4 - 42} width="84" height="42" />
            <rect x={-18} y={s < 0 ? -CAMPO_H + 4 : CAMPO_H - 4 - 15} width="36" height="15" />
            <path d={`M -14 ${s * (CAMPO_H - 46)} A 18 18 0 0 ${s < 0 ? 0 : 1} 14 ${s * (CAMPO_H - 46)}`} />
          </g>
        ))}
      </g>
      <circle r="2.2" fill="#fff" />
      {[-1, 1].map((s) => (
        <g key={s}>
          <circle cy={s * (CAMPO_H - 32)} r="1.6" fill="#fff" />
          {/* traves */}
          <rect x={-9} y={s < 0 ? -CAMPO_H - 2 : CAMPO_H - 2} width="18" height="6" fill="none" stroke="#fff" strokeWidth="1.4" />
        </g>
      ))}
      {/* bancos de reservas e túnel */}
      {[-1, 1].map((s) => (
        <rect
          key={s}
          x={-CAMPO_W - 13}
          y={s * 34 - 13}
          width="8"
          height="26"
          rx="2"
          fill="#0f172a"
          stroke="#93c5fd"
          strokeWidth="1"
        />
      ))}
      <rect x={-CAMPO_W - APRON - 8} y={-6} width="12" height="12" fill="#0b0f14" />
      <text
        x="0"
        y={CAMPO_H * 0.55}
        textAnchor="middle"
        fontSize="13"
        fontWeight="800"
        fill="rgba(255,255,255,0.28)"
        fontFamily="system-ui"
      >
        {clube.sigla}
      </text>

      {/* telão atrás do gol de baixo */}
      <g transform={`translate(0 ${contorno(estrutura).hh + 14})`}>
        <rect x="-34" y="-9" width="68" height="18" rx="2" fill="#05070a" stroke="#9ca3af" />
        <text y="4.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fbbf24" fontFamily="ui-monospace, monospace">
          {clube.sigla}
        </text>
      </g>

      {/* obra de ampliação: novo anel atrás do gol de cima */}
      {clube.obra && (
        <g>
          <rect
            x={-CAMPO_W - 20}
            y={-contorno(estrutura).hh - 44}
            width={2 * CAMPO_W + 40}
            height="40"
            rx="6"
            fill="url(#est-obra)"
            stroke="#facc15"
            strokeWidth="2"
          />
          <g stroke="#facc15" strokeWidth="3" strokeLinecap="round">
            <line x1={CAMPO_W + 4} y1={-contorno(estrutura).hh - 24} x2={CAMPO_W + 4} y2={-contorno(estrutura).hh - 120} />
            <line x1={-CAMPO_W} y1={-contorno(estrutura).hh - 120} x2={CAMPO_W + 30} y2={-contorno(estrutura).hh - 120} />
            <line
              x1={-CAMPO_W + 20}
              y1={-contorno(estrutura).hh - 120}
              x2={-CAMPO_W + 20}
              y2={-contorno(estrutura).hh - 90}
              strokeWidth="1.5"
            />
          </g>
          <rect x={-CAMPO_W + 14} y={-contorno(estrutura).hh - 90} width="12" height="9" fill="#9ca3af" />
        </g>
      )}

      {/* nome do estádio na esplanada */}
      <g transform={`translate(0 ${EH + 22})`}>
        <rect x="-120" y="-13" width="240" height="24" rx="12" fill="rgba(0,0,0,0.72)" stroke={c1} />
        <text y="4" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#f8fafc" fontFamily="system-ui">
          {clube.obra ? `Em obras: +${clube.obra.lugares.toLocaleString('pt-BR')} lugares` : clube.estadio}
        </text>
      </g>
    </svg>
  );
}
